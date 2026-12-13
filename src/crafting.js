// Recipe database, smelting, brewing, enchanting, anvil, smithing, trades
import { B, ITEMS, BLOCKS, TIERS, ARMOR_MATS, ARMOR_SLOTS, itm } from './blocks.js';
import { mk, wear } from './inventory.js';

itm('brick', 'Brick', ['ingot', '#a8523f']);
ITEMS.redstone.places = 'redstone_dust';
ITEMS.redstone_dust.noItem = true;
BLOCKS[B.redstone_dust].drop = 'redstone';
BLOCKS[B.redstone_dust_on].drop = 'redstone';
ITEMS.sugarcane_item && (ITEMS.sugarcane_item.noItem = true);

export const RECIPES = [];
const LOGS = ['log', 'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_log', 'crimson_stem', 'warped_stem'];

function shaped(out, n, rows, key) {
  RECIPES.push({ shaped: true, rows, key, out: [out, n], w: rows[0].length, h: rows.length });
}
function shapeless(out, n, ...ing) {
  RECIPES.push({ shaped: false, ing, out: [out, n] });
}

for (const l of LOGS) shapeless('planks', 4, l);
shaped('stick', 4, ['P', 'P'], { P: 'planks' });
shaped('table', 1, ['PP', 'PP'], { P: 'planks' });
shaped('chest', 1, ['PPP', 'P P', 'PPP'], { P: 'planks' });
shaped('furnace', 1, ['CCC', 'C C', 'CCC'], { C: 'cobble' });
shaped('torch', 4, ['C', 'S'], { C: 'coal', S: 'stick' });
shaped('torch', 4, ['C', 'S'], { C: 'charcoal', S: 'stick' });

for (const [m, t] of Object.entries({ wooden: 'planks', stone: 'cobble', iron: 'iron_ingot', golden: 'gold_ingot', diamond: 'diamond' })) {
  const K = { M: t, S: 'stick' };
  shaped(`${m}_pickaxe`, 1, ['MMM', ' S ', ' S '], K);
  shaped(`${m}_axe`, 1, ['MM', 'MS', ' S'], K);
  shaped(`${m}_shovel`, 1, ['M', 'S', 'S'], K);
  shaped(`${m}_sword`, 1, ['M', 'M', 'S'], K);
  shaped(`${m}_hoe`, 1, ['MM', ' S', ' S'], K);
}
for (const [m, mt] of Object.entries(ARMOR_MATS)) {
  if (m === 'netherite') continue;
  const K = { M: mt.repair };
  shaped(`${m}_helmet`, 1, ['MMM', 'M M'], K);
  shaped(`${m}_chestplate`, 1, ['M M', 'MMM', 'MMM'], K);
  shaped(`${m}_leggings`, 1, ['MMM', 'M M', 'M M'], K);
  shaped(`${m}_boots`, 1, ['M M', 'M M'], K);
}

shaped('bucket', 1, ['I I', ' I '], { I: 'iron_ingot' });
shaped('shears', 1, [' I', 'I '], { I: 'iron_ingot' });
shapeless('flint_and_steel', 1, 'iron_ingot', 'flint');
shaped('fishing_rod', 1, ['  S', ' ST', 'S T'], { S: 'stick', T: 'string' });
shaped('door', 3, ['PP', 'PP', 'PP'], { P: 'planks' });
shaped('glass_bottle', 3, ['G G', ' G '], { G: 'glass' });
shaped('bed', 1, ['WWW', 'PPP'], { W: 'wool', P: 'planks' });
shaped('boat', 1, ['P P', 'PPP'], { P: 'planks' });
shaped('minecart', 1, ['I I', 'III'], { I: 'iron_ingot' });
shaped('rail', 16, ['I I', 'ISI', 'I I'], { I: 'iron_ingot', S: 'stick' });
shaped('powered_rail', 6, ['G G', 'GSG', 'GRG'], { G: 'gold_ingot', S: 'stick', R: 'redstone' });
shaped('bread', 1, ['WWW'], { W: 'wheat' });
shaped('wool', 1, ['SS', 'SS'], { S: 'string' });
for (const [blk, ing] of [['iron_block', 'iron_ingot'], ['gold_block', 'gold_ingot'], ['diamond_block', 'diamond'], ['emerald_block', 'emerald'], ['netherite_block', 'netherite_ingot']]) {
  shaped(blk, 1, ['III', 'III', 'III'], { I: ing });
  shapeless(ing, 9, blk);
}
shaped('tnt', 1, ['GSG', 'SGS', 'GSG'], { G: 'gunpowder', S: 'sand' });
shaped('bricks', 1, ['BB', 'BB'], { B: 'brick' });
shaped('stonebrick', 4, ['SS', 'SS'], { S: 'stone' });
shaped('glowstone', 1, ['GG', 'GG'], { G: 'glowstone_dust' });
shapeless('lever', 1, 'stick', 'cobble');
shapeless('button', 1, 'stone');
shaped('pressure_plate', 1, ['SS'], { S: 'stone' });
shaped('redstone_lamp', 1, ['.R.', 'RGR', '.R.'.replace(/\./g, ' ')], { R: 'redstone', G: 'glowstone' });
shaped('piston', 1, ['PPP', 'CIC', 'CRC'], { P: 'planks', C: 'cobble', I: 'iron_ingot', R: 'redstone' });
shapeless('sticky_piston', 1, 'piston', 'slimeball');
shaped('observer', 1, ['CCC', 'RRI', 'CCC'], { C: 'cobble', R: 'redstone', I: 'iron_ingot' });
shaped('dispenser', 1, ['CCC', 'CRC', 'CSC'], { C: 'cobble', R: 'redstone', S: 'string' });
shaped('dropper', 1, ['CCC', 'C C', 'CRC'], { C: 'cobble', R: 'redstone' });
shaped('hopper', 1, ['I I', 'ICI', ' I '], { I: 'iron_ingot', C: 'chest' });
shaped('repeater', 1, ['T T', 'SSS'], { T: 'torch', S: 'stone' });
shaped('comparator', 1, [' T ', 'TST', 'SSS'], { T: 'torch', S: 'stone' });
shaped('enchanting_table', 1, [' B ', 'DOD', 'OOO'], { B: 'book', D: 'diamond', O: 'obsidian' });
shaped('anvil', 1, ['III', ' i ', 'iii'], { I: 'iron_block', i: 'iron_ingot' });
shaped('brewing_stand', 1, [' R ', 'CCC'], { R: 'blaze_rod', C: 'cobble' });
shaped('smithing_table', 1, ['II', 'PP', 'PP'], { I: 'iron_ingot', P: 'planks' });
shaped('blast_furnace', 1, ['III', 'IFI', 'SSS'], { I: 'iron_ingot', F: 'furnace', S: 'stone' });
shaped('smoker', 1, [' L ', 'LFL', ' L '], { L: 'log', F: 'furnace' });
shaped('shulker_box', 1, ['S', 'C', 'S'], { S: 'shulker_shell', C: 'chest' });
shaped('beacon', 1, ['GGG', 'GNG', 'OOO'], { G: 'glass', N: 'nether_star', O: 'obsidian' });
shaped('book', 1, ['PP', 'PL'].map((r) => r), { P: 'paper', L: 'leather' });
shaped('paper', 3, ['SSS'], { S: 'sugarcane' });
shapeless('sugar', 1, 'sugarcane');
shapeless('blaze_powder', 2, 'blaze_rod');
shapeless('eye_of_ender', 1, 'blaze_powder', 'ender_pearl');
shapeless('bone_meal', 3, 'bone');
shaped('golden_apple', 1, ['GGG', 'GAG', 'GGG'], { G: 'gold_ingot', A: 'apple' });
shaped('netherite_ingot', 1, ['SSS', 'SGG', 'GG '], { S: 'netherite_scrap', G: 'gold_ingot' });
shapeless('netherite_ingot', 1, 'netherite_scrap', 'netherite_scrap', 'netherite_scrap', 'netherite_scrap', 'gold_ingot', 'gold_ingot', 'gold_ingot', 'gold_ingot');
shapeless('wheat_seeds', 1, 'wheat');
shaped('sandstone', 1, ['SS', 'SS'], { S: 'sand' });
shaped('snow', 1, ['SS', 'SS'], { S: 'snowball_dummy' });
shapeless('pumpkin_seeds', 4, 'pumpkin');
shapeless('melon_seeds', 1, 'melon_slice');
shaped('melon', 1, ['MMM', 'MMM', 'MMM'], { M: 'melon_slice' });
shaped('purpur', 4, ['SS', 'SS'], { S: 'end_stone' });
shaped('nether_brick', 1, ['BB', 'BB'], { B: 'netherrack' });

export const NO_RECIPE_PLACEHOLDER = null;

function norm(grid, w) {
  let minx = 99, miny = 99, maxx = -1, maxy = -1;
  const h = grid.length / w;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x]) {
        minx = Math.min(minx, x);
        maxx = Math.max(maxx, x);
        miny = Math.min(miny, y);
        maxy = Math.max(maxy, y);
      }
    }
  }
  if (maxx < 0) return null;
  return { minx, miny, w: maxx - minx + 1, h: maxy - miny + 1 };
}

export function matchRecipe(grid, w) {
  const b = norm(grid, w);
  if (!b) return null;
  for (const r of RECIPES) {
    if (r.shaped) {
      if (r.w !== b.w || r.h !== b.h) continue;
      for (const mirror of [false, true]) {
        let ok = true;
        for (let y = 0; y < b.h && ok; y++) {
          for (let x = 0; x < b.w && ok; x++) {
            const ch = r.rows[y][mirror ? b.w - 1 - x : x];
            const want = ch === ' ' || ch === undefined ? null : r.key[ch];
            const s = grid[(b.miny + y) * w + b.minx + x];
            if ((want || null) !== (s ? s.k : null)) ok = false;
          }
        }
        if (ok) return r;
      }
    } else {
      const have = grid.filter(Boolean).map((s) => s.k);
      if (have.length !== r.ing.length) continue;
      const rest = [...r.ing];
      let ok = true;
      for (const k of have) {
        const i = rest.indexOf(k);
        if (i < 0) { ok = false; break; }
        rest.splice(i, 1);
      }
      if (ok) return r;
    }
  }
  return null;
}

export function craftOutput(grid, w) {
  const r = matchRecipe(grid, w);
  return r ? mk(r.out[0], r.out[1]) : null;
}

export function consumeCraft(grid) {
  for (let i = 0; i < grid.length; i++) {
    const s = grid[i];
    if (s) {
      s.n--;
      if (s.n <= 0) grid[i] = null;
    }
  }
}

// ---------- Smelting ----------
export const SMELT = {
  iron_ore: 'iron_ingot', gold_ore: 'gold_ingot', copper_ore: 'copper_ingot', sand: 'glass',
  cobble: 'stone', clay: 'brick', ancient_debris: 'netherite_scrap', coal_ore: 'coal',
  redstone_ore: 'redstone', lapis_ore: 'lapis', diamond_ore: 'diamond', emerald_ore: 'emerald',
  beef: 'cooked_beef', porkchop: 'cooked_porkchop', chicken: 'cooked_chicken', mutton: 'cooked_mutton',
  potato: 'baked_potato', fish: 'cooked_fish', netherrack: 'nether_brick', red_sand: 'terracotta',
  cactus: 'charcoal', sandstone: 'sand',
};
for (const l of LOGS) SMELT[l] = 'charcoal';

export const FUEL = {
  coal: 80, charcoal: 80, planks: 15, log: 15, birch_log: 15, spruce_log: 15,
  jungle_log: 15, acacia_log: 15, dark_log: 15, stick: 5, blaze_rod: 120,
  lava_bucket: 1000, table: 15, chest: 15, sapling: 5,
};
const FOODS = new Set(['beef', 'porkchop', 'chicken', 'mutton', 'potato', 'fish']);
const ORE_SET = new Set(['iron_ore', 'gold_ore', 'copper_ore', 'ancient_debris', 'coal_ore', 'redstone_ore', 'lapis_ore', 'diamond_ore', 'emerald_ore']);

export const newFurnace = (kind) => ({ type: 'furnace', kind, in: null, fuel: null, out: null, burn: 0, burnMax: 1, prog: 0 });

export function canSmelt(kind, k) {
  if (!SMELT[k]) return false;
  if (kind === 'smoker') return FOODS.has(k);
  if (kind === 'blast') return ORE_SET.has(k);
  return true;
}

export function tickFurnace(f, dt) {
  const mult = f.kind === 'furnace' ? 1 : 2, need = 10;
  let changed = false;
  const input = f.in && canSmelt(f.kind, f.in.k) ? SMELT[f.in.k] : null;
  const roomOK = input && (!f.out || (f.out.k === input && f.out.n < 64));
  if (f.burn <= 0 && roomOK && f.fuel && FUEL[f.fuel.k]) {
    f.burnMax = f.burn = FUEL[f.fuel.k];
    const fk = f.fuel.k;
    f.fuel.n--;
    if (f.fuel.n <= 0) f.fuel = null;
    if (fk === 'lava_bucket') f.fuel = mk('bucket');
    changed = true;
  }
  if (f.burn > 0) {
    f.burn -= dt;
    if (roomOK) {
      f.prog += dt * mult;
      if (f.prog >= need) {
        f.prog = 0;
        f.in.n--;
        if (f.in.n <= 0) f.in = null;
        if (f.out) f.out.n++;
        else f.out = mk(input, 1);
        changed = true;
      }
    } else f.prog = Math.max(0, f.prog - dt);
  } else f.prog = Math.max(0, f.prog - dt * 2);
  return changed;
}

// ---------- Brewing ----------
export const BREW = {
  potion_water: { nether_wart: 'potion_awkward' },
  potion_awkward: {
    sugar: 'potion_swiftness',
    blaze_powder: 'potion_strength',
    gold_ingot: 'potion_healing',
    blaze_rod: 'potion_fire',
  },
};
export function brewOutput(bottle, ing) {
  if (!bottle || !ing) return null;
  const r = BREW[bottle.k]?.[ing.k];
  return r ? mk(r, 1) : null;
}
export const POTION_EFFECTS = {
  healing: { heal: 10 },
  swiftness: { speed: 120 },
  strength: { strength: 120 },
  fire: { fire: 180 },
  water: {},
  awkward: {},
};

// ---------- Enchanting / anvil / smithing ----------
export function enchantOptions(s) {
  if (!s || s.e) return [];
  const d = ITEMS[s.k];
  let list = null;
  if (d.tool && d.tool !== 'sword' && d.tool !== 'hoe') list = [['efficiency', 'Efficiency'], ['unbreaking', 'Unbreaking']];
  else if (d.tool === 'sword') list = [['sharpness', 'Sharpness'], ['unbreaking', 'Unbreaking']];
  else if (d.armor && !d.elytra) list = [['protection', 'Protection'], ['unbreaking', 'Unbreaking']];
  else if (d.elytra) list = [['unbreaking', 'Unbreaking']];
  if (!list) return [];
  return [1, 2, 3].map((tier) => {
    const [k, name] = list[(tier + s.k.length) % list.length];
    return { tier, cost: tier, lapis: tier, key: k, lv: tier, name: `${name} ${['I', 'II', 'III'][tier - 1]}` };
  });
}

export function anvilOutput(a, b) {
  if (!a || !b) return null;
  const d = ITEMS[a.k];
  if (!d.dur) return null;
  const out = JSON.parse(JSON.stringify(a));
  if (b.k === a.k) out.d = Math.min(d.dur, a.d + b.d + Math.floor(d.dur * 0.12));
  else if (d.repair === b.k) out.d = Math.min(d.dur, a.d + Math.ceil(d.dur * 0.25));
  else return null;
  if (out.d === a.d) return null;
  return { out, cost: 1 };
}

export function smithOutput(a, b) {
  if (!a || !b || b.k !== 'netherite_ingot' || !a.k.startsWith('diamond_')) return null;
  const nk = 'netherite_' + a.k.slice(8);
  if (!ITEMS[nk]) return null;
  const ratio = a.d / ITEMS[a.k].dur;
  const out = mk(nk, 1);
  out.d = Math.max(1, Math.round(ITEMS[nk].dur * ratio));
  if (a.e) out.e = { ...a.e };
  return out;
}

export { wear };

// ---------- Trades (villagers) / bartering (piglins) ----------
const T = (give, get, uses = 8) => ({ give, get, uses, used: 0 });
export const PROFESSIONS = ['farmer', 'librarian', 'blacksmith', 'armorer', 'weaponsmith', 'cleric', 'butcher', 'cartographer'];
export const TRADES = {
  farmer: [T(['wheat', 20], ['emerald', 1]), T(['carrot', 22], ['emerald', 1]), T(['potato', 26], ['emerald', 1]), T(['emerald', 1], ['bread', 6]), T(['emerald', 1], ['apple', 4]), T(['emerald', 3], ['melon', 2])],
  librarian: [T(['paper', 24], ['emerald', 1]), T(['emerald', 1], ['book', 1]), T(['book', 4], ['emerald', 1]), T(['emerald', 5], ['enchanting_table', 1], 2), T(['emerald', 2], ['glass', 4])],
  blacksmith: [T(['coal', 15], ['emerald', 1]), T(['emerald', 4], ['iron_pickaxe', 1]), T(['iron_ingot', 4], ['emerald', 1]), T(['emerald', 8], ['diamond_pickaxe', 1], 3), T(['emerald', 6], ['anvil', 1], 2)],
  armorer: [T(['coal', 15], ['emerald', 1]), T(['emerald', 5], ['iron_helmet', 1]), T(['emerald', 9], ['iron_chestplate', 1]), T(['emerald', 14], ['diamond_chestplate', 1], 2), T(['iron_ingot', 4], ['emerald', 1])],
  weaponsmith: [T(['coal', 15], ['emerald', 1]), T(['emerald', 3], ['iron_axe', 1]), T(['emerald', 7], ['iron_sword', 1]), T(['emerald', 12], ['diamond_sword', 1], 3)],
  cleric: [T(['rotten_flesh', 32], ['emerald', 1]), T(['emerald', 1], ['redstone', 2]), T(['emerald', 1], ['lapis', 1]), T(['gold_ingot', 3], ['emerald', 1]), T(['emerald', 5], ['ender_pearl', 1], 3)],
  butcher: [T(['chicken', 14], ['emerald', 1]), T(['porkchop', 7], ['emerald', 1]), T(['emerald', 1], ['cooked_chicken', 5]), T(['emerald', 1], ['cooked_porkchop', 4]), T(['emerald', 1], ['cooked_beef', 4])],
  cartographer: [T(['paper', 24], ['emerald', 1]), T(['emerald', 1], ['paper', 4]), T(['emerald', 7], ['eye_of_ender', 1], 2), T(['emerald', 4], ['boat', 1])],
};
export const BARTER = [
  ['ender_pearl', 2, 4, 1], ['obsidian', 1, 1, 1], ['iron_ingot', 4, 9, 1],
  ['string', 8, 24, 1], ['gravel', 8, 16, 1], ['leather', 2, 4, 1], ['glowstone_dust', 5, 12, 1],
  ['netherite_scrap', 1, 1, 0.2], ['soul_sand', 2, 8, 1], ['cooked_porkchop', 1, 2, 1],
];
export function piglinBarter(rnd) {
  const tot = BARTER.reduce((a, b) => a + b[3], 0);
  let r = rnd() * tot;
  for (const [k, a, b, w] of BARTER) {
    r -= w;
    if (r <= 0) return [k, a + Math.floor(rnd() * (b - a + 1))];
  }
  return ['gravel', 8];
}
export const RECIPE_COUNT = () => RECIPES.length;
export { TIERS, ARMOR_SLOTS };
