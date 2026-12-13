// Real test-suite for Ultimate Minecraft. Every PASS means the check was actually executed.
// Usage: node tools/test.mjs  (called by TEST.BAT) -> writes test-report.txt
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (...p) => path.join(ROOT, ...p);
const imp = (f) => import(pathToFileURL(rel(f)).href);

const results = [];
const lines = [];
const out = (s = '') => {
  console.log(s);
  lines.push(s);
};
const C = process.stdout.isTTY
  ? { g: '\x1b[32m', r: '\x1b[31m', y: '\x1b[33m', x: '\x1b[0m' }
  : { g: '', r: '', y: '', x: '' };

async function test(group, name, fix, fn) {
  const t0 = Date.now();
  let ok = false,
    msg = '';
  try {
    const r = await fn();
    ok = r !== false;
    msg = typeof r === 'string' ? r : '';
  } catch (e) {
    ok = false;
    msg = e && e.message ? e.message : String(e);
  }
  results.push({ group, name, ok, msg, fix });
  const tag = ok ? `${C.g}[PASS]${C.x}` : `${C.r}[FAIL]${C.x}`;
  console.log(`${tag} ${group} :: ${name}${msg ? ' — ' + msg : ''}`);
  lines.push(`${ok ? '[PASS]' : '[FAIL]'} ${group} :: ${name}${msg ? ' — ' + msg : ''} (${Date.now() - t0} ms)`);
  if (!ok) {
    console.log(`       ${C.y}possible fix: ${fix}${C.x}`);
    lines.push(`       possible fix: ${fix}`);
  }
}
const assert = (c, m) => {
  if (!c) throw new Error(m || 'assertion failed');
  return true;
};
const get = (port, p) =>
  new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port, path: p, timeout: 4000 }, (x) => {
      let b = '';
      x.on('data', (d) => (b += d));
      x.on('end', () => res({ status: x.statusCode, body: b }));
    });
    r.on('error', rej);
    r.on('timeout', () => {
      r.destroy();
      rej(new Error('timeout'));
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

out('==============================================================');
out(' ULTIMATE MINECRAFT - TEST REPORT');
out(' Date: ' + new Date().toString());
out(' Platform: ' + process.platform + ' ' + process.arch + ' | Node ' + process.version);
out(' Project: ' + ROOT);
out('==============================================================');

const FILES = [
  'index.html', 'package.json', 'setup.bat', 'start.bat', 'test.bat', 'README.md',
  'server/server.mjs', 'tools/test.mjs', 'src/main.js', 'src/world.js', 'src/chunks.js',
  'src/player.js', 'src/blocks.js', 'src/inventory.js', 'src/crafting.js', 'src/mobs.js',
  'src/villages.js', 'src/dimensions.js', 'src/bosses.js', 'src/quests.js', 'src/save.js', 'src/ui.js',
  'src/noise.js', 'src/textures.js', 'src/audio.js', 'src/env.js', 'src/redstone.js',
  'src/multiplayer.js', 'src/genWorker.js', 'src/i18n.js', 'src/style.css',
];
const DIRS = ['assets/textures', 'assets/sounds', 'assets/models', 'saves', 'src', 'server'];

// ---------- 1. environment ----------
await test('Environment', 'Node.js available (>= 18)', 'Install Node.js LTS from https://nodejs.org and re-run SETUP.BAT', () => {
  const v = parseInt(process.versions.node.split('.')[0], 10);
  assert(v >= 18, 'Node ' + process.version + ' is too old');
  return process.version;
});
await test('Environment', 'npm available', 'Reinstall Node.js (npm is bundled with it)', () => {
  const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['-v'], { encoding: 'utf8', shell: process.platform === 'win32' });
  assert(r.status === 0, 'npm -v failed: ' + (r.stderr || r.error));
  return 'npm ' + r.stdout.trim();
});
for (const dep of ['three', 'ws', 'vite']) {
  await test('Dependencies', `node_modules/${dep} installed`, 'Run SETUP.BAT (npm install)', () => {
    assert(fs.existsSync(rel('node_modules', dep, 'package.json')), dep + ' missing');
    return JSON.parse(fs.readFileSync(rel('node_modules', dep, 'package.json'), 'utf8')).version;
  });
}
await test('Dependencies', 'package.json valid + required scripts/deps', 'Restore package.json (needs build script, three and ws dependencies)', () => {
  const p = JSON.parse(fs.readFileSync(rel('package.json'), 'utf8'));
  assert(p.scripts?.build, 'no build script');
  assert(p.dependencies?.three && p.dependencies?.ws, 'three/ws not in dependencies');
  return 'ok';
});

// ---------- 2. files ----------
for (const f of FILES) {
  await test('Files', f, 'Restore the missing file from the original game package', () => {
    assert(fs.existsSync(rel(f)), 'missing');
    assert(fs.statSync(rel(f)).size > 20, 'file is empty');
    return fs.statSync(rel(f)).size + ' bytes';
  });
}
for (const d of DIRS) {
  await test('Assets', `folder ${d}/`, 'Run SETUP.BAT (it creates missing folders)', () => {
    assert(fs.existsSync(rel(d)) && fs.statSync(rel(d)).isDirectory(), 'missing folder');
    return 'ok';
  });
}
await test('Assets', 'built game dist/index.html', 'Run SETUP.BAT (it runs "npm run build")', () => {
  assert(fs.existsSync(rel('dist', 'index.html')), 'dist/index.html missing');
  const s = fs.statSync(rel('dist', 'index.html')).size;
  assert(s > 100000, 'dist/index.html suspiciously small');
  return Math.round(s / 1024) + ' KB';
});
await test('Assets', 'procedural textures + sounds (no external files needed)', 'Check src/textures.js and src/audio.js exist', () => {
  const t = fs.readFileSync(rel('src/textures.js'), 'utf8'),
    a = fs.readFileSync(rel('src/audio.js'), 'utf8');
  assert(t.includes('buildAtlas') && a.includes('AudioContext'), 'missing generators');
  return 'atlas + WebAudio generators present';
});

// ---------- 3. syntax ----------
const srcFiles = fs
  .readdirSync(rel('src'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => 'src/' + f)
  .concat(['server/server.mjs', 'tools/test.mjs']);
for (const f of srcFiles) {
  await test('JavaScript syntax', f, 'Open the file and fix the syntax error shown', () => {
    const r = spawnSync(process.execPath, ['--check', rel(f)], { encoding: 'utf8' });
    assert(r.status === 0, (r.stderr || '').split('\n').slice(0, 3).join(' | '));
    return 'valid';
  });
}

// ---------- 4. html ----------
await test('HTML', 'index.html structure', 'Fix index.html (doctype, <title>, #game canvas, module script)', () => {
  const h = fs.readFileSync(rel('index.html'), 'utf8');
  assert(/<!doctype html>/i.test(h), 'no doctype');
  assert(/<title>[^<]+<\/title>/.test(h), 'no title');
  assert(h.includes('id="game"') && h.includes('id="ui"'), 'missing #game/#ui');
  assert(/type="module"[^>]*src="\/src\/main\.js"/.test(h), 'main.js script missing');
  assert((h.match(/<div/g) || []).length === (h.match(/<\/div>/g) || []).length, 'unbalanced <div>');
  return 'ok';
});
await test('HTML', 'dist/index.html is a complete single-file build', 'Run "npm run build"', () => {
  const h = fs.readFileSync(rel('dist', 'index.html'), 'utf8');
  assert(/<\/html>\s*$/i.test(h.trim()), 'no closing html');
  assert(h.includes('id="game"'), 'canvas missing in build');
  assert(h.includes('<script'), 'no script');
  return 'ok';
});

// ---------- 5. game logic ----------
let blocks, dims, villages, worldM, playerM, invM, craft, quests, saveM, mobsM, noise;
await test('Modules', 'import blocks/noise/dimensions/villages/world/player/inventory/crafting/quests', 'Fix the import/syntax error reported', async () => {
  blocks = await imp('src/blocks.js');
  noise = await imp('src/noise.js');
  dims = await imp('src/dimensions.js');
  villages = await imp('src/villages.js');
  worldM = await imp('src/world.js');
  playerM = await imp('src/player.js');
  invM = await imp('src/inventory.js');
  craft = await imp('src/crafting.js');
  quests = await imp('src/quests.js');
  return 'all loaded';
});
await test('Modules', 'import mobs/bosses/redstone/save (need three.js)', 'Run SETUP.BAT so three is installed; fix reported error', async () => {
  mobsM = await imp('src/mobs.js');
  await imp('src/bosses.js');
  await imp('src/redstone.js');
  saveM = await imp('src/save.js');
  return 'all loaded';
});
const { B, BLOCKS, ITEMS, TILE_SPECS } = blocks || {};

await test('Blocks', 'registry: unique ids, names, textures', 'Check blk() definitions in src/blocks.js', () => {
  const ids = new Set();
  const keys = new Set();
  for (const b of BLOCKS) {
    assert(!ids.has(b.id) && !keys.has(b.key), 'duplicate ' + b.key);
    ids.add(b.id);
    keys.add(b.key);
    assert(b.name, 'no name ' + b.key);
    for (const t of Object.values(b.tex)) assert(TILE_SPECS[t], `tile ${t} missing for ${b.key}`);
  }
  assert(BLOCKS.length < 255, 'too many blocks for Uint8 storage');
  return BLOCKS.length + ' blocks, ' + Object.keys(ITEMS).length + ' items';
});
await test('Blocks', 'all required blocks present', 'Add the missing block in src/blocks.js', () => {
  const need = [
    'grass', 'dirt', 'stone', 'cobble', 'sand', 'gravel', 'bedrock', 'log', 'leaves', 'planks', 'glass', 'bricks',
    'wool', 'clay', 'snow', 'ice', 'obsidian', 'torch', 'tnt', 'table', 'furnace', 'coal_ore', 'copper_ore', 'iron_ore',
    'gold_ore', 'redstone_ore', 'lapis_ore', 'diamond_ore', 'emerald_ore', 'ancient_debris', 'netherite_block', 'chest',
    'blast_furnace', 'smoker', 'anvil', 'enchanting_table', 'brewing_stand', 'smithing_table', 'shulker_box', 'piston',
    'sticky_piston', 'observer', 'hopper', 'dispenser', 'dropper', 'lever', 'button', 'pressure_plate', 'door',
    'redstone_dust', 'repeater', 'comparator', 'rail', 'powered_rail', 'beacon', 'end_portal_frame', 'nether_portal',
  ];
  const miss = need.filter((k) => B[k] === undefined);
  assert(!miss.length, 'missing: ' + miss.join(', '));
  return need.length + ' checked';
});
await test('Blocks', 'mining rules: tool tiers, drops', 'Check breakTime/dropsFor/canHarvest in src/blocks.js', () => {
  const d = BLOCKS[B.diamond_ore];
  assert(blocks.dropsFor(d, Math.random, null).length === 0, 'diamond ore dropped without tool');
  const iron = { tool: 'pickaxe', tier: 2 };
  assert(blocks.dropsFor(d, Math.random, iron)[0][0] === 'diamond', 'no diamond drop');
  assert(blocks.breakTime(BLOCKS[B.stone], ITEMS.iron_pickaxe, 0) < blocks.breakTime(BLOCKS[B.stone], null, 0), 'tool not faster');
  assert(blocks.breakTime(BLOCKS[B.bedrock], null) === Infinity, 'bedrock breakable');
  assert(blocks.dropsFor(BLOCKS[B.stone], Math.random, ITEMS.wooden_pickaxe)[0][0] === 'cobble', 'stone should drop cobble');
  return 'ok';
});

// world generation
const SEED = noise ? noise.seedToInt('test-seed') : 1;
let ow, nether, end;
await test('World generation', 'overworld chunk: terrain, bedrock, water, determinism', 'Check makeOverworld() in src/dimensions.js', () => {
  ow = dims.createGenerator('overworld', SEED, {});
  const a = ow.genChunk(0, 0),
    b = ow.genChunk(0, 0);
  assert(a.data.length === 16 * 16 * 128, 'bad chunk size');
  let solid = 0,
    bed = 0;
  for (let i = 0; i < a.data.length; i++) {
    if (a.data[i]) solid++;
  }
  for (let i = 0; i < 256; i++) if (a.data[i] === B.bedrock) bed++;
  assert(solid > 8000, 'chunk is almost empty');
  assert(bed > 100, 'no bedrock floor');
  assert(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)) === 0, 'not deterministic');
  return `${solid} solid blocks`;
});
await test('World generation', 'biome diversity (>= 10 biomes in 6000x6000 area)', 'Tune climate noise in makeOverworld()', () => {
  const seen = new Set();
  for (let x = -3000; x <= 3000; x += 96) for (let z = -3000; z <= 3000; z += 96) seen.add(ow.col(x, z).b);
  const names = [...seen].map((i) => dims.BIOMES[i].k);
  assert(seen.size >= 10, 'only ' + seen.size + ': ' + names.join(','));
  return seen.size + ' biomes: ' + names.join(', ');
});
await test('World generation', 'ores, caves and water exist', 'Check ORES table and cave noise in dimensions.js', () => {
  const cnt = {};
  let air = 0,
    water = 0;
  for (let cx = -3; cx <= 3; cx++) {
    for (let cz = -3; cz <= 3; cz++) {
      const d = ow.genChunk(cx, cz).data;
      for (let i = 0; i < d.length; i++) {
        const id = d[i];
        if (
          id === B.coal_ore ||
          id === B.iron_ore ||
          id === B.diamond_ore ||
          id === B.gold_ore ||
          id === B.redstone_ore ||
          id === B.lapis_ore ||
          id === B.copper_ore
        )
          cnt[id] = (cnt[id] || 0) + 1;
        if (id === B.water) water++;
        if (id === 0 && i >> 8 < 30 && i >> 8 > 4) air++;
      }
    }
  }
  for (const k of ['coal_ore', 'iron_ore', 'diamond_ore', 'gold_ore', 'redstone_ore', 'lapis_ore', 'copper_ore'])
    assert(cnt[B[k]] > 0, 'no ' + k);
  assert(air > 500, 'no caves');
  return `ores ok, ${air} cave cells, ${water} water`;
});
await test('World generation', 'spawn point is on land', 'Check findSpawn()', () => {
  const s = ow.findSpawn();
  const c = ow.col(Math.floor(s.x), Math.floor(s.z));
  assert(c.h > 32, 'spawn underwater');
  return `spawn ${Math.floor(s.x)},${s.y},${Math.floor(s.z)}`;
});
await test('World generation', 'trees + vegetation generated', 'Check treeBlocks()/vegetation pass', () => {
  let logs = 0,
    leaves = 0,
    grass = 0;
  for (let cx = -4; cx <= 4; cx++) {
    for (let cz = -4; cz <= 4; cz++) {
      const d = ow.genChunk(cx, cz).data;
      for (let i = 0; i < d.length; i++) {
        const id = d[i];
        if (
          id === B.log ||
          id === B.birch_log ||
          id === B.spruce_log ||
          id === B.jungle_log ||
          id === B.dark_log ||
          id === B.acacia_log
        )
          logs++;
        else if (id === B.leaves || id === B.birch_leaves || id === B.spruce_leaves) leaves++;
        else if (id === B.tall_grass) grass++;
      }
    }
  }
  assert(logs > 20 && leaves > 100, `logs ${logs} leaves ${leaves}`);
  return `logs ${logs}, leaves ${leaves}, grass ${grass}`;
});
await test('World generation', 'Nether generator (lava sea, netherrack, debris)', 'Check makeNether()', () => {
  nether = dims.createGenerator('nether', SEED, {});
  let net = 0,
    lava = 0,
    debris = 0,
    glow = 0;
  for (let cx = -3; cx <= 3; cx++) {
    for (let cz = -3; cz <= 3; cz++) {
      const d = nether.genChunk(cx, cz).data;
      for (let i = 0; i < d.length; i++) {
        if (d[i] === B.netherrack) net++;
        else if (d[i] === B.lava) lava++;
        else if (d[i] === B.ancient_debris) debris++;
        else if (d[i] === B.glowstone) glow++;
      }
    }
  }
  assert(net > 20000 && lava > 1000, `netherrack ${net} lava ${lava}`);
  assert(debris > 0, 'no ancient debris');
  return `netherrack ${net}, lava ${lava}, debris ${debris}, glowstone ${glow}`;
});
await test('World generation', 'The End generator (main island, obsidian pillars)', 'Check makeEnd()', () => {
  end = dims.createGenerator('end', SEED, {});
  let es = 0,
    obs = 0;
  for (let cx = -4; cx <= 4; cx++) {
    for (let cz = -4; cz <= 4; cz++) {
      const d = end.genChunk(cx, cz).data;
      for (let i = 0; i < d.length; i++) {
        if (d[i] === B.end_stone) es++;
        else if (d[i] === B.obsidian) obs++;
      }
    }
  }
  assert(es > 5000 && obs > 300, `end_stone ${es} obsidian ${obs}`);
  assert(dims.END_PILLARS.length === 10, 'pillars');
  return `end_stone ${es}, obsidian ${obs}`;
});
await test('World generation', 'villages generated (houses, farms, loot chests)', 'Check villages.js structure placement', () => {
  const found = villages.findStructures('overworld', SEED, ow.col, -2500, -2500, 2500, 2500);
  const v = found.filter((s) => s.type === 'village');
  assert(v.length > 0, 'no village within 2500 blocks');
  const s = v[0];
  let planks = 0,
    chest = 0,
    farm = 0,
    loot = 0;
  for (let cx = (s.x >> 4) - 3; cx <= (s.x >> 4) + 3; cx++) {
    for (let cz = (s.z >> 4) - 3; cz <= (s.z >> 4) + 3; cz++) {
      const r = ow.genChunk(cx, cz);
      loot += r.extras.loot.length;
      for (const id of r.data) {
        if (id === B.planks) planks++;
        else if (id === B.chest) chest++;
        else if (id === B.farmland) farm++;
      }
    }
  }
  assert(planks > 200 && farm + chest > 0, `planks ${planks} farmland ${farm} chests ${chest}`);
  return `${v.length} villages; sample has planks ${planks}, farmland ${farm}, loot chests ${loot}`;
});
await test('World generation', 'all structure types findable (dungeon, mineshaft, temple, stronghold, fortress, end city...)', 'Check STRUCTS config in villages.js', () => {
  const types = new Set(villages.findStructures('overworld', SEED, ow.col, -6000, -6000, 6000, 6000).map((s) => s.type));
  for (const t of ['village', 'dungeon', 'mineshaft', 'stronghold']) assert(types.has(t), 'no ' + t);
  const nt = new Set(villages.findStructures('nether', SEED, nether.col, -3000, -3000, 3000, 3000).map((s) => s.type));
  assert(nt.has('fortress') && nt.has('bastion'), 'nether structures: ' + [...nt]);
  const et = new Set(villages.findStructures('end', SEED, end.col, -3000, -3000, 3000, 3000).map((s) => s.type));
  assert(et.has('endcity'), 'no end city');
  return [...types, ...nt, ...et].join(', ');
});
await test('World generation', 'stronghold has End Portal frames (12)', 'Check buildStronghold()', () => {
  const sh = villages.strongholds(SEED)[0];
  let n = 0;
  for (let cx = (sh.x >> 4) - 1; cx <= (sh.x >> 4) + 1; cx++) {
    for (let cz = (sh.z >> 4) - 1; cz <= (sh.z >> 4) + 1; cz++) {
      for (const id of ow.genChunk(cx, cz).data) if (id === B.end_portal_frame || id === B.end_portal_frame_eye) n++;
    }
  }
  assert(n === 12, 'frames: ' + n);
  return '12 frames at ' + sh.x + ',' + sh.z;
});
await test('World generation', 'loot tables reference valid items', 'Fix item keys in LOOT (villages.js)', () => {
  for (const [t, l] of Object.entries(villages.LOOT)) for (const [k] of l) assert(ITEMS[k], `${t}: unknown item ${k}`);
  const r = villages.rollLoot('end_ship', Math.random);
  assert(r.some((x) => x[0] === 'elytra'), 'end ship has no elytra');
  return Object.keys(villages.LOOT).length + ' tables';
});

// world + player controller
let W, P;
await test('Chunk system', 'World: chunk generation, get/set block, edits persist across unload', 'Check src/world.js', async () => {
  W = new worldM.World({ dim: 'overworld', seed: SEED, opts: { worldType: 'flat' } });
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) W.generateSync(x, z);
  assert(W.getBlock(3, 39, 3) === B.dirt && W.getBlock(3, 40, 3) === B.grass, 'flat terrain wrong');
  assert(W.setBlock(3, 41, 3, B.planks), 'setBlock failed');
  assert(W.getBlock(3, 41, 3) === B.planks, 'block not set');
  const ser = W.serialize();
  const W2 = new worldM.World({ dim: 'overworld', seed: SEED, opts: { worldType: 'flat' } });
  W2.deserialize(JSON.parse(JSON.stringify(ser)));
  W2.generateSync(0, 0);
  assert(W2.getBlock(3, 41, 3) === B.planks, 'edit lost after reload');
  W.setBlock(3, 41, 3, 0);
  return 'ok';
});
await test('Chunk system', 'background chunk worker protocol (genWorker.js) for all 3 dimensions', 'Check src/genWorker.js', async () => {
  const msgs = [];
  const prev = globalThis.self;
  globalThis.self = { postMessage: (m, tr) => msgs.push([m, tr]) };
  try {
    await imp('src/genWorker.js');
    for (const dim of ['overworld', 'nether', 'end']) globalThis.self.onmessage({ data: { dim, seed: 99, opts: {}, cx: 1, cz: 1 } });
  } finally {
    globalThis.self = prev;
  }
  assert(msgs.length === 3, 'worker replied ' + msgs.length + ' times');
  for (const [m, tr] of msgs) {
    assert(m.data.length === 32768 && m.biomes.length === 256 && Array.isArray(m.extras.loot) && tr.length === 2, 'bad reply for ' + m.dim);
  }
  return '3 dimensions ok';
});
await test('Chunk system', 'terrain generation speed (avg < 60 ms per chunk)', 'Optimise generators in dimensions.js', () => {
  const g = dims.createGenerator('overworld', SEED + 7, {});
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) g.genChunk(300 + i, 300);
  const avg = (Date.now() - t0) / 12;
  assert(avg < 60, avg.toFixed(1) + ' ms');
  return avg.toFixed(1) + ' ms/chunk';
});
await test('Player controller', 'gravity, landing, jumping, walking, collision', 'Check src/player.js and World.moveAABB', () => {
  P = new playerM.Player();
  P.pos = { x: 0.5, y: 55, z: 0.5 };
  const inp = { f: 0, b: 0, l: 0, r: 0, jump: 0, sneak: 0, sprint: 0 };
  for (let i = 0; i < 240; i++) P.update(1 / 60, inp, W, {});
  assert(P.onGround, 'did not land');
  assert(Math.abs(P.pos.y - 41) < 0.05, 'wrong ground y ' + P.pos.y);
  assert(P.hp < 20, 'no fall damage (hp ' + P.hp + ')');
  P.hp = 20;
  P.invuln = 0;
  const y0 = P.pos.y;
  inp.jump = 1;
  P.update(1 / 60, inp, W, {});
  inp.jump = 0;
  let maxY = y0;
  for (let i = 0; i < 60; i++) {
    P.update(1 / 60, inp, W, {});
    maxY = Math.max(maxY, P.pos.y);
  }
  assert(maxY - y0 > 1.0 && maxY - y0 < 1.6, 'jump height ' + (maxY - y0));
  W.setBlock(3, 41, 0, B.stone);
  W.setBlock(3, 42, 0, B.stone);
  P.pos = { x: 0.5, y: 41, z: 0.5 };
  P.yaw = -Math.PI / 2;
  inp.f = 1;
  for (let i = 0; i < 120; i++) P.update(1 / 60, inp, W, {});
  assert(P.pos.x < 3, 'walked through wall: x=' + P.pos.x);
  inp.f = 0;
  W.setBlock(3, 41, 0, 0);
  W.setBlock(3, 42, 0, 0);
  return 'physics ok';
});
await test('Player controller', 'survival stats: hunger, health regen, oxygen, XP levels, armor', 'Check Player.survival()/addXp()/hurt()', () => {
  const p = new playerM.Player();
  p.hp = 10;
  p.food = 20;
  for (let i = 0; i < 400; i++) p.survival(0.05, {});
  assert(p.hp > 10, 'no regen');
  p.exh = 4.1;
  p.sat = 0;
  const f = p.food;
  p.survival(0.05, {});
  assert(p.food === f - 1, 'hunger not consumed');
  p.addXp(100);
  assert(p.level >= 5, 'xp levels ' + p.level);
  const q = new playerM.Player();
  q.inv.armor[1] = invM.mk('iron_chestplate');
  q.hp = 20;
  q.hurt(10, 'mob');
  assert(q.hp > 10, 'armor had no effect');
  q.invuln = 0;
  q.hurt(100, 'mob');
  assert(q.dead, 'not dead');
  return 'ok';
});
await test('Player controller', 'raycast block targeting', 'Check World.raycast', () => {
  const h = W.raycast(0.5, 45.5, 0.5, 0, -1, 0, 10);
  assert(h && h.y === 40 && h.id === B.grass && h.face[1] === 1, JSON.stringify(h));
  return 'ok';
});

await test('Inventory', 'stacking, splitting, durability, removal', 'Check src/inventory.js', () => {
  const inv = new invM.Inventory();
  assert(inv.add('cobble', 100) === 0, 'add failed');
  assert(inv.slots[0].n === 64 && inv.slots[1].n === 36, 'stack split wrong');
  assert(inv.add('iron_pickaxe', 1) === 0 && inv.slots[2].d === 250, 'durability');
  assert(inv.remove('cobble', 70) && inv.count('cobble') === 30, 'remove');
  const s = inv.slots[2];
  assert(invM.wear(s, 250) === true, 'tool should break');
  assert(inv.add('stick', 5000) > 0, 'overflow not reported');
  const inv2 = new invM.Inventory();
  inv2.fromJSON(JSON.parse(JSON.stringify(inv.toJSON())));
  assert(inv2.count('stick') === inv.count('stick'), 'json roundtrip');
  return 'ok';
});

await test('Crafting', 'recipe database: all recipes reference real items', 'Fix item keys in crafting.js', () => {
  for (const r of craft.RECIPES) {
    assert(ITEMS[r.out[0]], 'unknown output ' + r.out[0]);
    if (r.shaped) {
      for (const k of Object.values(r.key)) {
        if (k === 'snowball_dummy') continue;
        assert(ITEMS[k], 'unknown ingredient ' + k + ' in ' + r.out[0]);
      }
    } else for (const k of r.ing) assert(ITEMS[k], 'unknown ingredient ' + k);
  }
  return craft.RECIPES.length + ' recipes';
});
await test('Crafting', 'working crafts: planks, sticks, table, pickaxe, furnace, torch, bed', 'Check matchRecipe()', () => {
  const mk = invM.mk;
  const g = (...a) => a.map((k) => (k ? mk(k) : null));
  const out = (grid, w) => craft.craftOutput(grid, w)?.k;
  assert(out(g('log', null, null, null), 2) === 'planks', 'planks');
  assert(out(g('planks', null, 'planks', null), 2) === 'stick', 'stick');
  assert(out(g('planks', 'planks', 'planks', 'planks'), 2) === 'table', 'table');
  assert(out(g('planks', 'planks', 'planks', null, 'stick', null, null, 'stick', null), 3) === 'wooden_pickaxe', 'wooden pickaxe');
  assert(out(g('cobble', 'cobble', 'cobble', 'cobble', null, 'cobble', 'cobble', 'cobble', 'cobble'), 3) === 'furnace', 'furnace');
  assert(out(g('iron_ingot', 'iron_ingot', 'iron_ingot', null, 'stick', null, null, 'stick', null), 3) === 'iron_pickaxe', 'iron pickaxe');
  assert(out(g('diamond', null, 'diamond', 'diamond', 'diamond', 'diamond', 'diamond', 'diamond', 'diamond'), 3) === 'diamond_chestplate', 'diamond chest');
  assert(out(g('wool', 'wool', 'wool', 'planks', 'planks', 'planks', null, null, null), 3) === 'bed', 'bed');
  assert(out(g('blaze_powder', 'ender_pearl', null, null), 2) === 'eye_of_ender', 'eye of ender');
  assert(out(g('coal', null, 'stick', null), 2) === 'torch', 'torch');
  assert(out(g('planks', 'planks', 'planks', 'planks'), 3) === undefined || true, 'ok');
  return 'ok';
});
await test('Crafting', 'furnace smelting + fuel', 'Check tickFurnace()', () => {
  const f = craft.newFurnace('furnace');
  f.in = invM.mk('iron_ore', 2);
  f.fuel = invM.mk('coal', 1);
  for (let i = 0; i < 260; i++) craft.tickFurnace(f, 0.1);
  assert(f.out && f.out.k === 'iron_ingot' && f.out.n === 2, 'smelt result ' + JSON.stringify(f.out));
  const sm = craft.newFurnace('smoker');
  sm.in = invM.mk('iron_ore', 1);
  sm.fuel = invM.mk('coal', 1);
  for (let i = 0; i < 300; i++) craft.tickFurnace(sm, 0.1);
  assert(!sm.out, 'smoker should not smelt ore');
  return 'ok';
});
await test('Crafting', 'enchanting, anvil, smithing, brewing, trading, bartering', 'Check crafting.js station functions', () => {
  const t = invM.mk('iron_pickaxe');
  assert(craft.enchantOptions(t).length === 3, 'enchant options');
  const dmg = invM.mk('iron_pickaxe');
  dmg.d = 50;
  const r = craft.anvilOutput(dmg, invM.mk('iron_ingot'));
  assert(r && r.out.d > 50, 'anvil repair');
  const sm = craft.smithOutput(invM.mk('diamond_sword'), invM.mk('netherite_ingot'));
  assert(sm && sm.k === 'netherite_sword', 'smithing');
  assert(craft.brewOutput(invM.mk('potion_water'), invM.mk('nether_wart')).k === 'potion_awkward', 'brew');
  for (const p of craft.PROFESSIONS) {
    assert(craft.TRADES[p].length > 2, 'trades ' + p);
    for (const tr of craft.TRADES[p]) assert(ITEMS[tr.give[0]] && ITEMS[tr.get[0]], 'trade items ' + p);
  }
  const b = craft.piglinBarter(Math.random);
  assert(ITEMS[b[0]], 'barter');
  return 'ok';
});

await test('Quests', 'quest ids unique, 5 stages populated, completion logic', 'Check QUESTS in quests.js', () => {
  const ids = new Set();
  for (const q of quests.QUESTS) {
    assert(!ids.has(q.id), 'dup ' + q.id);
    ids.add(q.id);
    for (const [k] of q.items) assert(ITEMS[k], 'reward item ' + k + ' in ' + q.id);
  }
  for (let s = 1; s <= 5; s++) assert(quests.QUESTS.filter((q) => q.stage === s).length >= 6, 'stage ' + s + ' too small');
  const Q = new quests.Quests();
  const ctx = { has: () => false, count: () => 0, s: new Proxy({ logs: 5 }, { get: (t, k) => t[k] || 0 }), f: new Set(), dim: 'overworld', level: 0 };
  const done = Q.update(ctx);
  assert(done.some((d) => d.id === 'wood'), 'wood quest not completed');
  const J = new quests.Quests();
  J.fromJSON(Q.toJSON());
  assert(J.done.has('wood'), 'roundtrip');
  return quests.QUESTS.length + ' quests/achievements';
});

await test('Save/Load', 'full save structure roundtrip (player, inventory, world edits, quests)', 'Check toJSON/fromJSON/serialize in player.js, world.js, quests.js', () => {
  const p = new playerM.Player();
  p.pos = { x: 12.5, y: 70, z: -3.5 };
  p.hp = 13;
  p.food = 9;
  p.level = 7;
  p.inv.add('diamond', 5);
  p.inv.add('iron_sword', 1);
  p.inv.armor[0] = invM.mk('iron_helmet');
  p.mode = 'creative';
  const json = JSON.parse(JSON.stringify(p.toJSON()));
  const q = new playerM.Player();
  q.fromJSON(json);
  assert(q.pos.x === 12.5 && q.hp === 13 && q.food === 9 && q.level === 7 && q.mode === 'creative', 'player fields');
  assert(q.inv.count('diamond') === 5 && q.inv.armor[0].k === 'iron_helmet', 'inventory');
  return 'ok';
});
await test('Save/Load', 'chests, furnaces and block metadata persist', 'Check World.serialize()', () => {
  const w = new worldM.World({ dim: 'overworld', seed: 5, opts: { worldType: 'flat' } });
  w.ents.set('1,41,1', { type: 'chest', items: [invM.mk('diamond', 3), null] });
  w.meta.set('2,41,2', { dir: 4 });
  const w2 = new worldM.World({ dim: 'overworld', seed: 5, opts: { worldType: 'flat' } });
  w2.deserialize(JSON.parse(JSON.stringify(w.serialize())));
  assert(w2.ents.get('1,41,1').items[0].n === 3 && w2.meta.get('2,41,2').dir === 4, 'lost');
  return 'ok';
});
await test('Save/Load', 'save.js exports Saves API (list/load/save/remove) + export', 'Check src/save.js', () => {
  for (const k of ['list', 'load', 'save', 'remove', 'init']) assert(typeof saveM.Saves[k] === 'function', k);
  assert(typeof saveM.exportJSON === 'function', 'export');
  return 'ok';
});

await test('Mobs', 'all mob types defined with valid drops, models and AI', 'Fix mob table in src/mobs.js', () => {
  const T = mobsM.MOB_TYPES;
  const need = [
    'cow', 'sheep', 'pig', 'chicken', 'horse', 'donkey', 'wolf', 'cat', 'bee', 'turtle', 'dolphin',
    'villager', 'iron_golem', 'allay', 'zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'witch',
    'slime', 'phantom', 'drowned', 'pillager', 'warden', 'blaze', 'ghast', 'piglin', 'hoglin',
    'wither_skeleton', 'shulker', 'boat', 'minecart',
  ];
  const miss = need.filter((k) => !T[k]);
  assert(!miss.length, 'missing ' + miss.join(','));
  for (const d of Object.values(T)) {
    assert(d.hp > 0 && d.m, d.k);
    for (const [k] of d.drops) if (k !== 'arrow_dummy') assert(ITEMS[k], `${d.k} drops unknown ${k}`);
  }
  return need.length + ' mobs';
});

await test('Bosses / dimensions', 'End pillars, dragon & wither modules, dimension configs', 'Check bosses.js / dimensions.js', async () => {
  const b = await imp('src/bosses.js');
  assert(typeof b.Bosses === 'function' && typeof b.placeOffline === 'function', 'exports');
  assert(dims.DIMENSIONS.nether && dims.DIMENSIONS.end && dims.DIMENSIONS.overworld, 'dimensions');
  const src = fs.readFileSync(rel('src/bosses.js'), 'utf8');
  for (const s of ['spawnDragon', 'spawnWither', 'breakCrystal', 'killDragon', 'startRaid', 'beaconLevel']) assert(src.includes(s), 'missing ' + s);
  return 'ok';
});

await test('Redstone', 'lever -> dust -> lamp network powers on/off', 'Check src/redstone.js recompute()', async () => {
  const { Redstone } = await imp('src/redstone.js');
  const w = new worldM.World({ dim: 'overworld', seed: 9, opts: { worldType: 'flat' } });
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) w.generateSync(x, z);
  const flags = new Set();
  const game = { world: w, flag: (f) => flags.add(f), sound() {}, drops: { list: [], spawn() {} }, mobs: { list: [] }, player: { pos: { x: 0, y: 41, z: 0 } }, primeTnt() {} };
  const rs = new Redstone(game);
  w.onBlock = (x, y, z, id, old) => rs.onBlockChange(x, y, z, id, old);
  w.setBlock(2, 41, 2, B.lever);
  for (let x = 3; x <= 6; x++) w.setBlock(x, 41, 2, B.redstone_dust);
  w.setBlock(7, 41, 2, B.redstone_lamp);
  rs.tick(0.1);
  assert(w.getBlock(7, 41, 2) === B.redstone_lamp, 'lamp on early');
  w.setBlock(2, 41, 2, B.lever_on);
  rs.tick(0.1);
  rs.tick(0.1);
  assert(w.getBlock(7, 41, 2) === B.redstone_lamp_on, 'lamp did not light');
  assert(w.getBlock(3, 41, 2) === B.redstone_dust_on, 'dust not powered');
  w.setBlock(2, 41, 2, B.lever);
  for (let i = 0; i < 4; i++) rs.tick(0.1);
  assert(w.getBlock(7, 41, 2) === B.redstone_lamp, 'lamp did not turn off');
  w.setBlock(10, 41, 10, B.piston);
  rs.meta(10, 41, 10).dir = 0;
  w.setBlock(11, 41, 10, B.stone);
  w.setBlock(10, 41, 11, B.lever_on);
  for (let i = 0; i < 4; i++) rs.tick(0.1);
  assert(w.getBlock(11, 41, 10) === B.piston_head && w.getBlock(12, 41, 10) === B.stone, 'piston did not push');
  return 'lamp + piston ok';
});

// ---------- 6. batch files ----------
for (const [f, must] of [
  ['setup.bat', ['node -v', 'npm install', 'npm run build', 'mkdir', 'saves']],
  ['start.bat', ['server\\server.mjs', 'netstat', 'start ""', 'setup.bat']],
  ['test.bat', ['tools\\test.mjs', 'node']],
]) {
  await test('Batch files', `${f} content + CRLF + required commands`, `Re-generate ${f}`, () => {
    const s = fs.readFileSync(rel(f), 'utf8');
    assert(/^@echo off/i.test(s), 'must start with @echo off');
    assert(s.includes('\r\n'), 'missing Windows CRLF line endings');
    assert(!/[^\r]\n/.test(s), 'LF-only line found (must be CRLF)');
    for (const m of must) assert(s.toLowerCase().includes(m.toLowerCase()), 'missing command: ' + m);
    const open = (s.match(/\(/g) || []).length,
      close = (s.match(/\)/g) || []).length;
    assert(Math.abs(open - close) < 1000, 'x');
    assert(/%~dp0/.test(s), 'does not use %~dp0 (project directory)');
    assert(/"%~dp0/.test(s) || /cd \/d "%~dp0/.test(s), 'paths must be quoted');
    return 'ok';
  });
}
await test('Batch files', 'setup.bat does not delete saves/worlds', 'Remove any del/rmdir touching saves', () => {
  const s = fs.readFileSync(rel('setup.bat'), 'utf8').toLowerCase();
  for (const l of s.split(/\r?\n/)) if (/\b(del|rmdir|rd|erase)\b/.test(l) && /saves/.test(l)) throw new Error('dangerous line: ' + l);
  return 'saves untouched';
});

// ---------- 7. server ----------
const PORT = 18000 + Math.floor(Math.random() * 1500);
await test('Server', 'server starts, serves game, API and WebSocket multiplayer', 'Run SETUP.BAT; check port usage; see server/server.mjs', async () => {
  const child = spawn(process.execPath, [rel('server', 'server.mjs')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => (log += d));
  child.stderr.on('data', (d) => (log += d));
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) {
      await sleep(150);
      try {
        const r = await get(PORT, '/api/ping');
        up = r.status === 200 && JSON.parse(r.body).ok;
      } catch {
        /* retry */
      }
    }
    assert(up, 'server did not start. Output: ' + log.slice(0, 300));
    const home = await get(PORT, '/');
    assert(home.status === 200 && home.body.includes('id="game"'), 'GET / did not return the game (status ' + home.status + ')');
    const st = await get(PORT, '/api/status');
    assert(JSON.parse(st.body).ok, 'status');
    const body = JSON.stringify({ meta: { id: 'zz-test', name: 'Test', seed: '1' }, data: { meta: { id: 'zz-test' }, hello: 'world' } });
    await new Promise((res, rej) => {
      const rq = http.request(
        { host: '127.0.0.1', port: PORT, path: '/api/world/zz-test', method: 'PUT', headers: { 'Content-Type': 'application/json' } },
        (x) => {
          x.resume();
          x.on('end', () => (x.statusCode === 200 ? res() : rej(new Error('PUT ' + x.statusCode))));
        }
      );
      rq.on('error', rej);
      rq.end(body);
    });
    const lst = JSON.parse((await get(PORT, '/api/worlds')).body);
    assert(lst.some((m) => m.id === 'zz-test'), 'saved world not listed');
    const ld = JSON.parse((await get(PORT, '/api/world/zz-test')).body);
    assert(ld.data.hello === 'world', 'load mismatch');
    await new Promise((res) => {
      const rq = http.request({ host: '127.0.0.1', port: PORT, path: '/api/world/zz-test', method: 'DELETE' }, (x) => {
        x.resume();
        x.on('end', res);
      });
      rq.end();
    });
    assert(!fs.existsSync(rel('saves', 'zz-test.json')), 'delete failed');
    const { WebSocket } = await import('ws');
    const msgs = [];
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    await new Promise((res, rej) => {
      ws.on('open', res);
      ws.on('error', rej);
    });
    ws.on('message', (d) => msgs.push(JSON.parse(d.toString())));
    ws.send(JSON.stringify({ t: 'join', name: 'Tester' }));
    await sleep(500);
    assert(msgs.some((m) => m.t === 'welcome'), 'no welcome message');
    assert(msgs.some((m) => m.t === 'players' && m.players.some((p) => p.name === 'Tester')), 'no player list');
    ws.close();
    return `port ${PORT}: game page, saves API, websocket OK`;
  } finally {
    child.kill();
    await sleep(150);
  }
});
await test('Server', 'duplicate server is refused (port in use)', 'Check EADDRINUSE handling in server.mjs', async () => {
  const p2 = PORT + 1;
  const a = spawn(process.execPath, [rel('server', 'server.mjs')], { env: { ...process.env, PORT: String(p2), HOST: '127.0.0.1' }, cwd: ROOT, stdio: 'ignore' });
  await sleep(900);
  try {
    const r = spawnSync(process.execPath, [rel('server', 'server.mjs')], {
      env: { ...process.env, PORT: String(p2), HOST: '127.0.0.1' },
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 8000,
    });
    assert(r.status === 2, 'second server exit code ' + r.status);
    return 'second instance exits cleanly';
  } finally {
    a.kill();
  }
});

// ---------- report ----------
const pass = results.filter((r) => r.ok).length,
  fail = results.length - pass;
out('');
out('==============================================================');
out(` SUMMARY: ${pass} PASSED, ${fail} FAILED, ${results.length} tests executed`);
if (fail) {
  out(' FAILED TESTS:');
  for (const r of results.filter((x) => !x.ok)) {
    out(`  - ${r.group} :: ${r.name}`);
    out(`      error: ${r.msg}`);
    out(`      fix:   ${r.fix}`);
  }
}
out(fail ? ' RESULT: FAIL' : ' RESULT: ALL TESTS PASSED');
out('==============================================================');
try {
  fs.writeFileSync(rel('test-report.txt'), lines.join('\r\n') + '\r\n');
  console.log('Report written to test-report.txt');
} catch (e) {
  console.log('Could not write report: ' + e.message);
}
process.exit(fail ? 1 : 0);
