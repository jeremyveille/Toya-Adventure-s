/**
 * src/scenes/CharacterShowcaseScene.js
 * Scène de test et d'étalonnage visuel regroupant TOUS les personnages de Toya Adventure's
 * sur le terrain réel (herbe/chemin 64px) :
 *   - Mode 'humanoids' : Toya 8 directions, Toya actions, Toya + 9 PNJ alignés (ombres + '!'),
 *                        et Toya avec calques d'équipement modulaires.
 *   - Mode 'bestiary'  : Toya (référence échelle) + 11 ennemis, mini-boss & boss animés (4 frames).
 * Accès : ?showcase=characters (ou ?showcase=bestiary) dans l'URL, ou touche [Tab] pour basculer.
 * Compatible navigateur & Node headless.
 */
class CharacterShowcaseScene extends Phaser.Scene {
    constructor() {
        super('CharacterShowcaseScene');
    }

    init(data) {
        const urlBestiary = typeof window !== 'undefined' && window.location && /[?&]showcase=bestiary/.test(window.location.search);
        this.showcaseMode = (data && data.mode) ? data.mode : (urlBestiary ? 'bestiary' : 'humanoids');
        this.showGuides = !(data && data.showGuides === false);
        this.useLegacyNpcScale = Boolean(data && data.useLegacyNpcScale === true);
    }

    preload() {
        if (typeof preloadSceneAssets === 'function') {
            preloadSceneAssets(this, ['terrain', 'character', 'monster', 'equipment', 'prop']);
        }
    }

    create() {
        if (this.cameras && this.cameras.main) {
            this.cameras.main.roundPixels = true;
            this.cameras.main.setZoom(1);
        }

        // Enforce nearest-neighbor filtering on every loaded character/monster/equipment texture
        if (this.textures && this.textures.list && typeof Phaser !== 'undefined' && Phaser.Textures && Phaser.Textures.FilterMode) {
            Object.values(this.textures.list).forEach(tex => {
                if (tex && typeof tex.setFilter === 'function' && tex.key !== '__DEFAULT' && tex.key !== '__MISSING') {
                    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
                }
            });
        }

        // Real meadow grass + warm dirt comparison strips (64x64 native 1:1 grid)
        const hasTileset = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('tileset_meadow_dirt'));
        const bg = this.add.graphics().setDepth(0);
        if (hasTileset && typeof this.add.image === 'function') {
            for (let ty = 0; ty < 10; ty++) {
                for (let tx = 0; tx < 13; tx++) {
                    const frame = ((tx * 3 + ty * 5) % 4);
                    this.add.image(tx * 64 + 32, ty * 64 + 32, 'tileset_meadow_dirt', frame).setDepth(0);
                }
            }
        } else {
            bg.fillStyle(0x5c9e2b, 1);
            bg.fillRect(0, 0, 800, 600);
        }

        // Subtle dark header banner
        const hdr = this.add.graphics().setDepth(500);
        hdr.fillStyle(0x1a1418, 0.88);
        hdr.fillRect(0, 0, 800, 34);
        hdr.fillStyle(0xd4af37, 1);
        hdr.fillRect(0, 33, 800, 2);

        const title = this.showcaseMode === 'bestiary'
            ? 'TOYA — BESTIAIRE (11 ENNEMIS & BOSS)'
            : 'TOYA — HUMANOIDES (8-DIR, 9 PNJ & EQUIP.)';
        this.add.text(12, 11, title, {
            fontSize: '9px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffe37d'
        }).setDepth(501);
        this.add.text(788, 11, '[TAB] Page  [G] Guides  [ESC] Jeu', {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#cfd8dc'
        }).setOrigin(1, 0).setDepth(501);

        this.guideGraphics = this.add.graphics().setDepth(5);

        if (this.showcaseMode === 'bestiary') {
            this._renderBestiaryPage();
        } else {
            this._renderHumanoidsPage();
        }

        // Interactive keyboard controls
        if (this.input && this.input.keyboard && typeof this.input.keyboard.on === 'function') {
            this.input.keyboard.on('keydown-TAB', (ev) => {
                if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
                this.scene.restart({ mode: this.showcaseMode === 'bestiary' ? 'humanoids' : 'bestiary', showGuides: this.showGuides });
            });
            this.input.keyboard.on('keydown-G', () => {
                this.scene.restart({ mode: this.showcaseMode, showGuides: !this.showGuides });
            });
            this.input.keyboard.on('keydown-ESC', () => {
                this.scene.start('WorldScene', { map: (typeof window !== 'undefined' && window.__BROWSER_BOOT_MAP__) || 'Clairiere' });
            });
        }
    }

    _drawBaseline(y, label, bandHeight = 64) {
        if (this.showGuides) {
            // Foot baseline (bright amber) + head-top 52px reference line (soft cyan)
            this.guideGraphics.fillStyle(0xffe082, 0.75);
            this.guideGraphics.fillRect(16, y, 768, 1);
            this.guideGraphics.fillStyle(0x80deea, 0.4);
            this.guideGraphics.fillRect(16, y - 52, 768, 1);
            this.guideGraphics.fillStyle(0x1a1418, 0.52);
            this.guideGraphics.fillRect(10, y - bandHeight - 16, 780, 15);
        }
        this.add.text(16, y - bandHeight - 13, label, {
            fontSize: '8px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#f5e5b8'
        }).setDepth(500);
    }

    _placeShadow(x, y, sx = 0.85, sy = 0.55) {
        const hasShadow = Boolean(this.textures && typeof this.textures.exists === 'function' && this.textures.exists('prop_shadow'));
        if (hasShadow) {
            const sh = this.add.sprite(x, y, 'prop_shadow');
            sh.setScale(sx, sy);
            sh.setDepth(Math.floor(y) - 0.5);
            return sh;
        }
        if (typeof this.add.ellipse === 'function') {
            return this.add.ellipse(x, y, Math.round(32 * sx), Math.round(16 * sy), 0x1a1418, 0.45).setDepth(Math.floor(y) - 0.5);
        }
        return null;
    }

    _placeCaption(x, y, text) {
        this.add.text(x, y + 8, text, {
            fontSize: '7px',
            fontFamily: '"Press Start 2P", monospace',
            color: '#ffffff',
            stroke: '#1a1418',
            strokeThickness: 3
        }).setOrigin(0.5, 0).setDepth(500);
    }

    _ensureAnim(animKey, texKey, start, end, frameRate = 6) {
        if (!this.anims || typeof this.anims.exists !== 'function') return false;
        if (!this.textures || !this.textures.exists(texKey)) return false;
        if (!this.anims.exists(animKey)) {
            this.anims.create({
                key: animKey,
                frames: this.anims.generateFrameNumbers(texKey, { start, end }),
                frameRate,
                repeat: -1
            });
        }
        return true;
    }

    _renderHumanoidsPage() {
        const dirs = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];

        // ROW 1: Toya 8 directions (animated walk)
        const r1Y = 128;
        this._drawBaseline(r1Y, '1. TOYA — 8 DIRECTIONS (MARCHE 64x64, ORIGIN 0.5 / 0.95, SCALE 1.0)', 64);
        dirs.forEach((dir, i) => {
            const x = 80 + i * 90;
            this._placeShadow(x, r1Y, 0.85, 0.55);
            const sp = this.add.sprite(x, r1Y, 'toya_walk_8dir', i * 4);
            sp.setOrigin(0.5, 0.95);
            sp.setScale(1.0);
            sp.setDepth(Math.floor(r1Y));
            if (this._ensureAnim(`sc-walk-${dir}`, 'toya_walk_8dir', i * 4, i * 4 + 3, 7)) {
                sp.play(`sc-walk-${dir}`);
            }
            this._placeCaption(x, r1Y, dir);
        });

        // ROW 2: Toya core actions
        const r2Y = 262;
        this._drawBaseline(r2Y, '2. TOYA — ANIMATIONS ACTIONS (REPOS, COURSE, EPEE, ARC, BOIS, MINE, DEGATS, VICTOIRE)', 64);
        const actions = [
            { label: 'Idle', tex: 'toya_idle_8dir', s: 0, e: 1, fps: 3 },
            { label: 'Run', tex: 'toya_run_8dir', s: 24, e: 27, fps: 10 },
            { label: 'Sword', tex: 'toya_attack_sword', s: 6, e: 8, fps: 8 },
            { label: 'Bow', tex: 'toya_attack_ranged', s: 6, e: 8, fps: 6 },
            { label: 'Wood', tex: 'toya_harvest_wood', s: 6, e: 8, fps: 7 },
            { label: 'Mine', tex: 'toya_harvest_mine', s: 6, e: 8, fps: 7 },
            { label: 'Herb', tex: 'toya_harvest_herb', s: 0, e: 1, fps: 5 },
            { label: 'Hurt', tex: 'toya_hurt', s: 0, e: 1, fps: 5 },
            { label: 'Win', tex: 'toya_victory', s: 0, e: 2, fps: 6 }
        ];
        actions.forEach((a, i) => {
            const x = 64 + i * 84;
            this._placeShadow(x, r2Y, 0.85, 0.55);
            if (this.textures.exists(a.tex)) {
                const sp = this.add.sprite(x, r2Y, a.tex, a.s);
                sp.setOrigin(0.5, 0.95);
                sp.setScale(1.0);
                sp.setDepth(Math.floor(r2Y));
                if (this._ensureAnim(`sc-act-${a.label}`, a.tex, a.s, a.e, a.fps)) {
                    sp.play(`sc-act-${a.label}`);
                }
            }
            this._placeCaption(x, r2Y, a.label);
        });

        // ROW 3: Toya Reference + ALL 9 NPCs side-by-side with shadows & quest '!' indicators
        const r3Y = 412;
        this._drawBaseline(r3Y, '3. COMPARAISON TOYA + 9 PNJ (SILHOUETTES, PROPORTIONS, OMBRES & MARQUEURS !)', 68);
        const humanoids = [
            { label: 'TOYA', tex: 'toya_idle_8dir', frame: 0, isToya: true },
            { label: 'Guide', tex: 'npc_guide' },
            { label: 'Elder', tex: 'npc_elder' },
            { label: 'Villag.', tex: 'npc_villager' },
            { label: 'Borin', tex: 'npc_blacksmith' },
            { label: 'Lyra', tex: 'npc_merchant' },
            { label: 'Milo', tex: 'npc_artisan' },
            { label: 'Guard', tex: 'npc_guard' },
            { label: 'Explor.', tex: 'npc_explorer' },
            { label: 'Alch.', tex: 'npc_alchemist' }
        ];
        humanoids.forEach((h, i) => {
            const x = 48 + i * 78;
            this._placeShadow(x, r3Y, 0.85, 0.55);
            if (this.textures.exists(h.tex)) {
                const sp = this.add.sprite(x, r3Y, h.tex, h.frame || 0);
                if (h.isToya || !this.useLegacyNpcScale) {
                    sp.setOrigin(0.5, 0.95);
                    sp.setScale(1.0);
                } else {
                    sp.setOrigin(0.5, 0.90);
                    sp.setScale(0.84);
                }
                sp.setDepth(Math.floor(r3Y));
            }
            if (!h.isToya) {
                const indY = r3Y - 64;
                this.add.text(x, indY, '!', {
                    fontSize: '12px',
                    fontFamily: '"Press Start 2P", monospace',
                    color: '#ffea00',
                    stroke: '#1a1418',
                    strokeThickness: 4
                }).setOrigin(0.5).setDepth(Math.floor(r3Y) + 20);
            }
            this._placeCaption(x, r3Y, h.label);
        });

        // ROW 4: Toya + modular equipment layers
        const r4Y = 556;
        this._drawBaseline(r4Y, '4. TOYA — CALQUES D EQUIPEMENT VERROUILLES (ORIGIN 0.5 / 0.95)', 64);
        const equips = [
            { label: 'Sword', layer: 'equip_layer_sword_iron' },
            { label: 'Axe', layer: 'equip_layer_axe_woodcutter' },
            { label: 'Pick', layer: 'equip_layer_pickaxe_miner' },
            { label: 'Bow', layer: 'equip_layer_bow_hunter' },
            { label: 'Staff', layer: 'equip_layer_staff_arcane' },
            { label: 'Shield', layer: 'equip_layer_shield_oak' },
            { label: 'Helm', layer: 'equip_layer_helmet_iron' },
            { label: 'Armor', layer: 'equip_layer_armor_leather' },
            { label: 'Cape', layer: 'equip_layer_cape_crimson' }
        ];
        equips.forEach((eq, i) => {
            const x = 64 + i * 84;
            this._placeShadow(x, r4Y, 0.85, 0.55);
            const base = this.add.sprite(x, r4Y, 'toya_idle_8dir', 0);
            base.setOrigin(0.5, 0.95).setScale(1.0).setDepth(Math.floor(r4Y));
            if (this.textures.exists(eq.layer)) {
                const ov = this.add.sprite(x, r4Y, eq.layer, 0);
                ov.setOrigin(0.5, 0.95).setScale(1.0).setDepth(Math.floor(r4Y) + (eq.label === 'Cape' ? -0.15 : 0.3));
            }
            this._placeCaption(x, r4Y, eq.label);
        });
    }

    _renderBestiaryPage() {
        // ROW 1: Toya + 7 standard 64x64 enemies
        const r1Y = 200;
        this._drawBaseline(r1Y, '1. BESTIAIRE STANDARD (64x64) vs TOYA — ANIMATION 4 FRAMES', 70);
        const std = [
            { label: 'TOYA', tex: 'toya_idle_8dir', staticFrame: 0, sx: 0.85, sy: 0.55 },
            { label: 'Slime', tex: 'monster_slime_sheet', sx: 0.95, sy: 0.55 },
            { label: 'Goblin', tex: 'monster_shooter_sheet', sx: 0.85, sy: 0.55 },
            { label: 'Spriggan', tex: 'monster_forest_creature_sheet', sx: 0.95, sy: 0.55 },
            { label: 'Wolf', tex: 'monster_wolf_sheet', sx: 1.05, sy: 0.55 },
            { label: 'Spider', tex: 'monster_spider_sheet', sx: 1.05, sy: 0.55 },
            { label: 'Bandit', tex: 'monster_bandit_sheet', sx: 0.85, sy: 0.55 },
            { label: 'Skeleton', tex: 'monster_skeleton_sheet', sx: 0.85, sy: 0.55 }
        ];
        std.forEach((m, i) => {
            const x = 66 + i * 95;
            this._placeShadow(x, r1Y, m.sx, m.sy);
            if (this.textures.exists(m.tex)) {
                const sp = this.add.sprite(x, r1Y, m.tex, 0);
                sp.setOrigin(0.5, 0.95).setScale(1.0).setDepth(Math.floor(r1Y));
                if (m.staticFrame === undefined && this._ensureAnim(`sc-mon-${m.label}`, m.tex, 0, 3, 4)) {
                    sp.play(`sc-mon-${m.label}`);
                }
            }
            this._placeCaption(x, r1Y, m.label);
        });

        // ROW 2: Toya + 4 Elite / Boss creatures (64x64, 96x96, 128x128)
        const r2Y = 470;
        this._drawBaseline(r2Y, '2. CREATURES ELITES, MINI-BOSS (96x96) & BOSS GARDIEN (128x128) vs TOYA', 130);
        const elites = [
            { label: 'TOYA', tex: 'toya_idle_8dir', x: 85, staticFrame: 0, sx: 0.85, sy: 0.55 },
            { label: 'Spirit', tex: 'monster_ancient_spirit_sheet', x: 205, sx: 0.85, sy: 0.55 },
            { label: 'Golem', tex: 'monster_golem_sheet', x: 350, sx: 1.45, sy: 0.85 },
            { label: 'Warden', tex: 'monster_mini_boss_sheet', x: 515, sx: 1.55, sy: 0.88 },
            { label: 'Boss Guardian', tex: 'monster_boss_sheet', x: 695, sx: 2.15, sy: 1.15 }
        ];
        elites.forEach((m) => {
            this._placeShadow(m.x, r2Y, m.sx, m.sy);
            if (this.textures.exists(m.tex)) {
                const sp = this.add.sprite(m.x, r2Y, m.tex, 0);
                sp.setOrigin(0.5, 0.95).setScale(1.0).setDepth(Math.floor(r2Y));
                if (m.staticFrame === undefined && this._ensureAnim(`sc-mon-${m.label}`, m.tex, 0, 3, 4)) {
                    sp.play(`sc-mon-${m.label}`);
                }
            }
            this._placeCaption(m.x, r2Y, m.label);
        });
    }
}

if (typeof window !== 'undefined') {
    window.CharacterShowcaseScene = CharacterShowcaseScene;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CharacterShowcaseScene;
}
