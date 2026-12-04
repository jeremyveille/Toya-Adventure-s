/**
 * scripts/v2_art/v2_characters.js
 * Batch 4A: Complete V2 Toya Hero (Master Ref, 8-Dir Idle/Walk/Run, 15 Action Spritesheets)
 * + All 9 Distinct Original NPCs.
 * Native 32x32 pixel-art scaled 2x nearest-neighbor to 64x64 (48x64 for npc_guide).
 * Foot-anchor strictly locked at y=60/64 (+/-0px) across all 8 directions!
 */

const fs = require('fs');
const path = require('path');
const {
    PAL,
    PxArt,
    flipHorizontal,
    packHorizontalStrip,
    packGridSheet,
    writePNG
} = require('./palette_v2');

const rootDir = path.resolve(__dirname, '../..');
const charDir = path.join(rootDir, 'assets/characters');
const actDir = path.join(charDir, 'toya_actions');
const npcDir = path.join(charDir, 'npcs');

// ============================================================================
// 1. TOYA HERO — ARTICULATED 32x32 -> 64x64 PIXEL-ART RIG
//    Dirs: 'S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'
//    Foot bottom locked at native y=29 (screen y=58..60 with 1px outline = y=60/61!)
// ============================================================================

function drawToyaFrame(dir, opts = {}) {
    // Mirror W/SW/NW from E/SE/NE for 100% anatomical symmetry!
    const mirrorMap = { W: 'E', SW: 'SE', NW: 'NE' };
    if (mirrorMap[dir]) {
        const rightFrame = drawToyaFrame(mirrorMap[dir], opts);
        return PxArt.fromImage(flipHorizontal(rightFrame.img));
    }

    const c = new PxArt(32, 32);
    const step = opts.step || 0;      // -1 left forward, 0 neutral, +1 right forward
    const run = Boolean(opts.run);
    const bob = opts.bob || 0;        // vertical breathing/bounce (-1, 0, +1)
    const leanX = opts.leanX || (run ? (dir === 'E' || dir === 'SE' || dir === 'NE' ? 1 : 0) : 0);
    const scarfSway = opts.scarfSway || (run ? 2 : step !== 0 ? 1 : 0);
    const hurt = Boolean(opts.hurt);
    const armPose = opts.armPose || 'normal'; // normal, raise, swing1, swing2, swing3, bow, shield, crouch, drink, victory, fish
    const actionTool = opts.tool || null;     // sword, bow, axe, pickaxe, shield, potion, hammer, rod

    const cx = 16 + leanX;
    const footY = 29; // Strictly locked ground line (screen y=58..59 + outline y=60)
    const crouchShift = armPose === 'crouch' ? 2 : 0;
    const clampedBob = Math.max(-2, Math.min(1, bob));
    const bodyY = Math.min(20, 17 + clampedBob + crouchShift);
    const headY = Math.min(11, 8 + clampedBob + crouchShift);

    // Colors (Toya V2 signature identity — warm chestnut hair, emerald tunic, saffron scarf!)
    const tunicHi   = hurt ? PAL.RED_HI   : PAL.GRASS_LT;
    const tunicBase = hurt ? PAL.RED_BASE : PAL.GRASS_BASE;
    const tunicSh   = hurt ? PAL.RED_SH   : PAL.GRASS_SH;
    const tunicDk   = hurt ? PAL.RED_DARK : PAL.GRASS_DARK;
    const scarfHi   = PAL.GOLD_HI;
    const scarfBase = PAL.GOLD_BASE;
    const scarfSh   = PAL.GOLD_SH;

    // --- A. BACK CAPE / SCARF TAIL (behind torso on S/SE/E) ---
    if (dir === 'E' || dir === 'SE' || dir === 'NE') {
        const tailLen = run ? 5 : 3;
        c.rect(cx - 4 - tailLen, bodyY + 1, tailLen + 1, 2, scarfBase);
        c.rect(cx - 4 - tailLen, bodyY + 1, tailLen, 1, scarfHi);
        c.px(cx - 4 - tailLen, bodyY + 2 + (scarfSway > 0 ? 0 : 1), scarfSh);
    }

    // --- B. LEGS & TRAVELER BOOTS (anchored strictly at footY = 29!) ---
    if (dir === 'S' || dir === 'N') {
        const lLift = step === -1 ? (run ? 2 : 1) : 0;
        const rLift = step === 1 ? (run ? 2 : 1) : 0;
        // Left leg + boot
        c.rect(cx - 4, 24, 3, 5 - lLift, PAL.WOOD_DARK);
        c.rect(cx - 4, 27 - lLift, 3, 2, PAL.WOOD_SH);
        c.px(cx - 4, 27 - lLift, PAL.WOOD_LT);
        // Right leg + boot
        c.rect(cx + 1, 24, 3, 5 - rLift, PAL.WOOD_DARK);
        c.rect(cx + 1, 27 - rLift, 3, 2, PAL.WOOD_SH);
        c.px(cx + 1, 27 - rLift, PAL.WOOD_LT);
        // Guarantee at least one boot sole hits exact footY=29!
        if (lLift === 0) c.rect(cx - 4, footY - 1, 3, 1, PAL.WOOD_DEEP);
        if (rLift === 0) c.rect(cx + 1, footY - 1, 3, 1, PAL.WOOD_DEEP);
    } else {
        // Side / 3/4 stride (TRUE side-walking legs swinging forward & back!)
        const stride = step * (run ? 3 : 2);
        // Back leg (darker)
        c.rect(cx - 2 - stride, 24, 3, 5, PAL.WOOD_DEEP);
        c.rect(cx - 2 - stride, 27, 4, 2, PAL.WOOD_DARK);
        // Front leg (lit)
        c.rect(cx - 1 + stride, 24, 3, 5, PAL.WOOD_SH);
        c.rect(cx - 1 + stride, 27, 4, 2, PAL.WOOD_BASE);
        c.px(cx - 1 + stride, 27, PAL.WOOD_HI);
    }

    // --- C. TORSO & EMERALD ADVENTURER TUNIC ---
    const torsoW = dir === 'E' ? 7 : 9;
    const tx0 = Math.round(cx - torsoW / 2);
    c.rect(tx0, bodyY, torsoW, 8, tunicBase);
    // Top-left sunlit shoulder & right shadow
    c.rect(tx0, bodyY, Math.ceil(torsoW / 2), 6, tunicHi);
    c.rect(tx0 + torsoW - 2, bodyY, 2, 8, tunicSh);
    // Cream tunic hem trim!
    c.rect(tx0, bodyY + 7, torsoW, 1, PAL.CREAM_BASE);
    c.px(tx0 + torsoW - 1, bodyY + 7, PAL.CREAM_SH);
    // Brown leather traveler belt & brass buckle
    c.rect(tx0, bodyY + 5, torsoW, 2, PAL.WOOD_DARK);
    c.rect(tx0 + 1, bodyY + 5, torsoW - 2, 1, PAL.WOOD_BASE);
    if (dir !== 'N' && dir !== 'NE') {
        c.rect(cx - 1, bodyY + 5, 2, 2, PAL.GOLD_HI);
    }
    // Cross-shoulder leather strap
    if (dir === 'S' || dir === 'SE') {
        c.line(tx0 + 1, bodyY + 1, tx0 + torsoW - 2, bodyY + 5, PAL.WOOD_SH);
    } else if (dir === 'N' || dir === 'NE') {
        // Adventurer travel satchel / backpack silhouette on back!
        c.rect(cx - 3, bodyY + 1, 6, 5, PAL.WOOD_BASE);
        c.rect(cx - 3, bodyY + 1, 5, 2, PAL.WOOD_LT);
        c.rect(cx - 1, bodyY + 3, 2, 1, PAL.GOLD_HI);
    }

    // --- D. WARM AMBER/SAFFRON SCARF AROUND NECK ---
    c.rect(tx0 - 1, bodyY - 1, torsoW + 2, 3, scarfBase);
    c.rect(tx0, bodyY - 1, torsoW, 1, scarfHi);
    c.rect(tx0, bodyY + 1, torsoW, 1, scarfSh);
    if (dir === 'S' || dir === 'SE') {
        // Little scarf knot dangling right
        c.rect(cx + 1, bodyY + 1, 2, 3, scarfBase);
        c.px(cx + 1, bodyY + 1, scarfHi);
    } else if (dir === 'N' || dir === 'NE') {
        // Scarf tails fluttering down back!
        c.rect(cx - 2 + scarfSway, bodyY + 1, 2, 4, scarfBase);
        c.rect(cx + 1 + scarfSway, bodyY + 1, 2, 3, scarfSh);
    }

    // --- E. ARMS & HANDS (articulated per direction & action pose!) ---
    const armSwing = step * (run ? 2 : 1);
    if (dir === 'S' || dir === 'N') {
        const lArmY = bodyY + 1 + armSwing + (armPose === 'victory' ? -5 : armPose === 'raise' ? -3 : 0);
        const rArmY = bodyY + 1 - armSwing + (armPose === 'victory' ? -5 : armPose === 'swing1' ? -3 : 0);
        // Left arm + wooden bracer + hand
        c.rect(tx0 - 2, lArmY, 2, 4, tunicHi);
        c.rect(tx0 - 2, lArmY + 3, 2, 1, PAL.WOOD_BASE);
        c.rect(tx0 - 2, lArmY + 4, 2, 2, PAL.SKIN_BASE);
        // Right arm + wooden bracer + hand
        c.rect(tx0 + torsoW, rArmY, 2, 4, tunicSh);
        c.rect(tx0 + torsoW, rArmY + 3, 2, 1, PAL.WOOD_DARK);
        c.rect(tx0 + torsoW, rArmY + 4, 2, 2, PAL.SKIN_SH);
    } else {
        // Side / 3/4 swinging front arm
        const fx = cx - 1 - armSwing;
        const fy = bodyY + 1 + (armPose === 'raise' || armPose === 'victory' ? -4 : 0);
        c.rect(fx, fy, 3, 4, tunicBase);
        c.rect(fx, fy + 3, 3, 1, PAL.WOOD_BASE);
        c.rect(fx, fy + 4, 2, 2, PAL.SKIN_BASE);
    }

    // --- F. HEAD, EXPRESSIVE FACE & TOUSLED CHESTNUT HAIR (NO ORANGE HAT!) ---
    // Head oval (10x9 native pixels — classic Nintendo DS / Minish Cap heroic chibi ratio)
    const hx = cx;
    const hy = headY + 4;
    c.ellipse(hx, hy, 5, 4.5, PAL.SKIN_BASE);
    c.ellipse(hx - 1, hy - 1, 3.5, 3.2, PAL.SKIN_HI);
    c.rect(hx - 3, hy + 3, 6, 1, PAL.SKIN_SH); // chin shade

    // Face features per direction!
    if (dir === 'S') {
        // Bright expressive RPG eyes with white glint
        c.rect(hx - 3, hy, 2, 2, PAL.INK_DEEP);
        c.px(hx - 3, hy, PAL.WHITE);
        c.rect(hx + 1, hy, 2, 2, PAL.INK_DEEP);
        c.px(hx + 1, hy, PAL.WHITE);
        // Subtle rosy cheeks
        c.px(hx - 4, hy + 2, PAL.RED_HI);
        c.px(hx + 3, hy + 2, PAL.RED_HI);
    } else if (dir === 'SE') {
        // 3/4 view looking slightly right
        c.rect(hx - 1, hy, 2, 2, PAL.INK_DEEP);
        c.px(hx - 1, hy, PAL.WHITE);
        c.rect(hx + 2, hy, 2, 2, PAL.INK_DEEP);
        c.px(hx + 2, hy, PAL.WHITE);
        c.px(hx + 3, hy + 2, PAL.RED_HI);
    } else if (dir === 'E') {
        // TRUE side profile facing right!
        c.rect(hx + 2, hy, 2, 2, PAL.INK_DEEP);
        c.px(hx + 2, hy, PAL.WHITE);
        c.px(hx + 4, hy + 1, PAL.SKIN_HI); // subtle nose tip
        c.px(hx + 2, hy + 2, PAL.RED_HI);
    }

    // Tousled warm chestnut hair (cohesive rich brown ramp — ZERO orange beanie artifact!)
    // Crown & top volume
    c.ellipse(hx, hy - 3, 5.8, 3.2, PAL.HAIR_BASE);
    c.ellipse(hx - 1, hy - 4, 4.2, 2, PAL.HAIR_HI);
    // Hair locks & ahoge tuft
    c.px(hx, hy - 7, PAL.HAIR_HI);
    c.px(hx + 1, hy - 6, PAL.HAIR_BASE);

    if (dir === 'N' || dir === 'NE') {
        // Back of head covered completely in layered chestnut hair!
        c.ellipse(hx, hy - 1, 5.5, 4.8, PAL.HAIR_BASE);
        c.ellipse(hx - 1, hy - 3, 4, 2.5, PAL.HAIR_HI);
        c.rect(hx - 4, hy + 2, 8, 2, PAL.HAIR_SH);
        if (dir === 'NE') {
            // Tiny sliver of ear/cheek visible on right in 3/4 back view
            c.rect(hx + 3, hy, 2, 2, PAL.SKIN_BASE);
        }
    } else if (dir === 'E') {
        // Side hair sweeping down the back of neck + front bangs
        c.rect(hx - 5, hy - 3, 5, 6, PAL.HAIR_SH);
        c.rect(hx - 4, hy - 4, 4, 3, PAL.HAIR_BASE);
        c.rect(hx + 1, hy - 3, 4, 2, PAL.HAIR_BASE); // front bangs
        c.px(hx + 4, hy - 2, PAL.HAIR_HI);
    } else {
        // Front / SE framing bangs & sideburns
        c.rect(hx - 5, hy - 3, 2, 5, PAL.HAIR_SH);
        c.rect(hx + 3, hy - 3, 2, 5, PAL.HAIR_SH);
        // Sculpted spiky bangs across forehead
        c.rect(hx - 3, hy - 3, 2, 2, PAL.HAIR_BASE);
        c.rect(hx - 1, hy - 3, 2, 3, PAL.HAIR_HI);
        c.rect(hx + 1, hy - 3, 2, 2, PAL.HAIR_BASE);
    }

    // --- G. GAMEPLAY ACTION TOOLS & WEAPONS ---
    if (actionTool === 'sword') {
        if (armPose === 'swing1') {
            // Windup raised gleaming steel blade
            c.thickLine(cx + 4, bodyY - 3, cx + 10, bodyY - 9, 1.0, PAL.STONE_BASE);
            c.line(cx + 4, bodyY - 4, cx + 10, bodyY - 10, PAL.STONE_HI);
            c.px(cx + 10, bodyY - 10, PAL.WHITE);
            c.rect(cx + 3, bodyY - 4, 3, 2, PAL.GOLD_HI);
        } else if (armPose === 'swing2') {
            // Forward horizontal forged steel slash + radiant crescent arc!
            c.rect(cx + 4, bodyY + 1, 10, 2, PAL.STONE_HI);
            c.rect(cx + 4, bodyY + 3, 10, 1, PAL.STONE_SH);
            c.px(cx + 13, bodyY + 1, PAL.WHITE);
            c.rect(cx + 3, bodyY, 2, 5, PAL.GOLD_HI);
            c.line(cx + 8, bodyY - 4, cx + 13, bodyY + 1, PAL.WHITE);
            c.line(cx + 9, bodyY - 2, cx + 14, bodyY + 2, PAL.GOLD_HI);
            c.line(cx + 9, bodyY + 6, cx + 13, bodyY + 2, PAL.GOLD_BASE);
        } else {
            // Follow-through low diagonal slash
            c.thickLine(cx + 4, bodyY + 3, cx + 10, bodyY + 9, 1.0, PAL.STONE_BASE);
            c.line(cx + 4, bodyY + 2, cx + 10, bodyY + 8, PAL.STONE_HI);
            c.rect(cx + 3, bodyY + 2, 2, 2, PAL.GOLD_HI);
        }
    } else if (actionTool === 'bow') {
        c.line(cx + 6, bodyY - 3, cx + 8, bodyY + 2, PAL.WOOD_BASE);
        c.line(cx + 8, bodyY + 2, cx + 6, bodyY + 7, PAL.WOOD_SH);
        c.line(cx + 6, bodyY - 3, cx + 6, bodyY + 7, PAL.CREAM_HI); // bowstring
        if (armPose === 'swing2') {
            c.line(cx + 5, bodyY + 2, cx + 13, bodyY + 2, PAL.WOOD_HI); // arrow
            c.px(cx + 13, bodyY + 2, PAL.STONE_HI);
        }
    } else if (actionTool === 'axe') {
        const ay = armPose === 'swing1' ? bodyY - 5 : armPose === 'swing2' ? bodyY + 2 : bodyY + 6;
        c.line(cx + 3, bodyY + 2, cx + 9, ay, PAL.WOOD_BASE);
        c.rect(cx + 8, ay - 2, 4, 4, PAL.STONE_LT);
        c.px(cx + 11, ay - 1, PAL.WHITE);
    } else if (actionTool === 'pickaxe') {
        const py = armPose === 'swing1' ? bodyY - 5 : armPose === 'swing2' ? bodyY + 2 : bodyY + 6;
        c.line(cx + 3, bodyY + 2, cx + 9, py, PAL.WOOD_BASE);
        c.line(cx + 7, py - 2, cx + 11, py + 2, PAL.SLATE_HI);
        c.px(cx + 11, py + 2, PAL.WHITE);
    } else if (actionTool === 'shield') {
        c.rect(cx + 2, bodyY, 6, 8, PAL.WOOD_BASE);
        c.strokeRect(cx + 2, bodyY, 6, 8, PAL.GOLD_BASE);
        c.rect(cx + 4, bodyY + 2, 2, 4, PAL.GOLD_HI);
    } else if (actionTool === 'potion') {
        c.ellipse(cx + 5, bodyY - 1, 2.5, 2.5, PAL.RED_BASE);
        c.px(cx + 4, bodyY - 2, PAL.RED_HI);
        c.px(cx + 5, bodyY - 4, PAL.CREAM_HI);
        if (armPose === 'drink') {
            c.px(cx - 5, headY + 1, PAL.GRASS_HI);
            c.px(cx + 6, headY - 1, PAL.GOLD_HI);
        }
    } else if (actionTool === 'hammer') {
        const hy2 = armPose === 'swing1' ? bodyY - 4 : bodyY + 3;
        c.line(cx + 3, bodyY + 2, cx + 8, hy2, PAL.WOOD_BASE);
        c.rect(cx + 7, hy2 - 1, 4, 3, PAL.SLATE_LT);
        if (armPose === 'swing2') {
            c.px(cx + 10, hy2 - 3, PAL.GOLD_WHITE);
            c.px(cx + 12, hy2, PAL.FIRE_LT);
        }
    } else if (actionTool === 'rod') {
        c.line(cx + 4, bodyY + 2, cx + 13, bodyY - 6, PAL.WOOD_LT);
        c.line(cx + 13, bodyY - 6, cx + 14, bodyY + 9, PAL.CREAM_HI);
        c.rect(cx + 13, bodyY + 8, 2, 2, PAL.RED_LT); // bobber
    }

    if (armPose === 'victory') {
        c.px(cx - 6, headY - 2, PAL.GOLD_WHITE);
        c.px(cx + 7, headY - 3, PAL.GOLD_HI);
    }

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

function drawToyaDeathFrame(frameIdx) {
    const c = new PxArt(32, 32);
    if (frameIdx === 0) return drawToyaFrame('S', { hurt: true, bob: 1 });
    if (frameIdx === 1) return drawToyaFrame('S', { hurt: true, bob: 1, armPose: 'crouch' });
    // Fallen hero resting horizontally anchored strictly at y=29 (footY=59/60!)
    const y = frameIdx === 2 ? 25 : 26;
    c.ellipse(10, y, 4.5, 3.2, PAL.HAIR_BASE);
    c.ellipse(11, y + 1, 3, 2, PAL.SKIN_BASE);
    c.rect(14, y - 2, 9, 5, PAL.GRASS_SH);
    c.rect(14, y - 2, 2, 5, PAL.GOLD_BASE); // scarf
    c.rect(23, y - 1, 4, 4, PAL.WOOD_DARK); // boots
    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// 2. ALL 9 DISTINCT ORIGINAL NPCS — SHARED TOYA HUMANOID CANON (64x64, 100% 2x2)
// ============================================================================

function makeNpcBase(opts) {
    const nativeW = 32; // Strictly standardized 32x32 -> 64x64 across ALL 9 NPCs!
    const c = new PxArt(nativeW, 32);
    const cx = 16;
    const footY = 29; // Exact same foot-baseline as Toya!
    const broad = opts.broad ? 1 : 0;

    // Optional back cloak / shoulder drape behind torso
    if (opts.cloakCol) {
        c.polygon([[cx - 5 - broad, 16], [cx + 5 + broad, 16], [cx + 6 + broad, 26], [cx - 6 - broad, 26]], opts.cloakCol);
        c.rect(cx - 5 - broad, 16, 3, 9, opts.cloakHi || opts.cloakCol);
    }

    // Boots anchored strictly at footY=29 (with sole shadow & top-left highlight)
    const bootBase = opts.bootCol || PAL.WOOD_DARK;
    const bootHi = opts.bootHi || PAL.WOOD_LT;
    c.rect(cx - 4 - broad, 24, 3, 5, bootBase);
    c.rect(cx + 1 + broad, 24, 3, 5, bootBase);
    c.px(cx - 4 - broad, 26, bootHi);
    c.px(cx + 1 + broad, 26, bootHi);
    c.rect(cx - 4 - broad, footY - 1, 3, 1, PAL.WOOD_DEEP);
    c.rect(cx + 1 + broad, footY - 1, 3, 1, PAL.WOOD_DEEP);

    // Robe / Coat / Tunic body (exact same torso height & light direction as Toya!)
    const bodyW = 9 + broad * 2;
    const bx = Math.floor(cx - bodyW / 2);
    const bodyH = opts.robe ? 10 : 8;
    c.rect(bx, 17, bodyW, bodyH, opts.coatBase);
    c.rect(bx, 17, Math.ceil(bodyW / 2), bodyH - 1, opts.coatHi);
    c.rect(bx + bodyW - 2, 17, 2, bodyH, opts.coatSh);
    // Optional neckerchief / scarf collar
    if (opts.scarfCol) {
        c.rect(bx - 1, 16, bodyW + 2, 2, opts.scarfCol);
        c.rect(bx, 16, bodyW, 1, opts.scarfHi || PAL.GOLD_HI);
    }
    // Belt / apron / hem trim
    if (opts.apronCol) {
        c.rect(bx + 2, 18, bodyW - 4, 8, opts.apronCol);
        c.rect(bx + 2, 18, 2, 7, opts.apronHi || PAL.WOOD_LT);
        c.rect(bx + 3, 21, bodyW - 6, 1, PAL.WOOD_DARK);
    }
    c.rect(bx, 22, bodyW, 2, opts.beltCol || PAL.WOOD_DARK);
    c.rect(cx - 1, 22, 2, 2, PAL.GOLD_HI);
    if (opts.trimCol) {
        c.rect(bx, 17 + bodyH - 1, bodyW, 1, opts.trimCol);
    }

    // Arms, bracers & hands
    c.rect(bx - 2, 18, 2, 4, opts.sleeveCol || opts.coatHi);
    c.rect(bx - 2, 22, 2, 1, PAL.WOOD_SH);
    c.rect(bx - 2, 23, 2, 2, opts.skinBase || PAL.SKIN_BASE);
    c.rect(bx + bodyW, 18, 2, 4, opts.sleeveSh || opts.coatSh);
    c.rect(bx + bodyW, 22, 2, 1, PAL.WOOD_DARK);
    c.rect(bx + bodyW, 23, 2, 2, PAL.SKIN_SH);

    // Head & expressive face (EXACT same 5.0 x 4.5 Toya head canon & eye style!)
    const hy = 12;
    c.ellipse(cx, hy, 5, 4.5, opts.skinBase || PAL.SKIN_BASE);
    c.ellipse(cx - 1, hy - 1, 3.5, 3.2, PAL.SKIN_HI);
    c.rect(cx - 3, hy + 3, 6, 1, PAL.SKIN_SH);
    c.rect(cx - 3, hy, 2, 2, PAL.INK_DEEP);
    c.px(cx - 3, hy, PAL.WHITE);
    c.rect(cx + 1, hy, 2, 2, PAL.INK_DEEP);
    c.px(cx + 1, hy, PAL.WHITE);
    if (opts.blush) {
        c.px(cx - 4, hy + 2, PAL.RED_HI);
        c.px(cx + 3, hy + 2, PAL.RED_HI);
    }

    // Beard if any
    if (opts.beard === 'silver') {
        c.polygon([[cx - 4, hy + 2], [cx + 4, hy + 2], [cx, hy + 8]], PAL.STONE_HI);
        c.polygon([[cx - 3, hy + 2], [cx + 2, hy + 2], [cx, hy + 7]], PAL.WHITE);
        c.rect(cx - 3, hy - 2, 2, 1, PAL.STONE_HI); // bushy elder brows
        c.rect(cx + 1, hy - 2, 2, 1, PAL.STONE_HI);
    } else if (opts.beard === 'brown') {
        c.rect(cx - 4, hy + 2, 8, 3, PAL.HAIR_SH);
        c.rect(cx - 3, hy + 4, 6, 2, PAL.HAIR_DARK);
        c.px(cx - 2, hy + 2, PAL.HAIR_BASE);
    }

    // Headgear / Hair per role
    if (opts.hat === 'hood_green' || opts.hat === 'hood_purple') {
        const hBase = opts.hat === 'hood_green' ? PAL.WILD_BASE  : PAL.MAGIC_BASE;
        const hHi   = opts.hat === 'hood_green' ? PAL.GRASS_BASE : PAL.MAGIC_LT;
        const hSh   = opts.hat === 'hood_green' ? PAL.WILD_DARK  : PAL.MAGIC_DARK;
        c.polygon([[cx, 4], [cx + 6, 10], [cx + 6, 16], [cx - 6, 16], [cx - 6, 10]], hBase);
        c.polygon([[cx, 4], [cx, 10], [cx - 6, 10]], hHi);
        c.rect(cx - 5, 10, 10, 6, hSh); // deep interior hood cowl shadow
        c.ellipse(cx, hy + 0.5, 3.6, 3.2, opts.skinBase || PAL.SKIN_BASE);
        c.ellipse(cx - 1, hy, 2.2, 2.0, PAL.SKIN_HI);
        c.rect(cx - 3, hy - 2, 6, 1, PAL.SKIN_SH); // cast brow shadow from hood rim!
        c.rect(cx - 3, hy, 2, 2, PAL.INK_DEEP); c.px(cx - 3, hy, PAL.WHITE);
        c.rect(cx + 1, hy, 2, 2, PAL.INK_DEEP); c.px(cx + 1, hy, PAL.WHITE);
        c.rect(cx - 5, 15, 10, 2, hSh);
        if (opts.hat === 'hood_purple') {
            c.px(cx, 6, PAL.GOLD_HI); // arcane star pin
        } else {
            c.rect(cx - 4, 15, 8, 1, PAL.GOLD_BASE); // ranger clasp trim
        }
    } else if (opts.hat === 'beret_red') {
        // Auburn hair framing face + jaunty crimson velvet beret + golden plume!
        c.rect(cx - 5, 10, 2, 6, PAL.ROOF_BASE);
        c.rect(cx + 3, 10, 2, 6, PAL.ROOF_SH);
        c.ellipse(cx, 8, 6, 2.8, PAL.RED_BASE);
        c.ellipse(cx - 1, 7, 4, 1.5, PAL.RED_HI);
        c.rect(cx - 5, 9, 10, 1, PAL.GOLD_HI);
        c.line(cx + 4, 7, cx + 7, 4, PAL.CREAM_HI);
        c.px(cx + 6, 5, PAL.GOLD_HI);
    } else if (opts.hat === 'helm') {
        c.ellipse(cx, 9, 5.6, 3.8, PAL.STONE_BASE);
        c.ellipse(cx - 1, 8, 3.8, 2.2, PAL.STONE_HI);
        c.rect(cx - 5, 10, 10, 1, PAL.GOLD_HI);
        c.rect(cx - 5, 10, 1, 4, PAL.STONE_SH); // cheek guards
        c.rect(cx + 4, 10, 1, 4, PAL.STONE_DARK);
        c.ellipse(cx, 4, 2.6, 2, PAL.RED_BASE);
        c.px(cx - 1, 3, PAL.RED_HI);
    } else if (opts.hat === 'straw' || opts.hat === 'explorer') {
        const col = opts.hat === 'straw' ? PAL.GOLD_BASE : PAL.WOOD_BASE;
        const hi  = opts.hat === 'straw' ? PAL.GOLD_HI   : PAL.WOOD_HI;
        c.rect(cx - 5, 11, 2, 5, opts.hairCol || PAL.HAIR_BASE); // hair braids peeking out
        c.rect(cx + 3, 11, 2, 5, opts.hairCol || PAL.HAIR_SH);
        c.rect(cx - 7, 9, 14, 2, col);
        c.ellipse(cx, 7, 4.6, 2.5, col);
        c.ellipse(cx - 1, 6, 3, 1.4, hi);
        c.rect(cx - 4, 8, 8, 1, opts.hat === 'straw' ? PAL.RED_BASE : PAL.GRASS_LT);
    } else {
        // Sculpted hair matching Toya's crown volume!
        const hc = opts.hairCol || PAL.HAIR_BASE;
        const hh = opts.hairHi  || PAL.HAIR_HI;
        const hs = opts.hairSh  || PAL.HAIR_SH;
        c.ellipse(cx, 8, 5.5, 3.0, hc);
        c.ellipse(cx - 1, 7, 3.8, 1.8, hh);
        c.rect(cx - 5, 9, 2, 4, hs);
        c.rect(cx + 3, 9, 2, 4, hs);
        if (opts.headband) {
            c.rect(cx - 5, 9, 10, 1, opts.headband);
            c.px(cx - 2, 9, PAL.GOLD_HI);
            c.px(cx + 1, 9, PAL.GOLD_HI);
        }
    }

    // Role Prop / Silhouette signature!
    if (opts.prop === 'staff') {
        c.rect(bx - 4, 10, 2, 19, PAL.WOOD_BASE);
        c.rect(bx - 4, 10, 1, 18, PAL.WOOD_HI);
        c.ellipse(bx - 3, 9, 2, 2, opts.staffGem || PAL.GOLD_HI);
        c.px(bx - 3, 8, PAL.WHITE);
    } else if (opts.prop === 'hammer') {
        c.rect(bx + bodyW + 1, 15, 2, 11, PAL.WOOD_BASE);
        c.rect(bx + bodyW - 1, 12, 6, 4, PAL.SLATE_LT);
        c.rect(bx + bodyW - 1, 12, 5, 1, PAL.STONE_HI);
    } else if (opts.prop === 'spear') {
        c.rect(bx + bodyW + 2, 8, 2, 21, PAL.WOOD_SH);
        c.polygon([[bx + bodyW + 3, 4], [bx + bodyW + 5, 9], [bx + bodyW + 1, 9]], PAL.STONE_HI);
        c.rect(bx + bodyW + 1, 9, 4, 1, PAL.GOLD_HI);
    } else if (opts.prop === 'flask') {
        c.ellipse(bx + bodyW + 2, 22, 2.8, 2.8, PAL.WATER_LT);
        c.px(bx + bodyW + 1, 21, PAL.WATER_FOAM);
        c.rect(bx + bodyW + 1, 18, 2, 2, PAL.CREAM_HI);
    } else if (opts.prop === 'bag') {
        c.ellipse(bx + bodyW + 1, 24, 3, 3, PAL.GOLD_SH);
        c.ellipse(bx + bodyW + 1, 23, 2, 2, PAL.GOLD_BASE);
        c.px(bx + bodyW, 22, PAL.GOLD_WHITE);
    } else if (opts.prop === 'basket') {
        c.rect(bx + bodyW, 22, 5, 4, PAL.WOOD_BASE);
        c.rect(bx + bodyW, 22, 5, 1, PAL.WOOD_HI);
        c.px(bx + bodyW + 1, 21, PAL.GRASS_HI);
        c.px(bx + bodyW + 3, 21, PAL.RED_LT);
    } else if (opts.prop === 'scroll') {
        c.rect(bx + bodyW + 1, 20, 3, 6, PAL.CREAM_HI);
        c.rect(bx + bodyW + 1, 22, 3, 1, PAL.RED_BASE);
    }

    c.outline(PAL.INK, PAL.INK_SOFT);
    return c;
}

// ============================================================================
// RUN BATCH 4A (TOYA + 9 NPCS)
// ============================================================================

function generateCharactersV2() {
    fs.mkdirSync(charDir, { recursive: true });
    fs.mkdirSync(actDir, { recursive: true });
    fs.mkdirSync(npcDir, { recursive: true });

    const DIRS_8 = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
    const CARD_4 = ['S', 'W', 'E', 'N']; // matches TOYA_CARD4_TO_ROW: down=0, left=1, right=2, up=3

    // 1. Toya Master Reference
    drawToyaFrame('S').save(path.join(charDir, 'toya_master_ref.png'), 2);

    // 2. Toya 8-dir Idle (2 cols x 8 rows = 128x512)
    const idleRows = DIRS_8.map((d) => [
        drawToyaFrame(d, { bob: 0, scarfSway: 0 }).scale(2),
        drawToyaFrame(d, { bob: 1, scarfSway: 1 }).scale(2)
    ]);
    writePNG(path.join(charDir, 'toya_idle_8dir.png'), packGridSheet(idleRows));

    // 3. Toya 8-dir Walk (4 cols x 8 rows = 256x512)
    const walkRows = DIRS_8.map((d) => [
        drawToyaFrame(d, { step: 0, bob: 0 }).scale(2),
        drawToyaFrame(d, { step: -1, bob: -1 }).scale(2),
        drawToyaFrame(d, { step: 0, bob: 0 }).scale(2),
        drawToyaFrame(d, { step: 1, bob: -1 }).scale(2)
    ]);
    writePNG(path.join(charDir, 'toya_walk_8dir.png'), packGridSheet(walkRows));

    // 4. Toya 8-dir Run (4 cols x 8 rows = 256x512)
    const runRows = DIRS_8.map((d) => [
        drawToyaFrame(d, { step: -1, run: true, bob: -1 }).scale(2),
        drawToyaFrame(d, { step: 0, run: true, bob: 0 }).scale(2),
        drawToyaFrame(d, { step: 1, run: true, bob: -1 }).scale(2),
        drawToyaFrame(d, { step: 0, run: true, bob: 1 }).scale(2)
    ]);
    writePNG(path.join(charDir, 'toya_run_8dir.png'), packGridSheet(runRows));

    // 5. Toya Compatibility Spritesheet (3 cols x 4 rows = 192x256)
    const compatRows = CARD_4.map((d) => [
        drawToyaFrame(d, { step: 0 }).scale(2),
        drawToyaFrame(d, { step: -1, bob: -1 }).scale(2),
        drawToyaFrame(d, { step: 1, bob: -1 }).scale(2)
    ]);
    writePNG(path.join(charDir, 'toya_spritesheet.png'), packGridSheet(compatRows));

    // 6. All 13 Manifest Action Spritesheets + 2 New V2 Actions (fish, victory)
    const make4DirSheet = (frameBuilders) => packGridSheet(CARD_4.map((d) => frameBuilders.map((fn) => fn(d).scale(2))));

    writePNG(path.join(actDir, 'toya_attack_sword.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'swing1', tool: 'sword', step: -1 }),
        (d) => drawToyaFrame(d, { armPose: 'swing2', tool: 'sword', step: 1, leanX: d === 'E' ? 2 : d === 'W' ? -2 : 0 }),
        (d) => drawToyaFrame(d, { armPose: 'swing3', tool: 'sword', step: 0 })
    ]));
    writePNG(path.join(actDir, 'toya_attack_ranged.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'swing1', tool: 'bow' }),
        (d) => drawToyaFrame(d, { armPose: 'swing2', tool: 'bow', step: -1 }),
        (d) => drawToyaFrame(d, { armPose: 'swing3', tool: 'bow' })
    ]));
    writePNG(path.join(actDir, 'toya_dodge.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'crouch', run: true, step: -1 }),
        (d) => drawToyaFrame(d, { armPose: 'crouch', run: true, step: 1, bob: 2 }),
        (d) => drawToyaFrame(d, { step: 0, bob: 0 })
    ]));
    writePNG(path.join(actDir, 'toya_block.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { tool: 'shield', bob: 1 }),
        (d) => drawToyaFrame(d, { tool: 'shield', bob: 0, step: -1 })
    ]));
    writePNG(path.join(actDir, 'toya_hurt.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { hurt: true, bob: -1, step: -1 }),
        (d) => drawToyaFrame(d, { hurt: true, bob: 1, step: 0 })
    ]));
    writePNG(path.join(actDir, 'toya_death.png'), packHorizontalStrip([0, 1, 2, 3].map((i) => drawToyaDeathFrame(i).scale(2))));
    writePNG(path.join(actDir, 'toya_harvest_wood.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'swing1', tool: 'axe' }),
        (d) => drawToyaFrame(d, { armPose: 'swing2', tool: 'axe', step: 1 }),
        (d) => drawToyaFrame(d, { armPose: 'swing3', tool: 'axe', step: 0 })
    ]));
    writePNG(path.join(actDir, 'toya_harvest_mine.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'swing1', tool: 'pickaxe' }),
        (d) => drawToyaFrame(d, { armPose: 'swing2', tool: 'pickaxe', step: 1 }),
        (d) => drawToyaFrame(d, { armPose: 'swing3', tool: 'pickaxe', step: 0 })
    ]));
    writePNG(path.join(actDir, 'toya_harvest_herb.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'crouch', bob: 1 }),
        (d) => drawToyaFrame(d, { armPose: 'crouch', bob: 2, step: 1 })
    ]));
    writePNG(path.join(actDir, 'toya_interact.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'raise', bob: 0 }),
        (d) => drawToyaFrame(d, { armPose: 'normal', bob: 1 })
    ]));
    writePNG(path.join(actDir, 'toya_craft.png'), packHorizontalStrip([
        drawToyaFrame('S', { armPose: 'swing1', tool: 'hammer' }).scale(2),
        drawToyaFrame('S', { armPose: 'swing2', tool: 'hammer', bob: 1 }).scale(2),
        drawToyaFrame('S', { armPose: 'swing1', tool: 'hammer' }).scale(2)
    ]));
    writePNG(path.join(actDir, 'toya_potion.png'), packHorizontalStrip([
        drawToyaFrame('S', { armPose: 'raise', tool: 'potion' }).scale(2),
        drawToyaFrame('S', { armPose: 'drink', tool: 'potion', bob: -1 }).scale(2),
        drawToyaFrame('S', { armPose: 'normal', tool: 'potion' }).scale(2)
    ]));
    writePNG(path.join(actDir, 'toya_tool.png'), make4DirSheet([
        (d) => drawToyaFrame(d, { armPose: 'swing1', tool: 'axe' }),
        (d) => drawToyaFrame(d, { armPose: 'swing2', tool: 'axe', step: 1 })
    ]));
    // New V2 Actions: Fishing & Victory
    writePNG(path.join(actDir, 'toya_fish.png'), packHorizontalStrip([
        drawToyaFrame('E', { armPose: 'raise', tool: 'rod' }).scale(2),
        drawToyaFrame('E', { armPose: 'normal', tool: 'rod', bob: 1 }).scale(2),
        drawToyaFrame('E', { armPose: 'raise', tool: 'rod', bob: -1 }).scale(2)
    ]));
    writePNG(path.join(actDir, 'toya_victory.png'), packHorizontalStrip([
        drawToyaFrame('S', { armPose: 'raise', bob: 0 }).scale(2),
        drawToyaFrame('S', { armPose: 'victory', bob: -2 }).scale(2),
        drawToyaFrame('S', { armPose: 'victory', bob: -1 }).scale(2)
    ]));

    // 7. All 9 Distinct Original NPCs — Standardized 64x64 (32x32 x2, 100% unified with Toya!)
    makeNpcBase({
        hat: 'hood_green', robe: true, prop: 'staff', staffGem: PAL.WATER_HI,
        cloakCol: PAL.GRASS_SH, cloakHi: PAL.GRASS_BASE,
        scarfCol: PAL.GOLD_BASE, scarfHi: PAL.GOLD_HI,
        coatHi: PAL.GRASS_LT, coatBase: PAL.GRASS_BASE, coatSh: PAL.GRASS_SH,
        trimCol: PAL.GOLD_BASE
    }).save(path.join(charDir, 'npc_guide.png'), 2);

    makeNpcBase({
        beard: 'silver', hairCol: PAL.STONE_HI, hairHi: PAL.WHITE, hairSh: PAL.STONE_LT,
        robe: true, prop: 'staff', staffGem: PAL.GOLD_HI,
        cloakCol: PAL.ROOF_SH, cloakHi: PAL.ROOF_BASE,
        coatHi: PAL.GOLD_HI, coatBase: PAL.ROOF_LT, coatSh: PAL.ROOF_SH,
        trimCol: PAL.GOLD_HI
    }).save(path.join(charDir, 'npc_elder.png'), 2);

    makeNpcBase({
        hat: 'straw', blush: true, prop: 'basket',
        hairCol: PAL.HAIR_BASE, apronCol: PAL.CREAM_BASE, apronHi: PAL.CREAM_HI,
        coatHi: PAL.BLUE_HI, coatBase: PAL.BLUE_BASE, coatSh: PAL.BLUE_SH,
        trimCol: PAL.CREAM_BASE
    }).save(path.join(npcDir, 'npc_villager.png'), 2);

    makeNpcBase({
        broad: true, beard: 'brown', hairCol: PAL.HAIR_DARK, hairHi: PAL.HAIR_SH, hairSh: PAL.INK_DEEP,
        headband: PAL.RED_BASE, apronCol: PAL.WOOD_SH, apronHi: PAL.WOOD_BASE, prop: 'hammer',
        coatHi: PAL.CREAM_BASE, coatBase: PAL.CREAM_SH, coatSh: PAL.CREAM_DARK,
        sleeveCol: PAL.SKIN_BASE, sleeveSh: PAL.SKIN_SH
    }).save(path.join(npcDir, 'npc_blacksmith.png'), 2);

    makeNpcBase({
        hat: 'beret_red', blush: true, prop: 'bag',
        cloakCol: PAL.RED_SH, cloakHi: PAL.RED_BASE,
        coatHi: PAL.RED_LT, coatBase: PAL.RED_BASE, coatSh: PAL.RED_SH,
        trimCol: PAL.GOLD_HI
    }).save(path.join(npcDir, 'npc_merchant.png'), 2);

    makeNpcBase({
        hairCol: PAL.WOOD_BASE, hairHi: PAL.WOOD_HI, headband: PAL.WOOD_DARK,
        apronCol: PAL.DIRT_BASE, apronHi: PAL.DIRT_HI, prop: 'scroll',
        coatHi: PAL.CREAM_HI, coatBase: PAL.CREAM_BASE, coatSh: PAL.CREAM_SH
    }).save(path.join(npcDir, 'npc_artisan.png'), 2);

    makeNpcBase({
        broad: true, hat: 'helm', prop: 'spear',
        cloakCol: PAL.BLUE_DARK, cloakHi: PAL.BLUE_SH,
        coatHi: PAL.SLATE_HI, coatBase: PAL.BLUE_BASE, coatSh: PAL.BLUE_DARK,
        trimCol: PAL.GOLD_BASE, bootCol: PAL.SLATE_DARK, bootHi: PAL.SLATE_HI
    }).save(path.join(npcDir, 'npc_guard.png'), 2);

    makeNpcBase({
        hat: 'explorer', prop: 'bag',
        scarfCol: PAL.GRASS_BASE, scarfHi: PAL.GRASS_LT,
        coatHi: PAL.WOOD_HI, coatBase: PAL.WOOD_BASE, coatSh: PAL.WOOD_SH,
        trimCol: PAL.GRASS_LT
    }).save(path.join(npcDir, 'npc_explorer.png'), 2);

    makeNpcBase({
        hat: 'hood_purple', robe: true, prop: 'flask',
        cloakCol: PAL.MAGIC_DARK, cloakHi: PAL.MAGIC_SH,
        coatHi: PAL.MAGIC_LT, coatBase: PAL.MAGIC_BASE, coatSh: PAL.MAGIC_SH,
        trimCol: PAL.GOLD_HI
    }).save(path.join(npcDir, 'npc_alchemist.png'), 2);

    console.log('[V2 Characters] Generated Toya (master + 8-dir idle/walk/run + 15 actions) & all 9 distinct NPCs.');
}

if (require.main === module) {
    generateCharactersV2();
}

module.exports = { generateCharactersV2 };
