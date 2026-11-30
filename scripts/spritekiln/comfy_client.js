/**
 * scripts/spritekiln/comfy_client.js
 * Automated local ComfyUI + ComfyUI-SpriteKiln API client and official workflow builders.
 * Zero paid APIs, zero cloud dependencies — strictly targets 127.0.0.1:8188 using local open-weight models.
 */

const fs = require('fs');
const path = require('path');

const ART = JSON.parse(fs.readFileSync(path.join(__dirname, 'art_direction.json'), 'utf8'));
const COMFY_URL = process.env.COMFY_URL || 'http://127.0.0.1:8188';
const MASTER_HEX = ART.masterPalette.hexList.join(' ');
const OUTLINE_HEX = ART.masterPalette.outlineHex || '#1b151a';

async function checkServer() {
    const res = await fetch(`${COMFY_URL}/system_stats`);
    if (!res.ok) throw new Error(`ComfyUI server responded ${res.status}`);
    return res.json();
}

async function uploadImage(localPath, remoteName = null) {
    const filename = remoteName || path.basename(localPath);
    const buf = fs.readFileSync(localPath);
    const form = new FormData();
    form.append('image', new Blob([buf], { type: 'image/png' }), filename);
    form.append('overwrite', 'true');
    const res = await fetch(`${COMFY_URL}/upload/image`, {
        method: 'POST',
        body: form
    });
    if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Upload failed (${res.status}): ${txt}`);
    }
    const json = await res.json();
    return json.name;
}

async function queueAndFetch(workflow, saveNodeId = 'save', timeoutMs = 180000) {
    const res = await fetch(`${COMFY_URL}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow })
    });
    if (!res.ok) {
        const txt = await res.text();
        throw new Error(`ComfyUI /prompt failed (${res.status}): ${txt}`);
    }
    const { prompt_id: promptId, node_errors: nodeErrors } = await res.json();
    if (nodeErrors && Object.keys(nodeErrors).length > 0) {
        throw new Error(`ComfyUI node_errors: ${JSON.stringify(nodeErrors)}`);
    }

    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        await new Promise(r => setTimeout(r, 750));
        const histRes = await fetch(`${COMFY_URL}/history/${promptId}`);
        if (!histRes.ok) continue;
        const hist = await histRes.json();
        const entry = hist[promptId];
        if (!entry) continue;
        if (entry.status && entry.status.status_str === 'error') {
            throw new Error(`ComfyUI execution error: ${JSON.stringify(entry.status.messages)}`);
        }
        if (entry.outputs) {
            const nodeOut = entry.outputs[saveNodeId] || Object.values(entry.outputs).find(o => o.images && o.images.length > 0);
            if (nodeOut && nodeOut.images && nodeOut.images.length > 0) {
                const buffers = [];
                for (const imgMeta of nodeOut.images) {
                    const params = new URLSearchParams({
                        filename: imgMeta.filename,
                        subfolder: imgMeta.subfolder || '',
                        type: imgMeta.type || 'output'
                    });
                    const imgRes = await fetch(`${COMFY_URL}/view?${params.toString()}`);
                    if (!imgRes.ok) throw new Error(`Failed to fetch output ${imgMeta.filename}`);
                    const arrBuf = await imgRes.arrayBuffer();
                    buffers.push({ meta: imgMeta, buffer: Buffer.from(arrBuf) });
                }
                return buffers;
            }
        }
    }
    throw new Error(`ComfyUI job ${promptId} timed out after ${timeoutMs}ms`);
}

function baseModelNodes(loraStrength = 0.85) {
    return {
        unet: {
            class_type: 'UNETLoader',
            _meta: { title: 'FLUX.2 klein 4B (Apache 2.0)' },
            inputs: {
                unet_name: ART.pipeline.unet,
                weight_dtype: 'default'
            }
        },
        lora: {
            class_type: 'LoraLoaderModelOnly',
            _meta: { title: 'SpriteKiln Pixel Art LoRA' },
            inputs: {
                model: ['unet', 0],
                lora_name: ART.pipeline.lora,
                strength_model: loraStrength
            }
        },
        clip: {
            class_type: 'CLIPLoader',
            _meta: { title: 'Qwen3-4B CLIP (Apache 2.0)' },
            inputs: {
                clip_name: ART.pipeline.clip,
                type: ART.pipeline.clipType,
                device: 'default'
            }
        },
        vae: {
            class_type: 'VAELoader',
            _meta: { title: 'FLUX.2 VAE (Apache 2.0)' },
            inputs: {
                vae_name: ART.pipeline.vae
            }
        }
    };
}

/**
 * Official SpriteKiln Seamless Tile workflow (FLUX.2 klein 4B + SK_SeamlessTiling + SK_SeamlessVAEDecode + SK_PixelPerfect + SK_Palette).
 */
function buildSeamlessTileWorkflow(opts) {
    const {
        prompt,
        seed = 1001,
        genSize = 512,
        pixelSize = 32,
        loraStrength = 0.85,
        paletteHex = MASTER_HEX,
        colors = 16,
        dither = 'bayer-2',
        ditherStrength = 0.25,
        prefix = 'toya_tile'
    } = opts;

    const fullPrompt = `${prompt}, ${ART.artDirection.promptSuffixTile}`;
    const wf = {
        ...baseModelNodes(loraStrength),
        seamless: {
            class_type: 'SK_SeamlessTiling',
            _meta: { title: 'SK Seamless Tiling' },
            inputs: {
                model: ['lora', 0],
                axes: 'both',
                align: 2
            }
        },
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Positive Prompt' },
            inputs: { text: fullPrompt, clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        },
        noise: {
            class_type: 'RandomNoise',
            _meta: { title: 'Seed Noise' },
            inputs: { noise_seed: seed }
        },
        guider: {
            class_type: 'CFGGuider',
            _meta: { title: 'CFG Guider' },
            inputs: {
                model: ['seamless', 0],
                positive: ['pos', 0],
                negative: ['neg', 0],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: {
            class_type: 'Flux2Scheduler',
            _meta: { title: 'Flux2 4-step Scheduler' },
            inputs: { steps: ART.pipeline.steps, width: genSize, height: genSize }
        },
        latent: {
            class_type: 'EmptyFlux2LatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: { width: genSize, height: genSize, batch_size: 1 }
        },
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Tile' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['latent', 0]
            }
        },
        decode: {
            class_type: 'SK_SeamlessVAEDecode',
            _meta: { title: 'SK Seamless VAE Decode' },
            inputs: {
                samples: ['sample', 0],
                vae: ['vae', 0],
                axes: 'both',
                pad_latent: 8
            }
        },
        pixel: {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect' },
            inputs: {
                image: ['decode', 0],
                mode: 'fixed_size',
                width: pixelSize,
                height: pixelSize,
                scale: 16,
                method: 'dominant',
                pre_colors: 48
            }
        },
        palette: {
            class_type: 'SK_Palette',
            _meta: { title: 'SK Toya Master Palette' },
            inputs: {
                image: ['pixel', 0],
                source: paletteHex ? 'hex' : 'auto',
                colors,
                preset: 'Endesga 32',
                dither,
                dither_strength: ditherStrength,
                shared_palette: true,
                hex_palette: paletteHex || ''
            }
        },
        save: {
            class_type: 'SaveImage',
            _meta: { title: 'Save Seamless Tile' },
            inputs: {
                images: ['palette', 0],
                filename_prefix: `toya/${prefix}`
            }
        }
    };
    return wf;
}

/**
 * Official SpriteKiln Isolated Transparent Pixel-Art Sprite workflow
 * (FLUX.2 klein 4B + optional Style/Subject ReferenceLatent + BiRefNet + SK_BackgroundRemove + SK_PixelPerfect + SK_Palette + SK_Cleanup).
 */
function buildSpriteWorkflow(opts) {
    const {
        prompt,
        seed = 2001,
        genWidth = 768,
        genHeight = 768,
        pixelWidth = 48,
        pixelHeight = 48,
        loraStrength = 0.85,
        outline = 'outer_auto',
        outlineColor = OUTLINE_HEX,
        darken = 0.45,
        paletteHex = MASTER_HEX,
        colors = 24,
        dither = 'none',
        useBiRefNet = false,
        bgTolerance = 0.14,
        styleRefName = null,
        subjectRefName = null,
        suffixType = 'sprite',
        prefix = 'toya_sprite'
    } = opts;

    const suffix = suffixType === 'icon'
        ? ART.artDirection.promptSuffixIcon
        : suffixType === 'ui'
            ? ART.artDirection.promptSuffixUI
            : suffixType === 'character'
                ? 'modern 32-bit pixel art RPG character sprite, warm medieval fantasy style, front-facing orthogonal three-quarter top-down RPG view, sunlit from top-left, crisp clean pixel clusters, clear readable face and eyes, subtle dark warm outline, centered full body isolated character, no ground, no floor, no cast shadow, plain solid flat mid-gray background, no blur, no anti-aliasing, no 3D render'
                : ART.artDirection.promptSuffixSprite;
    const fullPrompt = `${prompt}, ${suffix}`;

    const wf = {
        ...baseModelNodes(loraStrength),
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Positive Prompt' },
            inputs: { text: fullPrompt, clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        }
    };

    let posOut = ['pos', 0];
    let negOut = ['neg', 0];

    if (subjectRefName) {
        wf.load_subj = {
            class_type: 'LoadImage',
            _meta: { title: 'Subject Reference' },
            inputs: { image: subjectRefName }
        };
        wf.scale_subj = {
            class_type: 'ImageScaleToTotalPixels',
            _meta: { title: 'Scale Subject Ref' },
            inputs: { image: ['load_subj', 0], upscale_method: 'nearest-exact', megapixels: 0.5, resolution_steps: 16 }
        };
        wf.enc_subj = {
            class_type: 'VAEEncode',
            _meta: { title: 'Encode Subject Ref' },
            inputs: { pixels: ['scale_subj', 0], vae: ['vae', 0] }
        };
        wf.ref_subj_p = {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Subject Ref Positive' },
            inputs: { conditioning: posOut, latent: ['enc_subj', 0] }
        };
        wf.ref_subj_n = {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Subject Ref Negative' },
            inputs: { conditioning: negOut, latent: ['enc_subj', 0] }
        };
        posOut = ['ref_subj_p', 0];
        negOut = ['ref_subj_n', 0];
    }

    if (styleRefName) {
        wf.load_style = {
            class_type: 'LoadImage',
            _meta: { title: 'Style Reference' },
            inputs: { image: styleRefName }
        };
        wf.scale_style = {
            class_type: 'ImageScaleToTotalPixels',
            _meta: { title: 'Scale Style Ref' },
            inputs: { image: ['load_style', 0], upscale_method: 'nearest-exact', megapixels: 0.5, resolution_steps: 16 }
        };
        wf.enc_style = {
            class_type: 'VAEEncode',
            _meta: { title: 'Encode Style Ref' },
            inputs: { pixels: ['scale_style', 0], vae: ['vae', 0] }
        };
        wf.ref_style_p = {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Style Ref Positive' },
            inputs: { conditioning: posOut, latent: ['enc_style', 0] }
        };
        wf.ref_style_n = {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Style Ref Negative' },
            inputs: { conditioning: negOut, latent: ['enc_style', 0] }
        };
        posOut = ['ref_style_p', 0];
        negOut = ['ref_style_n', 0];
    }

    wf.noise = {
        class_type: 'RandomNoise',
        _meta: { title: 'Seed Noise' },
        inputs: { noise_seed: seed }
    };
    wf.guider = {
        class_type: 'CFGGuider',
        _meta: { title: 'CFG Guider' },
        inputs: {
            model: ['lora', 0],
            positive: posOut,
            negative: negOut,
            cfg: ART.pipeline.cfg
        }
    };
    wf.sampler_select = {
        class_type: 'KSamplerSelect',
        _meta: { title: 'Euler Sampler' },
        inputs: { sampler_name: ART.pipeline.sampler }
    };
    wf.scheduler = {
        class_type: 'Flux2Scheduler',
        _meta: { title: 'Flux2 4-step Scheduler' },
        inputs: { steps: ART.pipeline.steps, width: genWidth, height: genHeight }
    };
    wf.latent = {
        class_type: 'EmptyFlux2LatentImage',
        _meta: { title: 'Empty Latent' },
        inputs: { width: genWidth, height: genHeight, batch_size: 1 }
    };
    wf.sample = {
        class_type: 'SamplerCustomAdvanced',
        _meta: { title: 'Sample Sprite' },
        inputs: {
            noise: ['noise', 0],
            guider: ['guider', 0],
            sampler: ['sampler_select', 0],
            sigmas: ['scheduler', 0],
            latent_image: ['latent', 0]
        }
    };
    wf.decode = {
        class_type: 'VAEDecode',
        _meta: { title: 'VAE Decode' },
        inputs: { samples: ['sample', 0], vae: ['vae', 0] }
    };

    if (useBiRefNet) {
        wf.bg_model = {
            class_type: 'LoadBackgroundRemovalModel',
            _meta: { title: 'BiRefNet (MIT)' },
            inputs: { bg_removal_name: ART.pipeline.bgRemoval }
        };
        wf.bg_mask = {
            class_type: 'RemoveBackground',
            _meta: { title: 'BiRefNet Mask' },
            inputs: { bg_removal_model: ['bg_model', 0], image: ['decode', 0] }
        };
        wf.sk_bg = {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Background Remove' },
            inputs: {
                image: ['decode', 0],
                mode: 'mask_and_key',
                remove_shadow: true,
                tolerance: bgTolerance,
                mask_threshold: 0.5,
                enabled: true,
                foreground_mask: ['bg_mask', 0]
            }
        };
        wf.pixel = {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect' },
            inputs: {
                image: ['sk_bg', 0],
                mode: 'fixed_size',
                width: pixelWidth,
                height: pixelHeight,
                scale: 16,
                method: 'dominant',
                pre_colors: 48
            }
        };
        wf.palette = {
            class_type: 'SK_Palette',
            _meta: { title: 'SK Toya Master Palette' },
            inputs: {
                image: ['pixel', 0],
                source: paletteHex ? 'hex' : 'auto',
                colors,
                preset: 'Endesga 32',
                dither,
                dither_strength: 0.25,
                shared_palette: true,
                hex_palette: paletteHex || ''
            }
        };
    } else {
        // Official SpriteKiln border-flood pipeline (ROCm-safe & crispest pixel boundaries):
        // SK_PixelPerfect -> SK_BackgroundRemove(border_flood) -> SK_Palette -> SK_Cleanup
        wf.pixel = {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect' },
            inputs: {
                image: ['decode', 0],
                mode: 'fixed_size',
                width: pixelWidth,
                height: pixelHeight,
                scale: 16,
                method: 'dominant',
                pre_colors: 48
            }
        };
        wf.sk_bg = {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Border Flood Background Remove' },
            inputs: {
                image: ['pixel', 0],
                mode: 'border_flood',
                remove_shadow: true,
                tolerance: bgTolerance,
                mask_threshold: 0.5,
                enabled: true
            }
        };
        wf.palette = {
            class_type: 'SK_Palette',
            _meta: { title: 'SK Toya Master Palette' },
            inputs: {
                image: ['sk_bg', 0],
                source: paletteHex ? 'hex' : 'auto',
                colors,
                preset: 'Endesga 32',
                dither,
                dither_strength: 0.25,
                shared_palette: true,
                hex_palette: paletteHex || ''
            }
        };
    }

    wf.cleanup = {
        class_type: 'SK_Cleanup',
        _meta: { title: 'SK Pixel Cleanup + Outline' },
        inputs: {
            image: ['palette', 0],
            speck_size: 2,
            max_contrast: 0.12,
            outline,
            outline_color: outlineColor,
            outline_diagonal: false,
            darken
        }
    };

    wf.save = {
        class_type: 'SaveImage',
        _meta: { title: 'Save Pixel Sprite' },
        inputs: {
            images: ['cleanup', 0],
            filename_prefix: `toya/${prefix}`
        }
    };
    return wf;
}

/**
 * Official SpriteKiln 8-Direction Rotation workflow (SpriteKiln_06_rotate_8_directions)
 * Uses ReferenceLatent + SK_ToCanvas + SK_DirectionPrompts + SK_PixelPerfect(match_reference)
 * + SK_BackgroundRemove + SK_Palette(palette_image) + SK_DirectionAssemble.
 */
function buildRotate8DirWorkflow(opts) {
    const {
        refImageName,
        seed = 3001,
        loraStrength = 0.65,
        longSide = 768,
        mirrorWest = true,
        prefix = 'toya_rotate8'
    } = opts;

    return {
        ...baseModelNodes(loraStrength),
        load_ref: {
            class_type: 'LoadImage',
            _meta: { title: 'Front-facing Master Reference' },
            inputs: { image: refImageName }
        },
        join_alpha: {
            class_type: 'JoinImageWithAlpha',
            _meta: { title: 'Join RGBA' },
            inputs: { image: ['load_ref', 0], alpha: ['load_ref', 1] }
        },
        to_canvas: {
            class_type: 'SK_ToCanvas',
            _meta: { title: 'SK Sprite to Canvas' },
            inputs: {
                image: ['join_alpha', 0],
                long_side: longSide,
                multiple: 16,
                background: 'gray',
                custom_color: '#808080',
                padding: 0
            }
        },
        dir_prompts: {
            class_type: 'SK_DirectionPrompts',
            _meta: { title: 'SK 8-Direction Prompts' },
            inputs: {
                directions: '8',
                mirror_west: mirrorWest,
                prompt_style: 'flux2 klein',
                template: 'Turn the character in the image to a {direction}. Keep exactly the same character design, outfit, colors, proportions, size and pixel art style. Full body, centered, {background}.',
                background: 'gray'
            }
        },
        enc_ref: {
            class_type: 'VAEEncode',
            _meta: { title: 'Encode Canvas Ref' },
            inputs: { pixels: ['to_canvas', 0], vae: ['vae', 0] }
        },
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Direction Prompt Encode' },
            inputs: { text: ['dir_prompts', 0], clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        },
        ref_pos: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Pos' },
            inputs: { conditioning: ['pos', 0], latent: ['enc_ref', 0] }
        },
        ref_neg: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Neg' },
            inputs: { conditioning: ['neg', 0], latent: ['enc_ref', 0] }
        },
        noise: {
            class_type: 'RandomNoise',
            _meta: { title: 'Seed Noise' },
            inputs: { noise_seed: seed }
        },
        guider: {
            class_type: 'CFGGuider',
            _meta: { title: 'CFG Guider' },
            inputs: {
                model: ['lora', 0],
                positive: ['ref_pos', 0],
                negative: ['ref_neg', 0],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: {
            class_type: 'Flux2Scheduler',
            _meta: { title: 'Flux2 4-step Scheduler' },
            inputs: {
                steps: ART.pipeline.steps,
                width: ['to_canvas', 2],
                height: ['to_canvas', 3]
            }
        },
        latent: {
            class_type: 'EmptyFlux2LatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: {
                width: ['to_canvas', 2],
                height: ['to_canvas', 3],
                batch_size: 1
            }
        },
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample 8 Directions' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['latent', 0]
            }
        },
        decode: {
            class_type: 'VAEDecode',
            _meta: { title: 'VAE Decode' },
            inputs: { samples: ['sample', 0], vae: ['vae', 0] }
        },
        pixel: {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect Match Ref' },
            inputs: {
                image: ['decode', 0],
                mode: 'match_reference',
                width: 48,
                height: 48,
                scale: 16,
                method: 'dominant',
                pre_colors: 48,
                reference: ['join_alpha', 0]
            }
        },
        bg: {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Border Flood' },
            inputs: {
                image: ['pixel', 0],
                mode: 'border_flood',
                remove_shadow: true,
                tolerance: 0.09,
                mask_threshold: 0.5,
                enabled: true
            }
        },
        palette: {
            class_type: 'SK_Palette',
            _meta: { title: 'Lock Palette to Master Ref' },
            inputs: {
                image: ['bg', 0],
                source: 'palette_image',
                colors: 32,
                preset: 'Endesga 32',
                dither: 'none',
                dither_strength: 0.0,
                shared_palette: true,
                palette_image: ['join_alpha', 0]
            }
        },
        assemble: {
            class_type: 'SK_DirectionAssemble',
            _meta: { title: 'Assemble 8 Directions' },
            inputs: {
                images: ['palette', 0],
                labels: ['dir_prompts', 1],
                order: 'S, SW, W, NW, N, NE, E, SE'
            }
        },
        save: {
            class_type: 'SaveImage',
            _meta: { title: 'Save 8-Dir Batch' },
            inputs: {
                images: ['assemble', 0],
                filename_prefix: `toya/${prefix}`
            }
        }
    };
}

/**
 * Official SpriteKiln Reference Pose Edit workflow (SpriteKiln_04_edit_pixel_art)
 * Edits a directional character sprite into a specific animation keyframe while locking identity, scale & palette.
 */
function buildPoseEditWorkflow(opts) {
    const {
        refImageName,
        editPrompt,
        seed = 4001,
        loraStrength = 0.65,
        longSide = 768,
        prefix = 'toya_pose'
    } = opts;

    const fullPrompt = `${editPrompt}. Keep exactly the same character design, face, hair, outfit, colors, proportions, scale and pixel art style. Full body centered, plain solid flat mid-gray background, no ground, no drop shadow.`;

    return {
        ...baseModelNodes(loraStrength),
        load_ref: {
            class_type: 'LoadImage',
            _meta: { title: 'Direction Reference Frame' },
            inputs: { image: refImageName }
        },
        join_alpha: {
            class_type: 'JoinImageWithAlpha',
            _meta: { title: 'Join RGBA' },
            inputs: { image: ['load_ref', 0], alpha: ['load_ref', 1] }
        },
        to_canvas: {
            class_type: 'SK_ToCanvas',
            _meta: { title: 'SK Sprite to Canvas' },
            inputs: {
                image: ['join_alpha', 0],
                long_side: longSide,
                multiple: 16,
                background: 'gray',
                custom_color: '#808080',
                padding: 0
            }
        },
        enc_ref: {
            class_type: 'VAEEncode',
            _meta: { title: 'Encode Ref' },
            inputs: { pixels: ['to_canvas', 0], vae: ['vae', 0] }
        },
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Pose Edit Prompt' },
            inputs: { text: fullPrompt, clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        },
        ref_pos: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Pos' },
            inputs: { conditioning: ['pos', 0], latent: ['enc_ref', 0] }
        },
        ref_neg: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Neg' },
            inputs: { conditioning: ['neg', 0], latent: ['enc_ref', 0] }
        },
        noise: {
            class_type: 'RandomNoise',
            _meta: { title: 'Seed Noise' },
            inputs: { noise_seed: seed }
        },
        guider: {
            class_type: 'CFGGuider',
            _meta: { title: 'CFG Guider' },
            inputs: {
                model: ['lora', 0],
                positive: ['ref_pos', 0],
                negative: ['ref_neg', 0],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: {
            class_type: 'Flux2Scheduler',
            _meta: { title: 'Flux2 4-step Scheduler' },
            inputs: {
                steps: ART.pipeline.steps,
                width: ['to_canvas', 2],
                height: ['to_canvas', 3]
            }
        },
        latent: {
            class_type: 'EmptyFlux2LatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: {
                width: ['to_canvas', 2],
                height: ['to_canvas', 3],
                batch_size: 1
            }
        },
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Pose Frame' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['latent', 0]
            }
        },
        decode: {
            class_type: 'VAEDecode',
            _meta: { title: 'VAE Decode' },
            inputs: { samples: ['sample', 0], vae: ['vae', 0] }
        },
        pixel: {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect Match Ref' },
            inputs: {
                image: ['decode', 0],
                mode: 'match_reference',
                width: 48,
                height: 48,
                scale: 16,
                method: 'dominant',
                pre_colors: 48,
                reference: ['join_alpha', 0]
            }
        },
        bg: {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Border Flood' },
            inputs: {
                image: ['pixel', 0],
                mode: 'border_flood',
                remove_shadow: true,
                tolerance: 0.09,
                mask_threshold: 0.5,
                enabled: true
            }
        },
        palette: {
            class_type: 'SK_Palette',
            _meta: { title: 'Lock Palette to Master Ref' },
            inputs: {
                image: ['bg', 0],
                source: 'hex',
                colors: 32,
                preset: 'Endesga 32',
                dither: 'none',
                dither_strength: 0.0,
                shared_palette: true,
                hex_palette: MASTER_HEX
            }
        },
        cleanup: {
            class_type: 'SK_Cleanup',
            _meta: { title: 'SK Cleanup' },
            inputs: {
                image: ['palette', 0],
                speck_size: 2,
                max_contrast: 0.12,
                outline: 'outer_auto',
                outline_color: OUTLINE_HEX,
                outline_diagonal: false,
                darken: 0.45
            }
        },
        save: {
            class_type: 'SaveImage',
            _meta: { title: 'Save Pose Frame' },
            inputs: {
                images: ['cleanup', 0],
                filename_prefix: `toya/${prefix}`
            }
        }
    };
}

/**
 * Official SpriteKiln Equipment Layer Extraction workflow (SpriteKiln_18_equipment_layer)
 * Dresses a Toya base frame with gear and runs SK_LayerExtract to isolate the transparent equipment pixels.
 */
function buildEquipmentLayerWorkflow(opts) {
    const {
        baseFrameName,
        gearDescription,
        seed = 5001,
        loraStrength = 0.55,
        longSide = 768,
        tolerance = 0.08,
        prefix = 'toya_equip'
    } = opts;

    const fullPrompt = `Dress the pixel art character in the image with ${gearDescription}. Keep exactly the same pose, body, face, proportions, position, size and pixel art style; only add the equipment. Plain solid flat mid-gray background.`;

    return {
        ...baseModelNodes(loraStrength),
        load_base: {
            class_type: 'LoadImage',
            _meta: { title: 'Base Character Frame' },
            inputs: { image: baseFrameName }
        },
        join_alpha: {
            class_type: 'JoinImageWithAlpha',
            _meta: { title: 'Join RGBA' },
            inputs: { image: ['load_base', 0], alpha: ['load_base', 1] }
        },
        to_canvas: {
            class_type: 'SK_ToCanvas',
            _meta: { title: 'SK Sprite to Canvas' },
            inputs: {
                image: ['join_alpha', 0],
                long_side: longSide,
                multiple: 16,
                background: 'gray',
                custom_color: '#808080',
                padding: 0
            }
        },
        enc_base: {
            class_type: 'VAEEncode',
            _meta: { title: 'Encode Base Frame' },
            inputs: { pixels: ['to_canvas', 0], vae: ['vae', 0] }
        },
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Gear Prompt' },
            inputs: { text: fullPrompt, clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        },
        ref_pos: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Pos' },
            inputs: { conditioning: ['pos', 0], latent: ['enc_base', 0] }
        },
        ref_neg: {
            class_type: 'ReferenceLatent',
            _meta: { title: 'Ref Latent Neg' },
            inputs: { conditioning: ['neg', 0], latent: ['enc_base', 0] }
        },
        noise: {
            class_type: 'RandomNoise',
            _meta: { title: 'Seed Noise' },
            inputs: { noise_seed: seed }
        },
        guider: {
            class_type: 'CFGGuider',
            _meta: { title: 'CFG Guider' },
            inputs: {
                model: ['lora', 0],
                positive: ['ref_pos', 0],
                negative: ['ref_neg', 0],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: {
            class_type: 'Flux2Scheduler',
            _meta: { title: 'Flux2 4-step Scheduler' },
            inputs: {
                steps: ART.pipeline.steps,
                width: ['to_canvas', 2],
                height: ['to_canvas', 3]
            }
        },
        latent: {
            class_type: 'EmptyFlux2LatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: {
                width: ['to_canvas', 2],
                height: ['to_canvas', 3],
                batch_size: 1
            }
        },
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Equipped Character' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['latent', 0]
            }
        },
        decode: {
            class_type: 'VAEDecode',
            _meta: { title: 'VAE Decode' },
            inputs: { samples: ['sample', 0], vae: ['vae', 0] }
        },
        pixel: {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect Match Ref' },
            inputs: {
                image: ['decode', 0],
                mode: 'match_reference',
                width: 48,
                height: 48,
                scale: 16,
                method: 'dominant',
                pre_colors: 48,
                reference: ['join_alpha', 0]
            }
        },
        bg: {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Border Flood' },
            inputs: {
                image: ['pixel', 0],
                mode: 'border_flood',
                remove_shadow: true,
                tolerance: 0.08,
                mask_threshold: 0.5,
                enabled: true
            }
        },
        extract: {
            class_type: 'SK_LayerExtract',
            _meta: { title: 'SK Extract Equipment Layer' },
            inputs: {
                base: ['join_alpha', 0],
                equipped: ['bg', 0],
                tolerance,
                min_area: 3,
                grow: 0
            }
        },
        palette: {
            class_type: 'SK_Palette',
            _meta: { title: 'Lock Equipment Palette' },
            inputs: {
                image: ['extract', 0],
                source: 'hex',
                colors: 16,
                preset: 'Endesga 32',
                dither: 'none',
                dither_strength: 0.0,
                shared_palette: true,
                hex_palette: MASTER_HEX
            }
        },
        save: {
            class_type: 'SaveImage',
            _meta: { title: 'Save Equipment Layer' },
            inputs: {
                images: ['palette', 0],
                filename_prefix: `toya/${prefix}`
            }
        }
    };
}

/**
 * Full-bleed pixel-art scene/background workflow (no background removal — e.g. Battle Arena BG, UI panels).
 */
function buildFullImageWorkflow(opts) {
    const {
        prompt,
        seed = 6001,
        genWidth = 800,
        genHeight = 600,
        pixelWidth = 200,
        pixelHeight = 150,
        loraStrength = 0.85,
        paletteHex = MASTER_HEX,
        colors = 32,
        dither = 'bayer-2',
        prefix = 'toya_bg'
    } = opts;

    return {
        ...baseModelNodes(loraStrength),
        pos: {
            class_type: 'CLIPTextEncode',
            _meta: { title: 'Positive Prompt' },
            inputs: { text: prompt, clip: ['clip', 0] }
        },
        neg: {
            class_type: 'ConditioningZeroOut',
            _meta: { title: 'Zero Negative' },
            inputs: { conditioning: ['pos', 0] }
        },
        noise: {
            class_type: 'RandomNoise',
            _meta: { title: 'Seed Noise' },
            inputs: { noise_seed: seed }
        },
        guider: {
            class_type: 'CFGGuider',
            _meta: { title: 'CFG Guider' },
            inputs: {
                model: ['lora', 0],
                positive: ['pos', 0],
                negative: ['neg', 0],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: {
            class_type: 'Flux2Scheduler',
            _meta: { title: 'Flux2 4-step Scheduler' },
            inputs: { steps: ART.pipeline.steps, width: genWidth, height: genHeight }
        },
        latent: {
            class_type: 'EmptyFlux2LatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: { width: genWidth, height: genHeight, batch_size: 1 }
        },
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Background' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['latent', 0]
            }
        },
        decode: {
            class_type: 'VAEDecode',
            _meta: { title: 'VAE Decode' },
            inputs: { samples: ['sample', 0], vae: ['vae', 0] }
        },
        pixel: {
            class_type: 'SK_PixelPerfect',
            _meta: { title: 'SK Pixel Perfect' },
            inputs: {
                image: ['decode', 0],
                mode: 'fixed_size',
                width: pixelWidth,
                height: pixelHeight,
                scale: 4,
                method: 'dominant',
                pre_colors: 64
            }
        },
        palette: {
            class_type: 'SK_Palette',
            _meta: { title: 'SK Toya Master Palette' },
            inputs: {
                image: ['pixel', 0],
                source: paletteHex ? 'hex' : 'auto',
                colors,
                preset: 'Endesga 32',
                dither,
                dither_strength: 0.25,
                shared_palette: true,
                hex_palette: paletteHex || ''
            }
        },
        save: {
            class_type: 'SaveImage',
            _meta: { title: 'Save Full Pixel Art' },
            inputs: {
                images: ['palette', 0],
                filename_prefix: `toya/${prefix}`
            }
        }
    };
}

module.exports = {
    ART,
    COMFY_URL,
    MASTER_HEX,
    OUTLINE_HEX,
    checkServer,
    uploadImage,
    queueAndFetch,
    buildSeamlessTileWorkflow,
    buildSpriteWorkflow,
    buildRotate8DirWorkflow,
    buildPoseEditWorkflow,
    buildEquipmentLayerWorkflow,
    buildFullImageWorkflow
};
