// Villages and all other natural structures + loot tables (deterministic, chunk-clipped)
import { B } from './blocks.js';
import { mulberry32, hash3 } from './noise.js';

const SEA = 32;
const L = (...a) => a;

export const LOOT = {
  village_house: [L('bread', 8, 1, 3), L('carrot', 6, 2, 4), L('potato', 6, 2, 4), L('wheat', 6, 2, 5), L('apple', 4, 1, 2), L('emerald', 2, 1, 2), L('iron_ingot', 1, 1, 2), L('torch', 4, 4, 8)],
  village_smith: [L('iron_ingot', 8, 1, 4), L('coal', 8, 3, 6), L('gold_ingot', 4, 1, 3), L('apple', 4, 1, 2), L('iron_pickaxe', 2, 1, 1), L('iron_chestplate', 1, 1, 1), L('diamond', 2, 1, 2), L('obsidian', 2, 3, 6), L('saddle', 2, 1, 1), L('bread', 4, 1, 3)],
  dungeon: [L('bone', 8, 1, 4), L('gunpowder', 6, 1, 4), L('string', 6, 1, 4), L('rotten_flesh', 6, 1, 3), L('bread', 4, 1, 2), L('redstone', 4, 1, 4), L('iron_ingot', 3, 1, 3), L('saddle', 2, 1, 1), L('golden_apple', 1, 1, 1), L('book', 2, 1, 1), L('coal', 4, 1, 4), L('ender_pearl', 1, 1, 1)],
  temple: [L('bone', 6, 1, 4), L('rotten_flesh', 6, 2, 5), L('gold_ingot', 4, 1, 3), L('iron_ingot', 5, 1, 4), L('diamond', 3, 1, 3), L('emerald', 3, 1, 3), L('saddle', 2, 1, 1), L('gunpowder', 4, 1, 3), L('ender_pearl', 1, 1, 1)],
  mineshaft: [L('coal', 8, 2, 6), L('iron_ingot', 6, 1, 3), L('gold_ingot', 3, 1, 2), L('redstone', 5, 2, 6), L('lapis', 4, 2, 6), L('bread', 4, 1, 3), L('diamond', 1, 1, 1), L('torch', 6, 4, 10), L('rail', 5, 4, 12), L('powered_rail', 2, 2, 4)],
  mansion: [L('iron_ingot', 6, 1, 4), L('gold_ingot', 4, 1, 3), L('diamond', 3, 1, 2), L('emerald', 3, 1, 3), L('bread', 6, 2, 4), L('book', 3, 1, 2), L('golden_apple', 2, 1, 1), L('ender_pearl', 1, 1, 1)],
  monument: [L('gold_ingot', 6, 2, 6), L('fish', 6, 2, 5), L('emerald', 2, 1, 2), L('diamond', 2, 1, 1), L('sea_lantern', 3, 1, 3)],
  ancient: [L('diamond', 4, 1, 3), L('emerald', 4, 1, 3), L('book', 5, 1, 3), L('iron_ingot', 5, 2, 5), L('golden_apple', 2, 1, 1), L('netherite_scrap', 2, 1, 2), L('redstone', 4, 3, 8), L('saddle', 1, 1, 1), L('ender_pearl', 2, 1, 2)],
  stronghold: [L('ender_pearl', 6, 1, 3), L('iron_ingot', 6, 1, 4), L('apple', 4, 1, 2), L('bread', 4, 1, 3), L('diamond', 2, 1, 2), L('gold_ingot', 4, 1, 3), L('redstone', 4, 2, 5), L('book', 3, 1, 1), L('obsidian', 2, 2, 5)],
  fortress: [L('nether_wart', 8, 3, 7), L('gold_ingot', 6, 1, 4), L('iron_ingot', 5, 1, 4), L('diamond', 3, 1, 3), L('saddle', 2, 1, 1), L('flint_and_steel', 3, 1, 1), L('obsidian', 3, 2, 5)],
  bastion: [L('gold_ingot', 10, 2, 8), L('gold_block', 2, 1, 2), L('netherite_scrap', 3, 1, 2), L('iron_ingot', 4, 1, 4), L('obsidian', 4, 2, 6), L('ender_pearl', 2, 1, 2), L('golden_apple', 2, 1, 1), L('diamond', 2, 1, 2)],
  end_city: [L('diamond', 5, 2, 6), L('iron_ingot', 6, 2, 8), L('gold_ingot', 6, 2, 8), L('emerald', 4, 2, 6), L('purpur', 4, 4, 8), L('ender_pearl', 2, 1, 2), L('netherite_scrap', 1, 1, 1)],
  end_ship: [L('elytra', 1000, 1, 1), L('diamond', 5, 2, 5), L('emerald', 4, 2, 5), L('gold_ingot', 4, 2, 6), L('iron_ingot', 4, 2, 6)],
};

export function rollLoot(type, rnd) {
  const t = LOOT[type] || LOOT.dungeon;
  const out = [];
  const rolls = type === 'end_ship' ? 1 : 3 + Math.floor(rnd() * 4);
  const total = t.reduce((a, e) => a + e[1], 0);
  for (let i = 0; i < rolls; i++) {
    let r = rnd() * total;
    for (const [k, w, a, b] of t) {
      r -= w;
      if (r <= 0) {
        out.push([k, a + Math.floor(rnd() * (b - a + 1))]);
        break;
      }
    }
  }
  if (type === 'end_ship') out.push(['diamond', 3], ['emerald', 2]);
  return out;
}

// ---------- helpers ----------
const inC = (W, x, z) => x >= W.ox && x < W.ox + 16 && z >= W.oz && z < W.oz + 16;

function fill(W, x0, y0, z0, x1, y1, z1, id) {
  x0 = Math.max(Math.min(x0, x1), W.ox);
  const xe = Math.min(Math.max(x0, x1, 0) && Math.max(x1, 0), W.ox + 15);
  void xe;
}

function F(W, ax, ay, az, bx, by, bz, id) {
  const x0 = Math.max(Math.min(ax, bx), W.ox), x1 = Math.min(Math.max(ax, bx), W.ox + 15);
  const z0 = Math.max(Math.min(az, bz), W.oz), z1 = Math.min(Math.max(az, bz), W.oz + 15);
  const y0 = Math.max(0, Math.min(ay, by)), y1 = Math.min(127, Math.max(ay, by));
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) W.set(x, y, z, id);
}
void fill;

function shell(W, x0, y0, z0, x1, y1, z1, wall, floor, roof, inner = 0) {
  F(W, x0, y0, z0, x1, y1, z1, wall);
  F(W, x0 + 1, y0 + 1, z0 + 1, x1 - 1, y1 - 1, z1 - 1, inner);
  if (floor !== null) F(W, x0, y0, z0, x1, y0, z1, floor);
  if (roof !== null) F(W, x0, y1, z0, x1, y1, z1, roof);
}

function chest(W, ex, x, y, z, type) {
  if (!inC(W, x, z)) return;
  W.set(x, y, z, B.chest);
  ex.loot.push([x, y, z, type]);
}

function spawner(W, ex, x, y, z, mob) {
  if (!inC(W, x, z)) return;
  W.set(x, y, z, B.spawner);
  ex.spawners.push([x, y, z, mob]);
}

function flatten(W, x0, z0, x1, z1, y, top, below = B.dirt, up = 9) {
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      if (!inC(W, x, z)) continue;
      for (let yy = y - 6; yy < y; yy++) {
        const g = W.get(x, yy, z);
        if (g === 0 || g === B.water || g === B.lava || g === B.leaves || g === B.log || g === B.tall_grass) W.set(x, yy, z, below);
      }
      W.set(x, y, z, top);
      for (let yy = y + 1; yy <= y + up; yy++) {
        const g = W.get(x, yy, z);
        if (g !== 0) W.set(x, yy, z, 0);
      }
    }
  }
}

// ---------- VILLAGE ----------
export function villageLayout(seed, x, z) {
  const rng = mulberry32(hash3(seed, x, z, 4141));
  const slots = [];
  for (let axis = 0; axis < 2; axis++) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const d = s * (13 + k * 14), o = ((k + axis) % 2 ? 1 : -1) * 8;
        const bx = axis === 0 ? x + d : x + o, bz = axis === 0 ? z + o : z + d;
        const r = rng();
        const type = r < 0.55 ? 'house' : r < 0.75 ? 'farm' : r < 0.85 ? 'smith' : r < 0.95 ? 'house' : 'none';
        slots.push({ type, x: bx, z: bz, face: axis === 0 ? (o > 0 ? [0, -1] : [0, 1]) : (o > 0 ? [-1, 0] : [1, 0]), seed: hash3(seed, bx, bz, 9) });
      }
    }
  }
  return slots;
}

function buildVillage(W, ex, seed, x, z, y0, col) {
  const biome = col(x, z).b;
  const top = biome === 5 ? B.sandstone : B.gravel;
  void biome;
  for (let t = -32; t <= 32; t++) {
    for (let w = -1; w <= 1; w++) {
      flatten(W, x + t, z + w, x + t, z + w, y0, top, B.dirt, 6);
      flatten(W, x + w, z + t, x + w, z + t, y0, top, B.dirt, 6);
    }
  }
  // well
  flatten(W, x - 3, z - 3, x + 3, z + 3, y0, B.cobble, B.cobble, 8);
  F(W, x - 1, y0 - 3, z - 1, x + 1, y0, z + 1, B.water);
  F(W, x - 2, y0 + 1, z - 2, x + 2, y0 + 1, z + 2, B.cobble);
  F(W, x - 1, y0 + 1, z - 1, x + 1, y0 + 1, z + 1, 0);
  for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) F(W, x + a, y0 + 2, z + b, x + a, y0 + 4, z + b, B.log);
  F(W, x - 2, y0 + 5, z - 2, x + 2, y0 + 5, z + 2, B.planks);
  for (let t = -24; t <= 24; t += 8) {
    if (t) {
      for (const [a, b] of [[t, 2], [2, t]]) {
        if (!inC(W, x + a, z + b)) continue;
        flatten(W, x + a, z + b, x + a, z + b, y0, B.grass, B.dirt, 5);
        F(W, x + a, y0 + 1, z + b, x + a, y0 + 3, z + b, B.log);
        W.set(x + a, y0 + 4, z + b, B.torch);
      }
    }
  }
  for (const s of villageLayout(seed, x, z)) {
    const rng = mulberry32(s.seed), cx = s.x, cz = s.z;
    if (s.type === 'house') {
      flatten(W, cx - 5, cz - 5, cx + 5, cz + 5, y0, B.grass, B.dirt, 9);
      shell(W, cx - 3, y0, cz - 3, cx + 3, y0 + 4, cz + 3, B.planks, B.planks, B.planks);
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) F(W, cx + a, y0, cz + b, cx + a, y0 + 4, cz + b, B.log);
      F(W, cx - 3, y0, cz - 3, cx + 3, y0, cz + 3, B.cobble);
      F(W, cx - 2, y0, cz - 2, cx + 2, y0, cz + 2, B.planks);
      for (const t of [-1, 1, 0]) F(W, cx + t, y0 + 2, cz - 3, cx + t, y0 + 2, cz - 3, t === 0 ? B.glass : B.planks);
      W.set(cx - 3, y0 + 2, cz, B.glass);
      W.set(cx + 3, y0 + 2, cz, B.glass);
      W.set(cx, y0 + 2, cz + 3, B.glass);
      const dx = s.face[0], dz = s.face[1];
      F(W, cx + dx * 3, y0 + 1, cz + dz * 3, cx + dx * 3, y0 + 2, cz + dz * 3, 0);
      for (const [r, h] of [[4, 5], [3, 6], [2, 7], [1, 8]]) F(W, cx - r, y0 + h, cz - r, cx + r, y0 + h, cz + r, B.planks);
      F(W, cx - 4, y0 + 5, cz - 4, cx + 4, y0 + 5, cz + 4, B.planks);
      W.set(cx, y0 + 4, cz, B.glowstone);
      W.set(cx - 2, y0 + 1, cz - 2, B.bed);
      W.set(cx + 2, y0 + 1, cz - 2, B.table);
      chest(W, ex, cx + 2, y0 + 1, cz + 2, 'village_house');
      void rng;
    } else if (s.type === 'farm') {
      flatten(W, cx - 5, cz - 5, cx + 5, cz + 5, y0, B.farmland, B.dirt, 3);
      const crops = ['wheat', 'carrot', 'potato', 'wheat'];
      const kind = crops[Math.floor(rng() * 4)];
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const px = cx + dx, pz = cz + dz, st = Math.floor(rng() * 4);
          if (!inC(W, px, pz)) continue;
          if (dz === 0) W.set(px, y0, pz, B.water);
          else W.set(px, y0 + 1, pz, B[`${kind}_${st}`]);
        }
      }
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
        if (inC(W, cx + a, cz + b)) {
          W.set(cx + a, y0, cz + b, B.log);
          W.set(cx + a, y0 + 1, cz + b, B.torch);
        }
      }
    } else if (s.type === 'smith') {
      flatten(W, cx - 6, cz - 5, cx + 6, cz + 5, y0, B.cobble, B.cobble, 9);
      shell(W, cx - 5, y0, cz - 4, cx + 5, y0 + 5, cz + 4, B.cobble, B.cobble, B.cobble);
      F(W, cx - 5, y0, cz - 4, cx - 5, y0 + 5, cz - 4, B.log);
      F(W, cx + 5, y0, cz - 4, cx + 5, y0 + 5, cz - 4, B.log);
      F(W, cx - 5, y0, cz + 4, cx - 5, y0 + 5, cz + 4, B.log);
      F(W, cx + 5, y0, cz + 4, cx + 5, y0 + 5, cz + 4, B.log);
      const dx = s.face[0], dz = s.face[1];
      F(W, cx + dx * 5 * (dx ? 1 : 0), y0 + 1, cz + dz * 4 * (dz ? 1 : 0), cx + dx * 5 * (dx ? 1 : 0), y0 + 2, cz + dz * 4 * (dz ? 1 : 0), 0);
      F(W, cx - 1, y0 + 1, cz + (dz ? dz * 4 : 4), cx + 1, y0 + 2, cz + (dz ? dz * 4 : 4), 0);
      W.set(cx - 4, y0 + 1, cz - 3, B.furnace);
      W.set(cx - 3, y0 + 1, cz - 3, B.anvil);
      W.set(cx - 2, y0 + 1, cz - 3, B.blast_furnace);
      chest(W, ex, cx + 4, y0 + 1, cz - 3, 'village_smith');
      F(W, cx + 2, y0 + 1, cz + 2, cx + 3, y0 + 1, cz + 3, B.lava);
      F(W, cx + 1, y0 + 1, cz + 1, cx + 4, y0 + 1, cz + 1, B.cobble);
      W.set(cx, y0 + 5, cz, B.glowstone);
      W.set(cx + 4, y0 + 1, cz + 3, B.smithing_table);
    }
  }
}

// ---------- OTHER STRUCTURES ----------
function buildDungeon(W, ex, seed, x, z, y) {
  const rng = mulberry32(hash3(seed, x, z, 11));
  shell(W, x - 4, y - 1, z - 4, x + 4, y + 4, z + 4, B.cobble, B.mossy_cobble, B.cobble);
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      const r = rng();
      if (r < 0.4) W.set(x + dx, y - 1, z + dz, B.cobble);
      else if (r < 0.5) W.set(x + dx, y - 1, z + dz, B.mossy_cobble);
    }
  }
  spawner(W, ex, x, y, z, ['zombie', 'skeleton', 'spider'][Math.floor(rng() * 3)]);
  chest(W, ex, x - 3, y, z + 3, 'dungeon');
  chest(W, ex, x + 3, y, z - 3, 'dungeon');
}

function buildMineshaft(W, ex, seed, x, y, z) {
  for (const axis of [0, 1]) {
    for (let t = -26; t <= 26; t++) {
      const px = axis === 0 ? x + t : x, pz = axis === 0 ? z : z + t;
      for (let w = -1; w <= 1; w++) {
        const qx = axis === 0 ? px : px + w, qz = axis === 0 ? pz + w : pz;
        const g = W.get(qx, y - 1, qz);
        if (g === 0 || g === B.lava || g === B.water) W.set(qx, y - 1, qz, B.planks);
        F(W, qx, y, qz, qx, y + 2, qz, 0);
      }
      if (axis === 0) W.set(px, y, pz, t % 5 === 0 ? B.powered_rail : B.rail);
      else W.set(px, y, pz, B.rail);
      if (t % 5 === 0) {
        const a = axis === 0 ? [0, 1] : [1, 0];
        F(W, px + a[0], y, pz + a[1], px + a[0], y + 2, pz + a[1], B.planks);
        F(W, px - a[0], y, pz - a[1], px - a[0], y + 2, pz - a[1], B.planks);
        F(W, px - a[0], y + 3, pz - a[1], px + a[0], y + 3, pz + a[1], B.planks);
        if (t % 10 === 0) W.set(px + a[0], y + 1, pz + a[1], B.torch);
      }
    }
  }
  chest(W, ex, x + 2, y, z + 2, 'mineshaft');
  chest(W, ex, x - 12, y, z - 1, 'mineshaft');
}

function buildTemple(W, ex, seed, x, z, y0) {
  flatten(W, x - 11, z - 11, x + 11, z + 11, y0, B.sandstone, B.sandstone, 14);
  for (let i = 0; i < 10; i++) {
    const r = 10 - i;
    F(W, x - r, y0 + i, z - r, x + r, y0 + i, z + r, B.sandstone);
    if (r > 1) F(W, x - r + 1, y0 + i, z - r + 1, x + r - 1, y0 + i, z + r - 1, B.sandstone);
  }
  for (let i = 0; i < 10; i++) {
    const r = 10 - i;
    if (i > 0 && i < 5) F(W, x - r + 1, y0 + i, z - r + 1, x + r - 1, y0 + i, z + r - 1, 0);
  }
  F(W, x - 4, y0 + 1, z - 4, x + 4, y0 + 4, z + 4, 0);
  F(W, x - 4, y0, z - 4, x + 4, y0, z + 4, B.sandstone);
  F(W, x - 1, y0 + 1, z + 4, x + 1, y0 + 2, z + 10, 0);
  F(W, x - 1, y0 - 3, z - 1, x + 1, y0 - 1, z + 1, B.tnt);
  W.set(x, y0, z, B.pressure_plate);
  F(W, x - 4, y0 + 1, z - 4, x - 4, y0 + 1, z - 4, 0);
  chest(W, ex, x + 3, y0 + 1, z, 'temple');
  chest(W, ex, x - 3, y0 + 1, z, 'temple');
  chest(W, ex, x, y0 + 1, z - 3, 'temple');
  chest(W, ex, x, y0 + 1, z + 3, 'temple');
  F(W, x - 8, y0, z - 8, x + 8, y0, z - 8, B.terracotta);
}

function buildMansion(W, ex, seed, x, z, y0) {
  flatten(W, x - 14, z - 14, x + 14, z + 14, y0, B.cobble, B.cobble, 20);
  for (let f = 0; f < 3; f++) {
    const y = y0 + f * 5;
    shell(W, x - 12, y, z - 12, x + 12, y + 5, z + 12, f === 0 ? B.cobble : B.planks, B.planks, B.planks);
    for (const [a, b] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [0, -12], [0, 12], [-12, 0], [12, 0]]) {
      F(W, x + a, y, z + b, x + a, y + 5, z + b, B.dark_log);
    }
    for (let t = -10; t <= 10; t += 4) {
      for (const [a, b] of [[t, -12], [t, 12], [-12, t], [12, t]]) F(W, x + a, y + 2, z + b, x + a, y + 3, z + b, B.glass);
    }
    F(W, x - 12, y + 1, z, x - 2, y + 4, z, B.planks);
    F(W, x - 6, y + 1, z, x - 5, y + 3, z, 0);
    F(W, x + 4, y + 1, z - 10, x + 4, y + 4, z - 1, B.planks);
    F(W, x + 4, y + 1, z - 6, x + 4, y + 3, z - 5, 0);
    if (f < 2) {
      for (let i = 0; i < 5; i++) {
        F(W, x + 8, y + 1 + i, z - 10 + i, x + 10, y + 1 + i, z - 10 + i, B.planks);
        F(W, x + 8, y + i, z - 10 + i, x + 10, y + i, z - 10 + i, B.planks);
      }
      F(W, x + 8, y + 5, z - 6, x + 10, y + 5, z - 3, 0);
    }
    W.set(x, y + 4, z - 6, B.glowstone);
    W.set(x - 8, y + 4, z + 8, B.glowstone);
    chest(W, ex, x - 10, y + 1, z + 10, 'mansion');
    chest(W, ex, x + 10, y + 1, z + 10, 'mansion');
  }
  F(W, x - 3, y0 + 1, z + 12, x + 3, y0 + 3, z + 12, 0);
  for (let i = 0; i < 6; i++) F(W, x - 13 + i, y0 + 15 + i, z - 13 + i, x + 13 - i, y0 + 15 + i, z + 13 - i, B.dark_log);
}

function buildMonument(W, ex, seed, x, z, y0) {
  for (let i = 0; i < 11; i++) {
    const r = 11 - i;
    F(W, x - r, y0 + i, z - r, x + r, y0 + i, z + r, B.prismarine);
    if (r > 1) F(W, x - r + 1, y0 + i, z - r + 1, x + r - 1, y0 + i, z + r - 1, i % 4 === 3 ? B.prismarine : B.water);
  }
  F(W, x - 1, y0 + 1, z - 1, x + 1, y0 + 3, z + 1, B.gold_block);
  F(W, x - 2, y0, z - 2, x + 2, y0 + 5, z + 2, B.water);
  F(W, x - 1, y0 + 1, z - 1, x + 1, y0 + 2, z + 1, B.gold_block);
  F(W, x - 1, y0 + 3, z - 1, x + 1, y0 + 3, z + 1, B.sea_lantern);
  for (const [a, b] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) {
    F(W, x + a, y0 + 1, z + b, x + a, y0 + 3, z + b, B.sea_lantern);
  }
  F(W, x - 1, y0 + 1, z + 11, x + 1, y0 + 3, z + 11, B.water);
  chest(W, ex, x + 5, y0 + 1, z + 5, 'monument');
  chest(W, ex, x - 5, y0 + 1, z - 5, 'monument');
}

function buildAncient(W, ex, seed, x, z, y0) {
  const rng = mulberry32(hash3(seed, x, z, 13));
  shell(W, x - 18, y0 - 1, z - 18, x + 18, y0 + 13, z + 18, B.deepslate, B.deepslate, B.deepslate);
  for (let dz = -17; dz <= 17; dz++) for (let dx = -17; dx <= 17; dx++) if (rng() < 0.25) W.set(x + dx, y0 - 1, z + dz, B.sculk);
  for (let a = -12; a <= 12; a += 8) {
    for (let b = -12; b <= 12; b += 8) {
      F(W, x + a - 1, y0, z + b - 1, x + a + 1, y0 + 12, z + b + 1, B.deepslate);
      W.set(x + a, y0 + 6, z + b - 2, B.sea_lantern);
    }
  }
  F(W, x - 4, y0, z - 4, x + 4, y0, z + 4, B.sculk);
  F(W, x - 2, y0 + 1, z - 2, x + 2, y0 + 1, z + 2, B.deepslate);
  for (const [a, b] of [[-14, -14], [14, -14], [-14, 14], [14, 14], [0, -15], [0, 15]]) chest(W, ex, x + a, y0, z + b, 'ancient');
  chest(W, ex, x, y0 + 2, z, 'ancient');
}

export function strongholds(seed) {
  const rng = mulberry32(hash3(seed, 99, 99, 99)), a0 = rng() * 6.28, out = [];
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 2.094, d = 150 + rng() * 80;
    out.push({ x: Math.round(Math.cos(a) * d), z: Math.round(Math.sin(a) * d) });
  }
  return out;
}

export const STRONGHOLD_Y = 22;

function buildStronghold(W, ex, seed, x, z) {
  const y0 = STRONGHOLD_Y, rng = mulberry32(hash3(seed, x, z, 15));
  shell(W, x - 8, y0 - 2, z - 8, x + 8, y0 + 7, z + 8, B.stonebrick, B.stonebrick, B.stonebrick);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let t = 9; t <= 22; t++) {
      const px = x + dx * t, pz = z + dz * t;
      F(W, px - 1 * (dz ? 1 : 0), y0 - 1, pz - 1 * (dx ? 1 : 0), px + 1 * (dz ? 1 : 0), y0 - 1, pz + 1 * (dx ? 1 : 0), B.stonebrick);
      F(W, px - (dz ? 1 : 0), y0, pz - (dx ? 1 : 0), px + (dz ? 1 : 0), y0 + 2, pz + (dx ? 1 : 0), 0);
      F(W, px - (dz ? 2 : 0), y0 + 3, pz - (dx ? 2 : 0), px + (dz ? 2 : 0), y0 + 3, pz + (dx ? 2 : 0), B.stonebrick);
    }
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) F(W, x + dx * 8, y0, z + dz * 8, x + dx * 8, y0 + 2, z + dz * 8, 0);
  F(W, x - 1, y0 - 2, z - 1, x + 1, y0 - 1, z + 1, B.lava);
  for (let i = -1; i <= 1; i++) {
    for (const [a, b] of [[i, -2], [i, 2], [-2, i], [2, i]]) {
      W.set(x + a, y0, z + b, rng() < 0.1 ? B.end_portal_frame_eye : B.end_portal_frame);
    }
  }
  F(W, x - 1, y0, z - 1, x + 1, y0, z + 1, 0);
  for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) W.set(x + a, y0, z + b, B.torch);
  chest(W, ex, x - 7, y0, z - 7, 'stronghold');
  chest(W, ex, x + 7, y0, z + 7, 'stronghold');
  F(W, x - 5, y0, z - 5, x - 5, y0 + 1, z - 5, B.planks);
}

function buildFortress(W, ex, seed, x, y, z) {
  const rng = mulberry32(hash3(seed, x, z, 17));
  for (const axis of [0, 1]) {
    for (let t = -30; t <= 30; t++) {
      const px = axis === 0 ? x + t : x, pz = axis === 0 ? z : z + t;
      for (let w = -2; w <= 2; w++) {
        const qx = axis === 0 ? px : px + w, qz = axis === 0 ? pz + w : pz;
        F(W, qx, y + 1, qz, qx, y + 4, qz, 0);
        W.set(qx, y, qz, B.nether_brick);
        const edge = Math.abs(w) === 2;
        if (edge) {
          F(W, qx, y + 1, qz, qx, y + 1, qz, B.nether_brick);
          if (t % 3 !== 0) F(W, qx, y + 2, qz, qx, y + 3, qz, B.nether_brick);
        }
        W.set(qx, y + 5, qz, B.nether_brick);
      }
      if (t % 8 === 0) {
        for (const s of [-2, 2]) {
          const qx = axis === 0 ? px : px + s, qz = axis === 0 ? pz + s : pz;
          F(W, qx, y - 20, qz, qx, y - 1, qz, B.nether_brick);
        }
      }
    }
  }
  F(W, x - 5, y, z - 5, x + 5, y, z + 5, B.nether_brick);
  F(W, x - 5, y + 1, z - 5, x + 5, y + 6, z + 5, 0);
  F(W, x - 5, y + 7, z - 5, x + 5, y + 7, z + 5, B.nether_brick);
  for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) F(W, x + a, y + 1, z + b, x + a, y + 7, z + b, B.nether_brick);
  F(W, x - 1, y + 1, z - 1, x + 1, y + 1, z + 1, B.nether_brick);
  spawner(W, ex, x, y + 2, z, 'blaze');
  F(W, x + 12, y, z - 3, x + 18, y, z + 3, B.soul_sand);
  for (let a = 12; a <= 18; a++) {
    for (let b = -3; b <= 3; b++) {
      const px = x + a, pz = z + b;
      if (inC(W, px, pz)) W.set(px, y + 1, pz, B.nether_wart_2);
    }
  }
  chest(W, ex, x - 20, y + 1, z + 1, 'fortress');
  chest(W, ex, x + 1, y + 1, z + 20, 'fortress');
  void rng;
}

function buildBastion(W, ex, seed, x, y, z) {
  const rng = mulberry32(hash3(seed, x, z, 19));
  F(W, x - 13, y - 12, z - 13, x + 13, y - 1, z + 13, B.blackstone);
  for (let f = 0; f < 3; f++) {
    const yy = y + f * 6;
    shell(W, x - 12, yy, z - 12, x + 12, yy + 6, z + 12, B.blackstone, B.blackstone, B.blackstone);
    for (const [a, b] of [[-12, -12], [12, -12], [-12, 12], [12, 12], [0, -12], [0, 12], [-12, 0], [12, 0]]) {
      F(W, x + a, yy, z + b, x + a, yy + 6, z + b, B.basalt);
    }
    for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      F(W, x + a, yy + 1, z + b, x + a, yy + 5, z + b, B.gold_block);
    }
    for (let dz = -11; dz <= 11; dz++) for (let dx = -11; dx <= 11; dx++) if (rng() < 0.1) W.set(x + dx, yy, z + dz, B.nether_brick);
    W.set(x, yy + 5, z, B.shroomlight);
    for (let i = 0; i < 6; i++) F(W, x - 3 + i, yy + 1 + i, z + 9, x - 3 + i, yy + 1 + i, z + 10, B.blackstone);
    F(W, x - 10, yy + 6, z + 9, x - 6, yy + 6, z + 10, 0);
    chest(W, ex, x - 10, yy + 1, z - 10, 'bastion');
    chest(W, ex, x + 10, yy + 1, z - 10, 'bastion');
  }
  F(W, x - 2, y + 1, z + 12, x + 2, y + 4, z + 12, 0);
  F(W, x - 2, y - 1, z + 13, x + 2, y - 1, z + 20, B.blackstone);
  F(W, x - 2, y, z + 13, x + 2, y + 4, z + 20, 0);
  F(W, x - 3, y + 1, z - 3, x + 3, y + 1, z - 3, B.gold_block);
}

function buildEndCity(W, ex, seed, x, z, y0) {
  F(W, x - 6, y0 - 10, z - 6, x + 6, y0, z + 6, B.end_stone);
  for (let f = 0; f < 3; f++) {
    const y = y0 + 1 + f * 6;
    shell(W, x - 4, y, z - 4, x + 4, y + 6, z + 4, B.purpur, B.purpur, B.purpur);
    for (const [a, b] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) F(W, x + a, y + 2, z + b, x + a, y + 3, z + b, B.glass);
    for (let i = 0; i < 5; i++) F(W, x + 2, y + 1 + i, z - 3 + i, x + 3, y + 1 + i, z - 3 + i, B.purpur);
    F(W, x + 2, y + 6, z + 1, x + 3, y + 6, z + 2, 0);
    W.set(x - 3, y + 5, z - 3, B.sea_lantern);
    chest(W, ex, x - 3, y + 1, z + 3, 'end_city');
  }
  F(W, x - 1, y0 + 1, z - 4, x + 1, y0 + 2, z - 4, 0);
  const ty = y0 + 14;
  for (let t = 5; t <= 9; t++) F(W, x + t, ty, z - 1, x + t, ty, z + 1, B.purpur);
  F(W, x + 10, ty, z - 3, x + 20, ty + 4, z + 3, B.purpur);
  F(W, x + 11, ty + 1, z - 2, x + 19, ty + 3, z + 2, 0);
  F(W, x + 20, ty + 1, z - 1, x + 20, ty + 3, z + 1, B.purpur);
  W.set(x + 14, ty + 3, z, B.sea_lantern);
  chest(W, ex, x + 17, ty + 1, z, 'end_ship');
  F(W, x + 10, ty + 1, z - 1, x + 10, ty + 2, z + 1, 0);
}

export const STRUCTS = {
  village: { dim: 'overworld', cell: 24, chance: 0.75, R: 50, salt: 101, land: ['plains', 'desert', 'savanna', 'taiga', 'snowy_plains'], mobs: [['villager', 6], ['iron_golem', 1]] },
  temple: { dim: 'overworld', cell: 20, chance: 0.6, R: 14, salt: 102, land: ['desert'] },
  dungeon: { dim: 'overworld', cell: 4, chance: 0.5, R: 6, salt: 103, any: true },
  mineshaft: { dim: 'overworld', cell: 12, chance: 0.5, R: 30, salt: 104, any: true },
  mansion: { dim: 'overworld', cell: 28, chance: 0.7, R: 18, salt: 105, land: ['dark_forest'], mobs: [['pillager', 4], ['allay', 2]] },
  monument: { dim: 'overworld', cell: 24, chance: 0.8, R: 14, salt: 106, land: ['deep_ocean'], mobs: [['drowned', 4]] },
  ancient: { dim: 'overworld', cell: 22, chance: 0.6, R: 22, salt: 107, any: true, mobs: [['warden', 1]] },
  fortress: { dim: 'nether', cell: 12, chance: 0.9, R: 34, salt: 201, any: true, mobs: [['blaze', 2], ['wither_skeleton', 4]] },
  bastion: { dim: 'nether', cell: 14, chance: 0.8, R: 17, salt: 202, any: true, mobs: [['piglin', 6], ['hoglin', 2]] },
  endcity: { dim: 'end', cell: 7, chance: 0.7, R: 22, salt: 301, any: true, mobs: [['shulker', 3]] },
};

let BIOME_NAMES = ['plains', 'forest', 'dark_forest', 'birch_forest', 'jungle', 'desert', 'savanna', 'taiga', 'snowy_plains', 'mountains', 'swamp', 'mushroom_fields', 'ocean', 'deep_ocean', 'beach', 'river', 'badlands'];

function originsFor(type, dim, seed, col, minx, minz, maxx, maxz) {
  const cfg = STRUCTS[type];
  if (cfg.dim !== dim) return [];
  const S = cfg.cell * 16, R = cfg.R, out = [];
  for (let a = Math.floor((minx - R) / S); a <= Math.floor((maxx + R) / S); a++) {
    for (let b = Math.floor((minz - R) / S); b <= Math.floor((maxz + R) / S); b++) {
      const rng = mulberry32(hash3(seed, a, b, cfg.salt));
      if (rng() > cfg.chance) continue;
      const span = Math.max(1, S - 2 * R - 2);
      const x = a * S + R + 1 + Math.floor(rng() * span);
      const z = b * S + R + 1 + Math.floor(rng() * span);
      if (x + R < minx || x - R > maxx || z + R < minz || z - R > maxz) continue;
      const c = col(x, z);
      let y = c.h;
      if (dim === 'overworld') {
        if (cfg.land) {
          const bn = BIOME_NAMES[c.b];
          if (!cfg.land.includes(bn)) continue;
          if (type === 'village' && y <= SEA + 1) continue;
          if (type === 'temple' && y <= SEA + 1) continue;
        }
        if (type === 'dungeon') y = 10 + Math.floor(rng() * 28);
        if (type === 'mineshaft') y = 14 + Math.floor(rng() * 22);
        if (type === 'ancient') y = 8 + Math.floor(rng() * 4);
        if (type === 'mansion' && y <= SEA + 1) continue;
        if (type === 'monument') y = c.h;
      } else if (dim === 'nether') {
        y = type === 'fortress' ? 46 + Math.floor(rng() * 10) : 50;
      } else if (dim === 'end') {
        if (c.h < 0 || Math.hypot(x, z) < 160) continue;
        if (col(x - 6, z - 6).h < 0 || col(x + 6, z + 6).h < 0 || col(x + 6, z - 6).h < 0 || col(x - 6, z + 6).h < 0) continue;
      }
      out.push({ type, x, y, z, key: `${type}:${x},${z}`, mobs: cfg.mobs || [] });
    }
  }
  return out;
}

export function findStructures(dim, seed, col, minx, minz, maxx, maxz) {
  let out = [];
  for (const t of Object.keys(STRUCTS)) out = out.concat(originsFor(t, dim, seed, col, minx, minz, maxx, maxz));
  if (dim === 'overworld') {
    for (const s of strongholds(seed)) {
      if (s.x > minx - 14 && s.x < maxx + 14 && s.z > minz - 14 && s.z < maxz + 14) {
        out.push({ type: 'stronghold', x: s.x, y: STRONGHOLD_Y, z: s.z, key: `stronghold:${s.x},${s.z}`, mobs: [] });
      }
    }
  }
  return out;
}

export function placeStructures({ dim, seed, cx, cz, W, col, extras }) {
  const ox = cx * 16, oz = cz * 16;
  for (const s of findStructures(dim, seed, col, ox, oz, ox + 15, oz + 15)) {
    switch (s.type) {
      case 'village': buildVillage(W, extras, seed, s.x, s.z, Math.max(SEA + 1, col(s.x, s.z).h), col); break;
      case 'temple': buildTemple(W, extras, seed, s.x, s.z, s.y); break;
      case 'dungeon': buildDungeon(W, extras, seed, s.x, s.z, s.y); break;
      case 'mineshaft': buildMineshaft(W, extras, seed, s.x, s.y, s.z); break;
      case 'mansion': buildMansion(W, extras, seed, s.x, s.z, s.y); break;
      case 'monument': buildMonument(W, extras, seed, s.x, s.z, s.y); break;
      case 'ancient': buildAncient(W, extras, seed, s.x, s.z, s.y); break;
      case 'stronghold': buildStronghold(W, extras, seed, s.x, s.z); break;
      case 'fortress': buildFortress(W, extras, seed, s.x, s.y, s.z); break;
      case 'bastion': buildBastion(W, extras, seed, s.x, s.y, s.z); break;
      case 'endcity': buildEndCity(W, extras, seed, s.x, s.z, col(s.x, s.z).h); break;
      default: break;
    }
  }
}
