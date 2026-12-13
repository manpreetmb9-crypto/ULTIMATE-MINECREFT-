// Procedural generators for Overworld, Nether and End (pure; runs in workers and Node)
import { B } from './blocks.js';
import { Noise, mulberry32, hash3 } from './noise.js';
import { placeStructures } from './villages.js';

export const CH = 16, HEIGHT = 128, SEA = 32;

const bm = (k, n, t, h, top, fill, tree, trees, g, f, extra = {}) => ({ k, n, t, h, top, fill, tree, trees, grass: g, fol: f, veg: 0.15, flower: 0.02, ...extra });

export const BIOMES = [
  bm('plains', 'Plains', 0.8, 3, 'grass', 'dirt', 'oak', 0.6, [0.55, 0.78, 0.33], [0.45, 0.7, 0.28], { veg: 0.3, flower: 0.05 }),
  bm('forest', 'Forest', 0.7, 5, 'grass', 'dirt', 'oak', 7, [0.5, 0.74, 0.3], [0.4, 0.66, 0.25]),
  bm('dark_forest', 'Dark Forest', 0.7, 4, 'grass', 'dirt', 'dark', 9, [0.3, 0.45, 0.2], [0.25, 0.4, 0.18]),
  bm('birch_forest', 'Birch Forest', 0.6, 4, 'grass', 'dirt', 'birch', 7, [0.55, 0.78, 0.4], [0.5, 0.75, 0.35]),
  bm('jungle', 'Jungle', 0.95, 6, 'grass', 'dirt', 'jungle', 12, [0.35, 0.8, 0.2], [0.3, 0.75, 0.15], { veg: 0.4 }),
  bm('desert', 'Desert', 2, 3, 'sand', 'sandstone', 'cactus', 0, [0.75, 0.72, 0.35], [0.7, 0.7, 0.3], { veg: 0 }),
  bm('savanna', 'Savanna', 1.2, 3, 'grass', 'dirt', 'acacia', 1.2, [0.72, 0.72, 0.35], [0.65, 0.7, 0.3], { veg: 0.3 }),
  bm('taiga', 'Taiga', 0.25, 5, 'grass', 'dirt', 'spruce', 6, [0.45, 0.66, 0.42], [0.35, 0.55, 0.35]),
  bm('snowy_plains', 'Snowy Plains', 0, 3, 'snow', 'dirt', 'spruce', 0.3, [0.7, 0.85, 0.75], [0.6, 0.8, 0.7], { veg: 0, cold: true }),
  bm('mountains', 'Mountains', 0.2, 0, 'grass', 'stone', 'spruce', 1, [0.5, 0.7, 0.4], [0.4, 0.6, 0.35]),
  bm('swamp', 'Swamp', 0.8, 0, 'grass', 'dirt', 'oak', 2, [0.4, 0.5, 0.25], [0.35, 0.45, 0.22]),
  bm('mushroom_fields', 'Mushroom Fields', 0.9, 0, 'mycelium', 'dirt', 'mushroom', 1, [0.5, 0.7, 0.4], [0.4, 0.6, 0.3], { veg: 0 }),
  bm('ocean', 'Ocean', 0.5, 0, 'sand', 'sand', null, 0, [0.5, 0.74, 0.3], [0.4, 0.66, 0.25], { veg: 0 }),
  bm('deep_ocean', 'Deep Ocean', 0.5, 0, 'gravel', 'gravel', null, 0, [0.5, 0.74, 0.3], [0.4, 0.66, 0.25], { veg: 0 }),
  bm('beach', 'Beach', 0.8, 0, 'sand', 'sand', null, 0, [0.6, 0.78, 0.35], [0.5, 0.7, 0.3], { veg: 0 }),
  bm('river', 'River', 0.5, 0, 'sand', 'clay', null, 0, [0.5, 0.74, 0.3], [0.4, 0.66, 0.25], { veg: 0 }),
  bm('badlands', 'Badlands', 2, 4, 'red_sand', 'terracotta', 'dead', 0, [0.75, 0.6, 0.3], [0.7, 0.6, 0.3], { veg: 0 }),
  bm('nether_wastes', 'Nether Wastes', 2, 0, 'netherrack', 'netherrack', null, 0, [0.5, 0.2, 0.2], [0.5, 0.2, 0.2], { nether: true }),
  bm('crimson_forest', 'Crimson Forest', 2, 0, 'crimson_nylium', 'netherrack', 'crimson', 3, [0.7, 0.2, 0.3], [0.7, 0.2, 0.3], { nether: true }),
  bm('warped_forest', 'Warped Forest', 2, 0, 'warped_nylium', 'netherrack', 'warped', 3, [0.2, 0.7, 0.6], [0.2, 0.7, 0.6], { nether: true }),
  bm('soul_sand_valley', 'Soul Sand Valley', 2, 0, 'soul_sand', 'soul_sand', null, 0, [0.4, 0.35, 0.3], [0.4, 0.35, 0.3], { nether: true }),
  bm('basalt_deltas', 'Basalt Deltas', 2, 0, 'basalt', 'blackstone', null, 0, [0.35, 0.35, 0.4], [0.35, 0.35, 0.4], { nether: true }),
  bm('the_end', 'The End', 0.5, 0, 'end_stone', 'end_stone', null, 0, [0.7, 0.6, 0.8], [0.7, 0.6, 0.8], { end: true }),
];

export const BIDX = Object.fromEntries(BIOMES.map((b, i) => [b.k, i]));
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// ---------- trees (blocks relative to trunk base) ----------
export function treeBlocks(type, rnd) {
  const out = [];
  const L = (x, y, z, id) => out.push([x, y, z, id]);
  const blob = (cy, r, id, flat = false) => {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        for (let z = -r; z <= r; z++) {
          const d = x * x + z * z + (flat ? 0 : y * y);
          if (d <= r * r + 1 && (d < r * r || rnd() < 0.6)) L(x, cy + y, z, id);
        }
      }
    }
  };
  const oak = (log, leaf, h) => {
    for (let y = 0; y < h; y++) L(0, y, 0, log);
    for (let dy = -2; dy <= 1; dy++) {
      const r = dy <= -1 ? 2 : 1;
      for (let x = -r; x <= r; x++) {
        for (let z = -r; z <= r; z++) {
          if (!(Math.abs(x) === r && Math.abs(z) === r && (rnd() < 0.5 || dy === 1))) L(x, h + dy, z, leaf);
        }
      }
    }
  };
  switch (type) {
    case 'oak': oak(B.log, B.leaves, 4 + Math.floor(rnd() * 3)); break;
    case 'birch': oak(B.birch_log, B.birch_leaves, 5 + Math.floor(rnd() * 3)); break;
    case 'spruce': {
      const h = 6 + Math.floor(rnd() * 4);
      for (let y = 0; y < h; y++) L(0, y, 0, B.spruce_log);
      let r = 0;
      for (let y = h + 1; y >= 2; y--) {
        for (let x = -r; x <= r; x++) {
          for (let z = -r; z <= r; z++) {
            if (Math.abs(x) + Math.abs(z) <= r + (r > 1 ? 1 : 0) && !(x === 0 && z === 0 && y < h)) L(x, y, z, B.spruce_leaves);
          }
        }
        r = r >= 3 ? 1 : r + 1;
        if ((h + 1 - y) % 2 === 0 && r > 2) r = 1;
      }
      break;
    }
    case 'jungle': {
      const h = 9 + Math.floor(rnd() * 6);
      for (let y = 0; y < h; y++) L(0, y, 0, B.jungle_log);
      blob(h, 3, B.leaves, true);
      blob(h - 3, 2, B.leaves, true);
      break;
    }
    case 'acacia': {
      const h = 4 + Math.floor(rnd() * 2);
      for (let y = 0; y < h; y++) L(0, y, 0, B.acacia_log);
      const dx = rnd() < 0.5 ? 1 : -1;
      L(dx, h, 0, B.acacia_log);
      L(dx, h + 1, 0, B.acacia_log);
      blob(h + 2, 2, B.leaves, true);
      for (let i = 0; i < 6; i++) L(dx + (i % 3) - 1, h + 2, Math.floor(i / 3) * 2 - 1, B.leaves);
      break;
    }
    case 'dark': {
      const h = 6 + Math.floor(rnd() * 2);
      for (let y = 0; y < h; y++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) L(a, y, b, B.dark_log);
      blob(h, 4, B.leaves, true);
      for (let x = -3; x <= 4; x++) for (let z = -3; z <= 4; z++) if (rnd() < 0.7 && (x * x + z * z) < 20) L(x, h + 1, z, B.leaves);
      break;
    }
    case 'mushroom': {
      const h = 4 + Math.floor(rnd() * 3);
      for (let y = 0; y < h; y++) L(0, y, 0, B.mushroom_stem);
      for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (x * x + z * z <= 10) L(x, h, z, B.mushroom_block);
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (x * x + z * z <= 5) L(x, h + 1, z, B.mushroom_block);
      break;
    }
    case 'crimson': case 'warped': {
      const stem = type === 'crimson' ? B.crimson_stem : B.warped_stem;
      const wart = type === 'crimson' ? B.crimson_wart_block : B.warped_wart_block;
      const h = 5 + Math.floor(rnd() * 5);
      for (let y = 0; y < h; y++) L(0, y, 0, stem);
      for (let x = -3; x <= 3; x++) {
        for (let z = -3; z <= 3; z++) {
          for (let y = h - 2; y <= h + 1; y++) {
            if (x * x + z * z + (y - h) * (y - h) * 2 <= 9 && !(x === 0 && z === 0 && y < h)) L(x, y, z, rnd() < 0.08 ? B.shroomlight : wart);
          }
        }
      }
      break;
    }
    default: break;
  }
  return out;
}

export const ORES = [
  ['coal_ore', 14, 7, 5, 100], ['copper_ore', 8, 6, 8, 64], ['iron_ore', 10, 5, 4, 64], ['gold_ore', 3, 4, 4, 30], ['redstone_ore', 5, 5, 2, 16],
  ['lapis_ore', 2, 4, 4, 30], ['diamond_ore', 3, 3, 2, 16], ['gravel', 4, 14, 5, 60], ['dirt', 5, 14, 5, 80],
];

function makeWriter(data, ox, oz) {
  const set = (x, y, z, id) => {
    const lx = x - ox, lz = z - oz;
    if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= HEIGHT) return;
    data[lx + lz * 16 + y * 256] = id;
  };
  const get = (x, y, z) => {
    const lx = x - ox, lz = z - oz;
    if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= HEIGHT) return -1;
    return data[lx + lz * 16 + y * 256];
  };
  const soft = (x, y, z, id) => {
    const g = get(x, y, z);
    if (g === 0 || g === B.leaves || g === B.tall_grass || g === B.water || g < 0 || g === B.flower_red || g === B.flower_yellow || g === B.birch_leaves || g === B.spruce_leaves || (g === B.snow && false)) {
      if (g >= 0) set(x, y, z, id);
    }
  };
  return { set, get, soft, ox, oz };
}

// ===================== OVERWORLD =====================
function makeOverworld(seed, opts) {
  const N = (k) => new Noise(seed + k * 7919);
  const nC = N(1), nT = N(2), nH = N(3), nHill = N(4), nM = N(5), nR = N(6), nC1 = N(7), nC2 = N(8), nC3 = N(9), nE = N(10), nMu = N(11), nVeg = N(12);
  const flat = opts.worldType === 'flat', amp = opts.worldType === 'amplified', forced = opts.biome && opts.biome !== 'auto' ? BIDX[opts.biome] : null;
  const cache = new Map();

  function col(x, z) {
    if (flat) return { h: 40, b: forced ?? BIDX.plains, mm: 0 };
    const key = x + ',' + z;
    const cv = cache.get(key);
    if (cv) return cv;
    let c = nC.fbm2(x / 700, z / 700, 3) * 1.6 + Math.max(0, 1 - Math.hypot(x, z) / 350) * 0.55;
    const t = nT.fbm2(x / 500 + 100, z / 500, 3) * 1.8, hu = nH.fbm2(x / 420 - 50, z / 420, 3) * 1.8;
    const hills = nHill.fbm2(x / 70, z / 70, 4), mt = nM.fbm2(x / 260, z / 260, 3) * 1.8;
    const rv = Math.abs(nR.fbm2(x / 300 + 20, z / 300, 3)) * 1.5;
    if (forced !== null) {
      const fk = BIOMES[forced].k;
      if (fk === 'ocean') c = -0.4;
      else if (fk === 'deep_ocean') c = -0.9;
      else c = Math.max(c, 0.05);
    }
    const land = Math.max(0, Math.min(1, (c + 0.12) * 6));
    let h = SEA - 3 + (c + 0.12) * (c < -0.12 ? 85 : 40);
    h += hills * (amp ? 22 : 9) * land;
    let mm = sm((mt - 0.22) / 0.35) * land;
    if (forced !== null && BIOMES[forced].k === 'mountains') mm = 1;
    if (mm > 0) h += mm * (28 + nM.ridged2(x / 90, z / 90) * (amp ? 80 : 48));
    let river = false;
    if (forced === null && land > 0.6 && rv < 0.04 && mm < 0.3) {
      river = true;
      h = Math.min(h, SEA - 2 + rv * 70);
    }
    let b;
    const mu = nMu.fbm2(x / 150, z / 150, 2);
    if (river) b = BIDX.river;
    else if (forced !== null) b = forced;
    else if (c < -0.25 && mu > 0.34) { b = BIDX.mushroom_fields; h = Math.max(h, SEA + (mu - 0.34) * 70 - 1); }
    else if (h < SEA - 14) b = BIDX.deep_ocean;
    else if (c < -0.12 && h < SEA - 1) b = BIDX.ocean;
    else if (mm > 0.4) b = BIDX.mountains;
    else {
      if (t > 0.5) b = hu < -0.15 ? (t > 0.75 ? BIDX.badlands : BIDX.desert) : hu < 0.3 ? BIDX.savanna : BIDX.jungle;
      else if (t > 0.12) b = hu > 0.5 ? BIDX.swamp : hu < -0.2 ? BIDX.plains : hu < 0.2 ? BIDX.forest : BIDX.dark_forest;
      else if (t > -0.2) b = hu > 0.2 ? BIDX.birch_forest : hu < -0.1 ? BIDX.plains : BIDX.forest;
      else b = hu > 0.05 ? BIDX.taiga : BIDX.snowy_plains;
      if (b === BIDX.swamp) h = SEA + (hills < 0 ? -1 : 0);
      else if (h <= SEA + 1 && b !== BIDX.desert && b !== BIDX.badlands) b = BIDX.beach;
      else if (h <= SEA + 1) b = BIDX.beach;
    }
    h = Math.max(4, Math.min(HEIGHT - 8, Math.floor(h)));
    const r = { h, b, mm };
    if (cache.size > 40000) cache.clear();
    cache.set(key, r);
    return r;
  }

  function genChunk(cx, cz) {
    const data = new Uint8Array(CH * CH * HEIGHT), biomes = new Uint8Array(256), extras = { loot: [], spawners: [] };
    const ox = cx * 16, oz = cz * 16, W = makeWriter(data, ox, oz), rnd = mulberry32(hash3(seed, cx, cz, 5));
    const heights = new Int16Array(256);
    for (let lz = 0; lz < 16; lz++) {
      for (let lx = 0; lx < 16; lx++) {
        const wx = ox + lx, wz = oz + lz, c = col(wx, wz), bio = BIOMES[c.b], h = c.h;
        heights[lx + lz * 16] = h;
        biomes[lx + lz * 16] = c.b;
        let top = B[bio.top], fill = B[bio.fill];
        if (c.b === BIDX.mountains) {
          if (h > SEA + 58) { top = B.snow; fill = B.stone; }
          else if (h > SEA + 40) { top = B.stone; fill = B.stone; }
        }
        if (h < SEA && (top === B.grass || top === B.snow || top === B.mycelium)) top = B.dirt;
        if (h < SEA && c.b === BIDX.swamp) top = B.dirt;
        const gv = nVeg.n2(wx / 8, wz / 8);
        if (c.b === BIDX.ocean && gv > 0.2) top = B.gravel;
        if (c.b === BIDX.ocean && gv < -0.35) top = B.clay;
        if (flat) {
          for (let y = 0; y <= 40; y++) data[lx + lz * 16 + y * 256] = y === 0 ? B.bedrock : y < 38 ? B.stone : y < 40 ? B.dirt : B.grass;
          continue;
        }
        const ent = nE.n2(wx / 40, wz / 40) > 0.45 && h > SEA + 2;
        for (let y = 0; y <= h; y++) {
          let id = B.stone;
          const dep = h - y;
          if (dep === 0) id = top;
          else if (dep <= 3) id = fill;
          else if (c.b === BIDX.badlands && y > SEA - 6) id = [B.terracotta, B.red_sand, B.terracotta, B.bricks][(y >> 1) % 4] === B.bricks ? B.terracotta : B.terracotta;
          if (y <= 3 && (y === 0 || rnd() < (4 - y) / 4)) id = B.bedrock;
          else if (y > 3 && y < h - 2 + (ent ? 6 : 0) && (y <= h || ent)) {
            if (!(y >= SEA - 1 && h <= SEA + 1)) {
              const a = nC1.n3(wx / 28, y / 18, wz / 28), bb = nC2.n3(wx / 28 + 100, y / 18, wz / 28 + 100);
              if (a * a + bb * bb < 0.011 || (y < 52 && nC3.n3(wx / 40, y / 24, wz / 40) > 0.6)) id = y <= 10 ? B.lava : 0;
            }
          }
          data[lx + lz * 16 + y * 256] = id;
        }
        if (h < SEA) for (let y = h + 1; y <= SEA; y++) data[lx + lz * 16 + y * 256] = (y === SEA && bio.cold) ? B.ice : B.water;
      }
    }
    // ores
    for (const [k, cnt, size, y0, y1] of ORES) {
      for (let i = 0; i < cnt; i++) {
        let x = ox + Math.floor(rnd() * 16), y = y0 + Math.floor(rnd() * (y1 - y0 + 1)), z = oz + Math.floor(rnd() * 16);
        for (let s = 0; s < size; s++) {
          if (W.get(x, y, z) === B.stone) W.set(x, y, z, B[k]);
          x += Math.floor(rnd() * 3) - 1;
          y += Math.floor(rnd() * 3) - 1;
          z += Math.floor(rnd() * 3) - 1;
        }
      }
    }
    if (biomes[136] === BIDX.mountains || biomes[0] === BIDX.mountains) {
      for (let i = 0; i < 3; i++) {
        const x = ox + Math.floor(rnd() * 16), z = oz + Math.floor(rnd() * 16), y = 10 + Math.floor(rnd() * 70);
        if (W.get(x, y, z) === B.stone) W.set(x, y, z, B.emerald_ore);
      }
    }
    // vegetation
    if (!flat) {
      for (let lz = 0; lz < 16; lz++) {
        for (let lx = 0; lx < 16; lx++) {
          const h = heights[lx + lz * 16], b = BIOMES[biomes[lx + lz * 16]], idx = lx + lz * 16 + (h + 1) * 256;
          const below = data[lx + lz * 16 + h * 256], r = rnd();
          if (h < SEA || data[idx] !== 0) continue;
          if (below === B.grass) {
            if (r < b.veg) data[idx] = B.tall_grass;
            else if (r < b.veg + b.flower) data[idx] = rnd() < 0.5 ? B.flower_red : B.flower_yellow;
            else if (biomes[lx + lz * 16] === BIDX.jungle && r > 0.995) data[idx] = B.melon;
            else if (r > 0.9985) data[idx] = B.pumpkin;
          } else if (below === B.sand && b.k === 'desert') {
            if (r < 0.012) {
              const ch = 1 + Math.floor(rnd() * 3);
              for (let k = 0; k < ch; k++) data[lx + lz * 16 + (h + 1 + k) * 256] = B.cactus;
            } else if (r < 0.03) data[idx] = B.dead_bush;
          } else if (below === B.red_sand && r < 0.03) data[idx] = B.dead_bush;
          else if (below === B.mycelium && r < 0.04) data[idx] = B.brown_mushroom;
          else if ((below === B.sand || below === B.dirt) && h === SEA && r < 0.08 && (b.k === 'beach' || b.k === 'river' || b.k === 'swamp')) {
            const ch = 1 + Math.floor(rnd() * 3);
            for (let k = 0; k < ch; k++) data[lx + lz * 16 + (h + 1 + k) * 256] = B.sugarcane;
          }
        }
      }
    }
    // trees (generated from neighbours so canopies cross chunk borders)
    if (!flat) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx, tz = cz + dz, tr = mulberry32(hash3(seed, tx, tz, 77));
          const probe = col(tx * 16 + 8, tz * 16 + 8), pb = BIOMES[probe.b];
          const n0 = Math.floor(pb.trees) + (tr() < pb.trees % 1 ? 1 : 0);
          for (let i = 0; i < Math.max(n0, 0) + (pb.trees > 3 ? 2 : 0); i++) {
            const x = tx * 16 + Math.floor(tr() * 16), z = tz * 16 + Math.floor(tr() * 16), c = col(x, z), b = BIOMES[c.b];
            const rr = tr();
            const shape = treeBlocks(b.tree === 'cactus' || b.tree === 'dead' ? 'none' : b.tree, tr);
            if (!b.tree || c.h <= SEA || b.tree === 'cactus' || b.tree === 'dead') continue;
            if (c.b === BIDX.mountains && c.h > SEA + 40) continue;
            if (rr > 1) continue;
            if (Math.abs(x - ox - 8) > 24 || Math.abs(z - oz - 8) > 24) continue;
            const top = x - ox >= -4 && x - ox < 20 && z - oz >= -4 && z - oz < 20;
            if (!top) continue;
            for (const [ax, ay, az, id] of shape) {
              const y = c.h + 1 + ay;
              if (id === B.log || id === B.birch_log || id === B.spruce_log || id === B.jungle_log || id === B.acacia_log || id === B.dark_log || id === B.mushroom_stem || id === B.mushroom_block) {
                W.set(x + ax, y, z + az, id);
              } else {
                W.soft(x + ax, y, z + az, id);
              }
            }
          }
        }
      }
    }
    placeStructures({ dim: 'overworld', seed, cx, cz, W, col, extras, heights });
    return { data, biomes, extras };
  }

  function findSpawn() {
    for (let r = 0; r < 600; r += 6) {
      for (let a = 0; a < 6.28; a += 0.5) {
        const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r), c = col(x, z);
        if (c.h > SEA + 1 && c.b !== BIDX.beach && c.b !== BIDX.river && c.b !== BIDX.mountains && c.b !== BIDX.badlands) return { x: x + 0.5, y: c.h + 2, z: z + 0.5 };
      }
    }
    return { x: 0.5, y: 80, z: 0.5 };
  }

  return { genChunk, col, findSpawn, heightAt: (x, z) => col(x, z).h };
}

// ===================== NETHER =====================
function makeNether(seed) {
  const N = (k) => new Noise(seed + k * 6007);
  const n1 = N(21), n2 = N(22), nb1 = N(23), nb2 = N(24);
  const biomeAt = (x, z) => {
    const a = nb1.fbm2(x / 90, z / 90, 2), b = nb2.fbm2(x / 90 + 50, z / 90, 2);
    if (a > 0.18) return BIDX.crimson_forest;
    if (a < -0.18) return BIDX.warped_forest;
    if (b > 0.2) return BIDX.soul_sand_valley;
    if (b < -0.2) return BIDX.basalt_deltas;
    return BIDX.nether_wastes;
  };
  const col = (x, z) => ({ h: 70, b: biomeAt(x, z) });

  function genChunk(cx, cz) {
    const data = new Uint8Array(CH * CH * HEIGHT), biomes = new Uint8Array(256), extras = { loot: [], spawners: [] };
    const ox = cx * 16, oz = cz * 16, W = makeWriter(data, ox, oz), rnd = mulberry32(hash3(seed, cx, cz, 9));
    for (let lz = 0; lz < 16; lz++) {
      for (let lx = 0; lx < 16; lx++) {
        const wx = ox + lx, wz = oz + lz, b = biomeAt(wx, wz), bio = BIOMES[b];
        biomes[lx + lz * 16] = b;
        for (let y = 0; y < HEIGHT; y++) {
          let solid;
          if (y <= 2 || y >= 125) solid = y <= 0 || y >= 127 || rnd() < 0.5;
          else {
            const d = n1.n3(wx / 36, y / 16, wz / 36) + 0.5 * n2.n3(wx / 14, y / 9, wz / 14) * 0.5;
            const edge = y < 26 ? (26 - y) / 10 : y > 104 ? (y - 104) / 9 : 0;
            solid = d + edge > 0.32;
          }
          let id = 0;
          if (solid) id = B.netherrack;
          else if (y <= 31) id = B.lava;
          data[lx + lz * 16 + y * 256] = y === 0 || y === 127 ? B.bedrock : id;
        }
        // surface skinning
        for (let y = 4; y < 124; y++) {
          const i = lx + lz * 16 + y * 256;
          if (data[i] === B.netherrack && data[i + 256] === 0 && y > 30) {
            const t = B[bio.top];
            data[i] = t === B.netherrack ? B.netherrack : t;
            if (b === BIDX.soul_sand_valley || b === BIDX.basalt_deltas) {
              data[i - 256] = B[bio.fill];
              if (rnd() < 0.5) data[i - 512] = B[bio.fill];
            }
            if (b === BIDX.basalt_deltas && rnd() < 0.07) {
              for (let k = 1; k < 2 + Math.floor(rnd() * 4); k++) if (data[i + k * 256] === 0) data[i + k * 256] = B.basalt;
            }
            if (b === BIDX.nether_wastes && rnd() < 0.002) data[i + 256] = B.glowstone;
          } else if (data[i] === B.netherrack && data[i - 256] === 0 && y > 40 && rnd() < 0.006) {
            data[i] = B.glowstone;
            if (rnd() < 0.6) data[i - 256] = 0;
          }
          if (data[i] === B.netherrack && data[i - 256] === 0 && y > 60 && rnd() < 0.004) {
            for (let k = 0; k < 3; k++) if (data[i - 256 * (k + 1)] === 0) data[i - 256 * (k + 1)] = B.glowstone;
          }
        }
      }
    }
    for (let i = 0; i < 2; i++) {
      let x = ox + Math.floor(rnd() * 16), y = 8 + Math.floor(rnd() * 14), z = oz + Math.floor(rnd() * 16);
      for (let s = 0; s < 3; s++) {
        if (W.get(x, y, z) === B.netherrack) W.set(x, y, z, B.ancient_debris);
        x += Math.floor(rnd() * 3) - 1;
        y += Math.floor(rnd() * 2);
        z += Math.floor(rnd() * 3) - 1;
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = ox + Math.floor(rnd() * 16), z = oz + Math.floor(rnd() * 16), y = 8 + Math.floor(rnd() * 100);
      if (W.get(x, y, z) === B.netherrack) W.set(x, y, z, B.gold_ore === undefined ? B.netherrack : B.glowstone);
    }
    // fungus trees
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = cx + dx, tz = cz + dz, tr = mulberry32(hash3(seed, tx, tz, 79));
        for (let i = 0; i < 5; i++) {
          const x = tx * 16 + Math.floor(tr() * 16), z = tz * 16 + Math.floor(tr() * 16), b = BIOMES[biomeAt(x, z)];
          if (!b.tree) continue;
          let y = -1;
          if (tx === cx && tz === cz) {
            for (let yy = 100; yy > 33; yy--) {
              const g = W.get(x, yy, z);
              if ((g === B.crimson_nylium || g === B.warped_nylium) && W.get(x, yy + 1, z) === 0) { y = yy; break; }
            }
          }
          if (y < 0 || tr() > 0.8) continue;
          for (const [ax, ay, az, id] of treeBlocks(b.tree, tr)) W.soft(x + ax, y + 1 + ay, z + az, id);
        }
      }
    }
    placeStructures({ dim: 'nether', seed, cx, cz, W, col, extras });
    return { data, biomes, extras };
  }

  return { genChunk, col, heightAt: () => 70, findSpawn: () => ({ x: 0.5, y: 70, z: 0.5 }) };
}

// ===================== THE END =====================
export const END_PILLARS = (() => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    p.push({ x: Math.round(Math.cos(a) * 38), z: Math.round(Math.sin(a) * 38), r: i % 3 === 0 ? 3 : i % 3 === 1 ? 2 : 4, h: 76 + i * 3, cage: i === 2 || i === 5 || i === 8 });
  }
  return p;
})();

function makeEnd(seed) {
  const nI = new Noise(seed + 31337), nT = new Noise(seed + 4242);
  const col = (x, z) => {
    const d = Math.hypot(x, z);
    if (d < 46) return { h: 64, b: BIDX.the_end };
    if (d > 150) {
      const n = nI.fbm2(x / 55, z / 55, 3) + nI.n2(x / 18, z / 18) * 0.2;
      if (n > 0.12) return { h: Math.floor(58 + n * 14 + nT.n2(x / 9, z / 9) * 1.5), b: BIDX.the_end, island: n };
    }
    return { h: -1, b: BIDX.the_end };
  };

  function genChunk(cx, cz) {
    const data = new Uint8Array(CH * CH * HEIGHT), biomes = new Uint8Array(256).fill(BIDX.the_end), extras = { loot: [], spawners: [] };
    const ox = cx * 16, oz = cz * 16, W = makeWriter(data, ox, oz);
    for (let lz = 0; lz < 16; lz++) {
      for (let lx = 0; lx < 16; lx++) {
        const x = ox + lx, z = oz + lz, d = Math.hypot(x, z), c = col(x, z);
        if (c.h < 0) continue;
        const bottom = d < 46 ? 64 - Math.floor(24 * (1 - d / 46) ** 0.7) - 2 : c.h - Math.floor(4 + c.island * 22);
        const top = d < 46 ? 64 - Math.floor((d / 46) ** 4 * 3) : c.h;
        for (let y = Math.max(1, bottom); y <= top; y++) data[lx + lz * 16 + y * 256] = B.end_stone;
      }
    }
    for (const p of END_PILLARS) {
      for (let y = 50; y <= p.h; y++) {
        for (let a = -p.r; a <= p.r; a++) for (let b = -p.r; b <= p.r; b++) if (a * a + b * b <= p.r * p.r + 1) W.set(p.x + a, y, p.z + b, B.obsidian);
      }
    }
    for (const p of END_PILLARS) {
      W.set(p.x, p.h + 1, p.z, B.bedrock);
      if (p.cage) {
        for (let y = p.h + 1; y <= p.h + 3; y++) {
          for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a) === 2 || Math.abs(b) === 2) W.set(p.x + a, y, p.z + b, B.glass);
        }
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) W.set(p.x + a, p.h + 4, p.z + b, B.glass);
      }
    }
    // exit portal pedestal (inactive)
    for (let a = -3; a <= 3; a++) {
      for (let b = -3; b <= 3; b++) {
        const d = Math.hypot(a, b);
        if (d <= 3.2) {
          W.set(a, 64, b, B.bedrock);
          if (d > 1.6 && d <= 3.2) W.set(a, 65, b, B.bedrock);
        }
      }
    }
    for (let y = 66; y < 70; y++) W.set(0, y, 0, B.bedrock);
    placeStructures({ dim: 'end', seed, cx, cz, W, col, extras });
    return { data, biomes, extras };
  }

  return { genChunk, col, heightAt: (x, z) => col(x, z).h, findSpawn: () => ({ x: 0.5, y: 66, z: 20.5 }) };
}

export const DIMENSIONS = {
  overworld: { key: 'overworld', name: 'Overworld', sky: [0.47, 0.65, 1], fog: 1, scale: 1 },
  nether: { key: 'nether', name: 'The Nether', sky: [0.2, 0.04, 0.03], fog: 0.35, scale: 8, fixedLight: 0.55 },
  end: { key: 'end', name: 'The End', sky: [0.05, 0.02, 0.09], fog: 0.9, scale: 1, fixedLight: 0.6 },
};

export function createGenerator(dim, seed, opts = {}) {
  if (dim === 'nether') return makeNether(seed);
  if (dim === 'end') return makeEnd(seed);
  return makeOverworld(seed, opts);
}
