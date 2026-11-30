/**
 * scripts/spritekiln/run_pipeline.js
 * Unified CLI orchestrator for Toya Adventure's SpriteKiln local asset pipeline.
 * Usage:
 *   node scripts/spritekiln/run_pipeline.js --phase=terrains
 *   node scripts/spritekiln/run_pipeline.js --phase=all [--force]
 */

const { execFileSync } = require('child_process');
const path = require('path');

const PHASES = {
    terrains: 'generate_terrains.js',
    vegetation: 'generate_vegetation.js',
    buildings: 'generate_buildings.js',
    toya: 'generate_toya.js',
    equipment: 'generate_equipment.js',
    npcs: 'generate_npcs_enemies.js',
    resources: 'generate_resources_ui.js'
};

const argPhase = (process.argv.find(a => a.startsWith('--phase=')) || '--phase=all').split('=')[1];
const extraArgs = process.argv.includes('--force') ? ['--force'] : [];

const toRun = argPhase === 'all' ? Object.keys(PHASES) : [argPhase];
for (const p of toRun) {
    if (!PHASES[p]) {
        console.error(`Unknown phase "${p}". Valid: ${Object.keys(PHASES).join(', ')}, all`);
        process.exit(1);
    }
    const scriptPath = path.join(__dirname, PHASES[p]);
    console.log(`\n========== [SpriteKiln Pipeline] Running phase: ${p} ==========`);
    execFileSync(process.execPath, [scriptPath, ...extraArgs], { stdio: 'inherit' });
}

console.log('\n========== [SpriteKiln Pipeline] Running QA validation ==========');
execFileSync(process.execPath, [path.join(__dirname, 'validate_assets.js')], { stdio: 'inherit' });
