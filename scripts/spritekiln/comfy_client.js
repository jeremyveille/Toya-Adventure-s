/**
 * scripts/spritekiln/comfy_client.js
 * Automated local ComfyUI + ComfyUI-SpriteKiln API client and Qwen Image 2.1 Turbo workflow builders.
 * Zero paid APIs, zero cloud dependencies — strictly targets 127.0.0.1:8188 using local open-weight models.
 */

const fs = require('fs');
const path = require('path');

const ART = JSON.parse(fs.readFileSync(path.join(__dirname, 'art_direction.json'), 'utf8'));
const COMFY_URL = process.env.COMFY_URL || 'http://127.0.0.1:8188';
const MASTER_HEX = ART.masterPalette.hexList.join(' ');
const OUTLINE_HEX = ART.masterPalette.outlineHex || '#1b151a';

function roundTo32(n) {
    return Math.max(32, Math.round(n / 32) * 32);
}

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

function resolveQualityProfile(profileName = null) {
    const profiles = ART.qualityProfiles || {};
    const name = profileName || process.env.SPRITEKILN_QUALITY || null;
    if (name && profiles[name]) {
        return { name, ...ART.pipeline, ...profiles[name] };
    }
    return { name: 'default', ...ART.pipeline };
}

function baseModelNodes(loraStrength = 0, profile = null) {
    const cfg = profile || ART.pipeline;
    const loraName = cfg.lora !== undefined ? cfg.lora : ART.pipeline.lora;
    const useLora = Boolean(loraName) && loraStrength > 0;
    const nodes = {
        unet: {
            class_type: 'UNETLoader',
            _meta: { title: `Qwen Image 2.1 (${cfg.unet || ART.pipeline.unet})` },
            inputs: {
                unet_name: cfg.unet || ART.pipeline.unet,
                weight_dtype: 'default'
            }
        },
        clip: {
            class_type: 'CLIPLoader',
            _meta: { title: 'Qwen3-VL-8B Int8 CLIP (Apache 2.0)' },
            inputs: {
                clip_name: cfg.clip || ART.pipeline.clip,
                type: cfg.clipType || ART.pipeline.clipType,
                device: 'default'
            }
        },
        vae: {
            class_type: 'VAELoader',
            _meta: { title: 'Qwen Image 2.1 VAE BF16 (Apache 2.0)' },
            inputs: {
                vae_name: cfg.vae || ART.pipeline.vae
            }
        }
    };

    if (useLora) {
        nodes.lora = {
            class_type: 'LoraLoaderModelOnly',
            _meta: { title: 'Qwen Image 2.1 LoRA' },
            inputs: {
                model: ['unet', 0],
                lora_name: loraName,
                strength_model: loraStrength
            }
        };
    }

    const useKvCache = cfg.useKvCache !== undefined ? Boolean(cfg.useKvCache) : true;
    if (useKvCache) {
        nodes.model_cache = {
            class_type: 'QwenImage21Cache',
            _meta: { title: 'Qwen Image 2.1 KV Cache' },
            inputs: {
                model: [useLora ? 'lora' : 'unet', 0],
                device: cfg.cacheDevice || ART.pipeline.cacheDevice || 'auto',
                dtype: cfg.cacheDtype || ART.pipeline.cacheDtype || 'default'
            }
        };
    }

    return nodes;
}

function getModelOutputRef(wf, loraStrength = 0, profile = null) {
    if (wf && wf.model_cache) return ['model_cache', 0];
    if (wf && wf.lora) return ['lora', 0];
    return ['unet', 0];
}

function buildSchedulerNode(steps = null, profile = null, modelRef = null) {
    const cfg = profile || ART.pipeline;
    const useSigmas = cfg.sigmas !== undefined ? cfg.sigmas : ART.pipeline.sigmas;
    const stepCount = steps || cfg.steps || ART.pipeline.steps;
    if (useSigmas && cfg.scheduler !== 'simple') {
        return {
            class_type: 'ManualSigmas',
            _meta: { title: 'Qwen Image 2.1 Turbo 8-step Sigmas' },
            inputs: { sigmas: useSigmas }
        };
    }
    return {
        class_type: 'BasicScheduler',
        _meta: { title: `Qwen Image 2.1 Base Scheduler (${stepCount} steps)` },
        inputs: {
            model: modelRef || ['model_cache', 0],
            scheduler: cfg.scheduler && cfg.scheduler !== 'manual' ? cfg.scheduler : 'simple',
            steps: stepCount,
            denoise: 1.0
        }
    };
}

/**
 * Official SpriteKiln Seamless Tile workflow
 * (Qwen Image 2.1 Turbo Int8 + SK_SeamlessTiling + SK_SeamlessVAEDecode + SK_PixelPerfect + SK_Palette).
 */
function buildSeamlessTileWorkflow(opts) {
    const {
        prompt,
        seed = 1001,
        genSize = 512,
        pixelSize = 32,
        loraStrength = 0,
        paletteHex = MASTER_HEX,
        colors = 16,
        dither = 'bayer-2',
        ditherStrength = 0.25,
        prefix = 'toya_tile'
    } = opts;

    const size = roundTo32(genSize);
    const fullPrompt = `${prompt}, ${ART.artDirection.promptSuffixTile}`;
    const wf = {
        ...baseModelNodes(loraStrength),
        seamless: {
            class_type: 'SK_SeamlessTiling',
            _meta: { title: 'SK Seamless Tiling' },
            inputs: {
                model: ['model_cache', 0],
                axes: 'both',
                align: 2
            }
        },
        encode: {
            class_type: 'TextEncodeQwenImage21',
            _meta: { title: 'Encode Tile Prompt' },
            inputs: {
                clip: ['clip', 0],
                prompt: fullPrompt,
                negative_prompt: '',
                resolution: size
            }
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
                positive: ['encode', 0],
                negative: ['encode', 1],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: buildSchedulerNode(),
        latent: {
            class_type: 'EmptyLatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: { width: size, height: size, batch_size: 1 }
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
                pad_latent: 4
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
 * (Qwen Image 2.1 Turbo Int8 + optional Subject/Style refs via TextEncodeQwenImage21 + optional native RGBA or BiRefNet/Border-Flood + SK_PixelPerfect + SK_Palette + SK_Cleanup).
 */
function buildSpriteWorkflow(opts) {
    const {
        prompt,
        seed = 2001,
        genWidth = 768,
        genHeight = 768,
        pixelWidth = 48,
        pixelHeight = 48,
        loraStrength = 0,
        outline = 'outer_auto',
        outlineColor = OUTLINE_HEX,
        darken = 0.45,
        paletteHex = MASTER_HEX,
        colors = 24,
        dither = 'none',
        useBiRefNet = false,
        nativeAlpha = false,
        bgTolerance = 0.14,
        styleRefName = null,
        subjectRefName = null,
        suffixType = 'sprite',
        prefix = 'toya_sprite'
    } = opts;

    const w = roundTo32(genWidth);
    const h = roundTo32(genHeight);

    const suffix = suffixType === 'icon'
        ? ART.artDirection.promptSuffixIcon
        : suffixType === 'ui'
            ? ART.artDirection.promptSuffixUI
            : suffixType === 'character'
                ? 'modern 32-bit pixel art RPG character sprite, warm medieval fantasy style, front-facing orthogonal three-quarter top-down RPG view, sunlit from top-left, crisp clean pixel clusters, clear readable face and eyes, subtle dark warm outline, centered full body isolated character, no ground, no floor, no cast shadow, plain solid flat mid-gray background, no blur, no anti-aliasing, no 3D render'
                : ART.artDirection.promptSuffixSprite;

    const basePrompt = `${prompt}, ${suffix}`;
    const fullPrompt = nativeAlpha
        ? `This is an RGBA format image with transparency. ${basePrompt}. The image has an alpha channel and a transparent background.`
        : basePrompt;

    const wf = {
        ...baseModelNodes(loraStrength)
    };

    const encodeInputs = {
        clip: ['clip', 0],
        prompt: fullPrompt,
        negative_prompt: '',
        resolution: Math.max(w, h)
    };

    let refIdx = 1;
    if (subjectRefName) {
        wf.load_subj = {
            class_type: 'LoadImage',
            _meta: { title: 'Subject Reference' },
            inputs: { image: subjectRefName }
        };
        encodeInputs.vae = ['vae', 0];
        encodeInputs[`images.image_${refIdx++}`] = ['load_subj', 0];
    }

    if (styleRefName) {
        wf.load_style = {
            class_type: 'LoadImage',
            _meta: { title: 'Style Reference' },
            inputs: { image: styleRefName }
        };
        encodeInputs.vae = ['vae', 0];
        encodeInputs[`images.image_${refIdx++}`] = ['load_style', 0];
    }

    wf.encode = {
        class_type: 'TextEncodeQwenImage21',
        _meta: { title: 'Encode Sprite Prompt' },
        inputs: encodeInputs
    };

    wf.noise = {
        class_type: 'RandomNoise',
        _meta: { title: 'Seed Noise' },
        inputs: { noise_seed: seed }
    };
    wf.guider = {
        class_type: 'CFGGuider',
        _meta: { title: 'CFG Guider' },
        inputs: {
            model: ['model_cache', 0],
            positive: ['encode', 0],
            negative: ['encode', 1],
            cfg: ART.pipeline.cfg
        }
    };
    wf.sampler_select = {
        class_type: 'KSamplerSelect',
        _meta: { title: 'Euler Sampler' },
        inputs: { sampler_name: ART.pipeline.sampler }
    };
    wf.scheduler = buildSchedulerNode();
    wf.latent = {
        class_type: 'EmptyLatentImage',
        _meta: { title: 'Empty Latent' },
        inputs: { width: w, height: h, batch_size: 1 }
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

    if (nativeAlpha) {
        // Qwen Image 2.1 native RGBA transparency path: preserve VAE alpha directly into SK_PixelPerfect -> SK_Palette -> SK_Cleanup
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
    } else if (useBiRefNet) {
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
 * Official SpriteKiln 8-Direction Rotation workflow (Qwen Image 2.1 Turbo Image Edit)
 * Uses TextEncodeQwenImage21 + SK_ToCanvas + SK_DirectionPrompts + SK_PixelPerfect(match_reference)
 * + SK_BackgroundRemove + SK_Palette(palette_image) + SK_DirectionAssemble.
 */
function buildRotate8DirWorkflow(opts) {
    const {
        refImageName,
        seed = 3001,
        loraStrength = 0,
        longSide = 768,
        mirrorWest = true,
        prefix = 'toya_rotate8'
    } = opts;

    const canvasSide = roundTo32(longSide);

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
                long_side: canvasSide,
                multiple: 32,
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
        encode: {
            class_type: 'TextEncodeQwenImage21',
            _meta: { title: 'Encode Direction Edit' },
            inputs: {
                clip: ['clip', 0],
                vae: ['vae', 0],
                prompt: ['dir_prompts', 0],
                negative_prompt: '',
                resolution: 0,
                'images.image_1': ['to_canvas', 0]
            }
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
                model: ['model_cache', 0],
                positive: ['encode', 0],
                negative: ['encode', 1],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: buildSchedulerNode(),
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample 8 Directions' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['encode', 2]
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
 * Official SpriteKiln Reference Pose Edit workflow (Qwen Image 2.1 Turbo Image Edit)
 * Edits a directional character sprite into a specific animation keyframe while locking identity, scale & palette.
 */
function buildPoseEditWorkflow(opts) {
    const {
        refImageName,
        editPrompt,
        seed = 4001,
        loraStrength = 0,
        longSide = 768,
        prefix = 'toya_pose'
    } = opts;

    const canvasSide = roundTo32(longSide);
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
                long_side: canvasSide,
                multiple: 32,
                background: 'gray',
                custom_color: '#808080',
                padding: 0
            }
        },
        encode: {
            class_type: 'TextEncodeQwenImage21',
            _meta: { title: 'Encode Pose Edit' },
            inputs: {
                clip: ['clip', 0],
                vae: ['vae', 0],
                prompt: fullPrompt,
                negative_prompt: '',
                resolution: 0,
                'images.image_1': ['to_canvas', 0]
            }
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
                model: ['model_cache', 0],
                positive: ['encode', 0],
                negative: ['encode', 1],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: buildSchedulerNode(),
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Pose Frame' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['encode', 2]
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
 * Official SpriteKiln Equipment Layer Extraction workflow (Qwen Image 2.1 Turbo Image Edit)
 * Dresses a Toya base frame with gear and runs SK_LayerExtract to isolate the transparent equipment pixels.
 */
function buildEquipmentLayerWorkflow(opts) {
    const {
        baseFrameName,
        gearDescription,
        seed = 5001,
        loraStrength = 0,
        longSide = 768,
        tolerance = 0.08,
        prefix = 'toya_equip'
    } = opts;

    const canvasSide = roundTo32(longSide);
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
                long_side: canvasSide,
                multiple: 32,
                background: 'gray',
                custom_color: '#808080',
                padding: 0
            }
        },
        encode: {
            class_type: 'TextEncodeQwenImage21',
            _meta: { title: 'Encode Equipment Edit' },
            inputs: {
                clip: ['clip', 0],
                vae: ['vae', 0],
                prompt: fullPrompt,
                negative_prompt: '',
                resolution: 0,
                'images.image_1': ['to_canvas', 0]
            }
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
                model: ['model_cache', 0],
                positive: ['encode', 0],
                negative: ['encode', 1],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: buildSchedulerNode(),
        sample: {
            class_type: 'SamplerCustomAdvanced',
            _meta: { title: 'Sample Equipped Character' },
            inputs: {
                noise: ['noise', 0],
                guider: ['guider', 0],
                sampler: ['sampler_select', 0],
                sigmas: ['scheduler', 0],
                latent_image: ['encode', 2]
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
        genHeight = 608,
        pixelWidth = 200,
        pixelHeight = 150,
        loraStrength = 0,
        paletteHex = MASTER_HEX,
        colors = 32,
        dither = 'bayer-2',
        ditherStrength = 0.2,
        styleRefName = null,
        prefix = 'toya_bg'
    } = opts;

    const w = roundTo32(genWidth);
    const h = roundTo32(genHeight);

    const wf = {
        ...baseModelNodes(loraStrength)
    };

    const encodeInputs = {
        clip: ['clip', 0],
        prompt,
        negative_prompt: '',
        resolution: Math.max(w, h)
    };
    if (styleRefName) {
        wf.load_style = {
            class_type: 'LoadImage',
            _meta: { title: 'Load Style Reference' },
            inputs: { image: styleRefName }
        };
        encodeInputs['images.image_1'] = ['load_style', 0];
        encodeInputs.vae = ['vae', 0];
    }

    Object.assign(wf, {
        encode: {
            class_type: 'TextEncodeQwenImage21',
            _meta: { title: 'Encode Full Image Prompt' },
            inputs: encodeInputs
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
                model: ['model_cache', 0],
                positive: ['encode', 0],
                negative: ['encode', 1],
                cfg: ART.pipeline.cfg
            }
        },
        sampler_select: {
            class_type: 'KSamplerSelect',
            _meta: { title: 'Euler Sampler' },
            inputs: { sampler_name: ART.pipeline.sampler }
        },
        scheduler: buildSchedulerNode(),
        latent: {
            class_type: 'EmptyLatentImage',
            _meta: { title: 'Empty Latent' },
            inputs: { width: w, height: h, batch_size: 1 }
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
                dither_strength: ditherStrength,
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
    });
    return wf;
}

/**
 * High-Quality Sprite workflow (Qwen Image 2.1 Base Int8, 1280px native, 32-step Euler+Simple CFG 2.8,
 * natural-language prompting, dual Subject+Style ref, native RGBA alpha or BiRefNet, HD pixelization).
 * Designed to approach GLM-Image / GPT-Image fidelity 100% locally on 12 GB VRAM (RX 6700 XT).
 */
function buildHQSpriteWorkflow(opts) {
    const {
        prompt,
        profileName = 'hq_base',
        seed = 8101,
        genWidth = null,
        genHeight = null,
        pixelWidth = 64,
        pixelHeight = 96,
        loraStrength = 0,
        steps = null,
        cfg = null,
        negativePrompt = null,
        outline = 'none',
        outlineColor = OUTLINE_HEX,
        darken = 0.45,
        paletteHex = MASTER_HEX,
        colors = 44,
        dither = 'none',
        nativeAlpha = null,
        useBiRefNet = false,
        bgTolerance = 0.08,
        styleRefName = null,
        subjectRefName = null,
        viewType = 'sprite34',
        rawOnly = false,
        prefix = 'toya_hq_sprite'
    } = opts;

    const profile = resolveQualityProfile(profileName);
    const isCharAspect = pixelHeight > pixelWidth && profile.charGenWidth && profile.charGenHeight;
    const w = roundTo32(genWidth || (isCharAspect ? profile.charGenWidth : (profile.genSize || 768)));
    const h = roundTo32(genHeight || (isCharAspect ? profile.charGenHeight : (profile.genSize || 768)));
    const useNativeAlpha = nativeAlpha !== null ? Boolean(nativeAlpha) : Boolean(profile.nativeAlpha);
    const activeCfg = cfg !== null ? cfg : (profile.cfg !== undefined ? profile.cfg : 2.8);
    const negPrompt = negativePrompt !== null ? negativePrompt : (profile.negativePrompt || '');
    const naturalDir = (ART.artDirection.naturalPrompts && ART.artDirection.naturalPrompts[viewType])
        || ART.artDirection.promptSuffixSprite;

    const basePrompt = `${prompt}. ${naturalDir}`;
    const fullPrompt = useNativeAlpha
        ? `This is an RGBA format image with transparency. ${basePrompt} The image has a clean alpha channel and a 100% transparent background with no floor, no drop shadow, and no halo.`
        : `${basePrompt} Placed centered on a completely flat pure white #FFFFFF background with zero drop shadow.`;

    const wf = {
        ...baseModelNodes(loraStrength, profile)
    };

    const encodeInputs = {
        clip: ['clip', 0],
        prompt: fullPrompt,
        negative_prompt: activeCfg > 1.0 ? negPrompt : '',
        resolution: Math.max(w, h)
    };

    let refIdx = 1;
    if (subjectRefName) {
        wf.load_subj = {
            class_type: 'LoadImage',
            _meta: { title: 'HQ Subject Identity Reference' },
            inputs: { image: subjectRefName }
        };
        encodeInputs.vae = ['vae', 0];
        encodeInputs[`images.image_${refIdx++}`] = ['load_subj', 0];
    }
    if (styleRefName) {
        wf.load_style = {
            class_type: 'LoadImage',
            _meta: { title: 'HQ Art-Direction Style Reference' },
            inputs: { image: styleRefName }
        };
        encodeInputs.vae = ['vae', 0];
        encodeInputs[`images.image_${refIdx++}`] = ['load_style', 0];
    }

    wf.encode = {
        class_type: 'TextEncodeQwenImage21',
        _meta: { title: 'Encode HQ Natural Prompt' },
        inputs: encodeInputs
    };
    wf.noise = {
        class_type: 'RandomNoise',
        _meta: { title: 'Seed Noise' },
        inputs: { noise_seed: seed }
    };
    const modelRef = getModelOutputRef(wf, loraStrength, profile);
    wf.guider = {
        class_type: 'CFGGuider',
        _meta: { title: `HQ CFG Guider (${activeCfg})` },
        inputs: {
            model: modelRef,
            positive: ['encode', 0],
            negative: ['encode', 1],
            cfg: activeCfg
        }
    };
    wf.sampler_select = {
        class_type: 'KSamplerSelect',
        _meta: { title: 'Euler Sampler' },
        inputs: { sampler_name: profile.sampler || 'euler' }
    };
    wf.scheduler = buildSchedulerNode(steps || profile.steps, profile, modelRef);
    wf.latent = {
        class_type: 'EmptyLatentImage',
        _meta: { title: `HQ Latent (${w}x${h})` },
        inputs: { width: w, height: h, batch_size: 1 }
    };
    wf.sample = {
        class_type: 'SamplerCustomAdvanced',
        _meta: { title: 'Sample HQ Sprite' },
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
        _meta: { title: 'VAE Decode (RGBA-capable)' },
        inputs: { samples: ['sample', 0], vae: ['vae', 0] }
    };

    if (rawOnly) {
        wf.save = {
            class_type: 'SaveImage',
            _meta: { title: 'Save Raw HQ Sprite' },
            inputs: {
                images: ['decode', 0],
                filename_prefix: `toya_hq/${prefix}_raw`
            }
        };
        return wf;
    }

    let pixelSource = ['decode', 0];
    if (!useNativeAlpha && useBiRefNet) {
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
        pixelSource = ['sk_bg', 0];
    } else if (!useNativeAlpha) {
        wf.sk_bg = {
            class_type: 'SK_BackgroundRemove',
            _meta: { title: 'SK Border Flood Background Remove' },
            inputs: {
                image: ['decode', 0],
                mode: 'border_flood',
                remove_shadow: true,
                tolerance: bgTolerance,
                mask_threshold: 0.5,
                enabled: true
            }
        };
        pixelSource = ['sk_bg', 0];
    }

    wf.pixel = {
        class_type: 'SK_PixelPerfect',
        _meta: { title: `SK Pixel Perfect (${pixelWidth}x${pixelHeight})` },
        inputs: {
            image: pixelSource,
            mode: 'fixed_size',
            width: pixelWidth,
            height: pixelHeight,
            scale: 16,
            method: 'dominant',
            pre_colors: 64
        }
    };
    wf.palette = {
        class_type: 'SK_Palette',
        _meta: { title: 'SK HQ Toya Palette' },
        inputs: {
            image: ['pixel', 0],
            source: paletteHex ? 'hex' : 'auto',
            colors,
            preset: 'Endesga 32',
            dither,
            dither_strength: 0.0,
            shared_palette: true,
            hex_palette: paletteHex || ''
        }
    };
    wf.cleanup = {
        class_type: 'SK_Cleanup',
        _meta: { title: 'SK HQ Cleanup' },
        inputs: {
            image: ['palette', 0],
            speck_size: 2,
            max_contrast: 0.10,
            outline,
            outline_color: outlineColor,
            outline_diagonal: false,
            darken
        }
    };
    wf.save = {
        class_type: 'SaveImage',
        _meta: { title: 'Save HQ Pixel Sprite' },
        inputs: {
            images: ['cleanup', 0],
            filename_prefix: `toya_hq/${prefix}`
        }
    };
    return wf;
}

/**
 * Coherent Multi-Frame Sprite Sheet workflow (1408x1408 Qwen Image 2.1 Base Int8, native RGBA).
 * Generates all animation frames in ONE coherent pass (matching GPT-Image / GLM-Image sheet consistency),
 * outputting a high-res transparent sheet ready for refine_sheet_sk.py connected-component slicing & foot-locking.
 */
function buildHQSpriteSheetWorkflow(opts) {
    const {
        prompt,
        rows = 4,
        cols = 6,
        profileName = 'hq_base',
        seed = 9101,
        genWidth = null,
        genHeight = null,
        subjectRefName = null,
        styleRefName = null,
        steps = null,
        cfg = null,
        nativeAlpha = true,
        prefix = 'toya_hq_sheet'
    } = opts;

    const profile = resolveQualityProfile(profileName);
    const defaultSide = profile.sheetSize || 1408;
    const w = roundTo32(genWidth || defaultSide);
    const h = roundTo32(genHeight || defaultSide);
    const sheetPrompt = `${prompt}. Arrange exactly ${rows} horizontal rows by ${cols} evenly spaced columns of isolated animation frames with generous empty margin between every frame and zero dividing lines, zero boxes, and zero text.`;

    return buildHQSpriteWorkflow({
        prompt: sheetPrompt,
        profileName,
        seed,
        genWidth: w,
        genHeight: h,
        steps,
        cfg,
        subjectRefName,
        styleRefName,
        nativeAlpha,
        viewType: 'spriteSheet4x6',
        rawOnly: true,
        prefix
    });
}

/**
 * Runs multi-seed candidate generation for visual curation (AGENTS.md Section 5).
 */
async function generateBestOfSeeds(buildWorkflowFn, seeds = [8101, 8202, 8303], baseOpts = {}, timeoutMs = 360000) {
    const results = [];
    for (const seed of seeds) {
        const t0 = Date.now();
        const wf = buildWorkflowFn({ ...baseOpts, seed, prefix: `${baseOpts.prefix || 'cand'}_s${seed}` });
        const fetched = await queueAndFetch(wf, 'save', timeoutMs);
        results.push({
            seed,
            elapsedSec: Number(((Date.now() - t0) / 1000).toFixed(1)),
            buffer: fetched[0].buffer,
            meta: fetched[0].meta
        });
    }
    return results;
}

module.exports = {
    ART,
    COMFY_URL,
    MASTER_HEX,
    OUTLINE_HEX,
    roundTo32,
    resolveQualityProfile,
    checkServer,
    uploadImage,
    queueAndFetch,
    buildSeamlessTileWorkflow,
    buildSpriteWorkflow,
    buildRotate8DirWorkflow,
    buildPoseEditWorkflow,
    buildEquipmentLayerWorkflow,
    buildFullImageWorkflow,
    buildHQSpriteWorkflow,
    buildHQSpriteSheetWorkflow,
    generateBestOfSeeds
};
