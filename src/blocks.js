// Block + item registry. Pure data (no DOM) so it also runs in Node tests and workers.
export const TILE_SPECS = {};
export const BLOCKS = [];
export const B = {};
export const ITEMS = {};
const NOISE = 16;

function tile(spec, name) {
  if (typeof spec === 'string') spec = [spec, '', '#000'];
  TILE_SPECS[name] = { c: spec[0], p: spec[1] || '', a: spec[2] || '#000', n: spec[3] ?? NOISE };
  return name;
}

export function blk(key, name, spec, o = {}) {
  const id = BLOCKS.length;
  let tex;
  if (spec && !Array.isArray(spec) && typeof spec === 'object') {
    tex = {
      top: tile(spec.top || spec.side, key + '_top'),
      side: tile(spec.side || spec.top, key + '_side'),
      bottom: tile(spec.bottom || spec.side || spec.top, key + '_bot'),
    };
  } else {
    const t = tile(spec || '#ff00ff', key);
    tex = { top: t, side: t, bottom: t };
  }
  const d = {
    id, key, name, tex, solid: true, opaque: true, hard: 1, tool: null, tier: 0, needTool: false,
    shape: 'cube', light: 0, pass: 0, liquid: false, stack: 64, block: true, ...o,
  };
  BLOCKS.push(d);
  B[key] = id;
  ITEMS[key] = d;
  return d;
}

const none = { solid: false, opaque: false, shape: 'none', noItem: true };
const stoneLike = (h, tier = 0, extra = {}) => ({ hard: h, tool: 'pickaxe', tier, needTool: true, ...extra });
const wood = (h) => ({ hard: h, tool: 'axe' });
const plant = (extra = {}) => ({ solid: false, opaque: false, shape: 'cross', hard: 0, ...extra });
const flat = (extra = {}) => ({ solid: false, opaque: false, shape: 'flat', hard: 0.1, ...extra });
const trans = (extra = {}) => ({ solid: false, opaque: false, pass: 1, ...extra });

blk('air', 'Air', '#000', { ...none, hard: 0 });
blk('stone', 'Stone', ['#7d7d7d', '', '#000', 14], { ...stoneLike(1.5), drop: 'cobble' });
blk('grass', 'Grass Block', { top: ['#a9a9a9', '', '#000', 22], side: ['#866043', 'fringe', '#5f9a3a'], bottom: '#866043' }, { hard: 0.6, tool: 'shovel', drop: 'dirt', tint: 'grass' });
blk('dirt', 'Dirt', '#866043', { hard: 0.5, tool: 'shovel' });
blk('cobble', 'Cobblestone', ['#6e6e6e', 'cobble', '#4a4a4a'], stoneLike(2));
blk('sand', 'Sand', ['#dbcf9b', '', '#000', 10], { hard: 0.5, tool: 'shovel', gravity: true });
blk('gravel', 'Gravel', ['#857f7b', 'cobble', '#5d5855', 24], {
  hard: 0.6, tool: 'shovel', gravity: true,
  drop: (r) => (r() < 0.12 ? [['flint', 1]] : [['gravel', 1]]),
});
blk('bedrock', 'Bedrock', ['#3b3b3b', '', '#000', 30], { hard: Infinity });

const logs = [
  ['log', 'Oak Log', '#6b5230', '#9c7e4e'],
  ['birch_log', 'Birch Log', '#d8d5c8', '#c9bf9a'],
  ['spruce_log', 'Spruce Log', '#4a3622', '#7a5a38'],
  ['jungle_log', 'Jungle Log', '#5c4a24', '#8a7a3e'],
  ['acacia_log', 'Acacia Log', '#6e6458', '#b0683e'],
  ['dark_log', 'Dark Oak Log', '#2f2216', '#4a3520'],
  ['crimson_stem', 'Crimson Stem', '#6b2740', '#8a3a58'],
  ['warped_stem', 'Warped Stem', '#2a5a62', '#2f8a7a'],
  ['mushroom_stem', 'Mushroom Stem', '#d9d3c4', '#cfc8b4'],
];
for (const [k, n, side, top] of logs) {
  blk(k, n, {
    top: [top, 'logtop', side],
    side: [side, k === 'birch_log' ? 'birchside' : 'logside', '#00000040'],
    bottom: [top, 'logtop', side],
  }, wood(2));
}

blk('leaves', 'Oak Leaves', ['#9a9a9a', 'leaves'], {
  opaque: false, hard: 0.2, tint: 'foliage', tintAll: true,
  drop: (r) => {
    const o = [];
    if (r() < 0.06) o.push(['sapling', 1]);
    if (r() < 0.04) o.push(['stick', 1 + Math.floor(r() * 2)]);
    if (r() < 0.015) o.push(['apple', 1]);
    return o;
  },
});
blk('birch_leaves', 'Birch Leaves', ['#8fbf5a', 'leaves'], { opaque: false, hard: 0.2, drop: 'sapling' });
blk('spruce_leaves', 'Spruce Leaves', ['#3d6b3e', 'leaves'], { opaque: false, hard: 0.2, drop: 'sapling' });
blk('planks', 'Wooden Planks', ['#b8935a', 'planks', '#8a6a3a'], wood(2));
blk('glass', 'Glass', ['#bfe6f0', 'glass'], { opaque: false, hard: 0.3, drop: null });
blk('bricks', 'Bricks', ['#9a5646', 'bricks', '#c8c0b0'], stoneLike(2));
blk('stonebrick', 'Stone Bricks', ['#7a7a7a', 'bricks', '#555'], stoneLike(1.5));
blk('wool', 'White Wool', ['#ececec', '', '#000', 8], { hard: 0.8 });
blk('clay', 'Clay', ['#a0a6b4', '', '#000', 8], { hard: 0.6, tool: 'shovel' });
blk('snow', 'Snow Block', ['#f6fbff', '', '#000', 5], { hard: 0.2, tool: 'shovel' });
blk('ice', 'Ice', ['#9cc4f5', 'glass', '#d8ecff'], { opaque: false, pass: 1, hard: 0.5, tool: 'pickaxe', drop: null, slip: true });
blk('obsidian', 'Obsidian', ['#1a1030', '', '#000', 12], stoneLike(50, 3));
blk('torch', 'Torch', ['#000', 'torch', '#ffb030'], plant({ light: 14, hard: 0 }));
blk('tnt', 'TNT', {
  top: ['#b0504a', 'grid', '#6a3a30'],
  side: ['#c8382f', 'tnt', '#eee'],
  bottom: ['#b0504a', 'grid', '#6a3a30'],
}, { hard: 0 });
blk('table', 'Crafting Table', {
  top: ['#b8935a', 'grid', '#5a3a1a'],
  side: ['#9a7440', 'tableside', '#5a3a1a'],
  bottom: ['#b8935a', 'planks', '#8a6a3a'],
}, { ...wood(2.5), station: 'crafting' });

const fur = (k, n, c, a, st) => blk(k, n, {
  top: ['#6e6e6e', 'cobble', '#4a4a4a'],
  side: [c, 'front', a],
  bottom: ['#6e6e6e', 'cobble', '#4a4a4a'],
}, { ...stoneLike(3.5), station: st });
fur('furnace', 'Furnace', '#777', '#222', 'furnace');
fur('blast_furnace', 'Blast Furnace', '#555a62', '#e05020', 'blast');
fur('smoker', 'Smoker', '#7a5a3a', '#e08030', 'smoker');

blk('anvil', 'Anvil', ['#3a3a40', 'anvil', '#222'], { ...stoneLike(5), station: 'anvil' });
blk('enchanting_table', 'Enchanting Table', {
  top: ['#6a1a2a', 'grid', '#5ad8d0'],
  side: ['#2a1030', 'dots', '#5ad8d0'],
  bottom: '#1a0a20',
}, { ...stoneLike(5), station: 'enchant', light: 7 });
blk('brewing_stand', 'Brewing Stand', ['#000', 'dots', '#c8b060'], plant({ station: 'brewing', hard: 0.5, solid: true }));
blk('smithing_table', 'Smithing Table', {
  top: ['#3a3a48', 'grid', '#222'],
  side: ['#5a4a3a', 'tableside', '#222'],
  bottom: '#5a4a3a',
}, { ...wood(2.5), station: 'smithing' });
blk('chest', 'Chest', {
  top: ['#a07838', 'planks', '#6a4a20'],
  side: ['#a07838', 'chest', '#3a2a10'],
  bottom: ['#a07838', 'planks', '#6a4a20'],
}, { ...wood(2.5), station: 'chest' });
blk('shulker_box', 'Shulker Box', {
  top: ['#8a5a9a', 'grid', '#6a3a7a'],
  side: ['#8a5a9a', 'chest', '#4a2a5a'],
  bottom: '#7a4a8a',
}, { hard: 2, tool: 'pickaxe', station: 'shulker', keepContents: true });

blk('coal_ore', 'Coal Ore', ['#7d7d7d', 'ore', '#1a1a1a'], { ...stoneLike(3), drop: 'coal' });
blk('copper_ore', 'Copper Ore', ['#7d7d7d', 'ore', '#c8784a'], stoneLike(3, 1));
blk('iron_ore', 'Iron Ore', ['#7d7d7d', 'ore', '#d8b090'], stoneLike(3, 1));
blk('gold_ore', 'Gold Ore', ['#7d7d7d', 'ore', '#f8dc40'], stoneLike(3, 2));
blk('redstone_ore', 'Redstone Ore', ['#7d7d7d', 'ore', '#e01010'], { ...stoneLike(3, 2), drop: ['redstone', 4, 5], light: 4 });
blk('lapis_ore', 'Lapis Lazuli Ore', ['#7d7d7d', 'ore', '#2a50c8'], { ...stoneLike(3, 1), drop: ['lapis', 4, 8] });
blk('diamond_ore', 'Diamond Ore', ['#7d7d7d', 'ore', '#58e8e0'], { ...stoneLike(3, 2), drop: 'diamond' });
blk('emerald_ore', 'Emerald Ore', ['#7d7d7d', 'ore', '#20d060'], { ...stoneLike(3, 2), drop: 'emerald' });
blk('ancient_debris', 'Ancient Debris', {
  top: ['#5a4038', 'logtop', '#3a2a24'],
  side: ['#6a4a40', 'ore', '#3a2a24'],
  bottom: '#5a4038',
}, stoneLike(30, 3));
blk('netherite_block', 'Block of Netherite', ['#3a3438', 'grid', '#2a2428'], stoneLike(50, 3));
blk('iron_block', 'Block of Iron', ['#dcdcdc', 'grid', '#aaa', 6], stoneLike(5, 1));
blk('gold_block', 'Block of Gold', ['#f8d838', 'grid', '#c8a020', 6], stoneLike(3, 2));
blk('diamond_block', 'Block of Diamond', ['#58e0d8', 'grid', '#30a8a0', 6], stoneLike(5, 2));
blk('emerald_block', 'Block of Emerald', ['#28c860', 'grid', '#188040', 6], stoneLike(5, 2));
blk('water', 'Water', ['#3a6fe0', 'water'], { ...trans({ liquid: true, noItem: true }), hard: Infinity, shape: 'cube' });
blk('lava', 'Lava', ['#e8680f', 'lava', '#ffd040'], { ...trans({ liquid: true, noItem: true }), pass: 0, opaque: true, light: 15, hard: Infinity });
blk('sandstone', 'Sandstone', {
  top: ['#dbcf9b', 'grid', '#c8bc88'],
  side: ['#d4c690', 'planks', '#c0b078'],
  bottom: '#d4c690',
}, stoneLike(0.8));
blk('red_sand', 'Red Sand', ['#b5602a', '', '#000', 10], { hard: 0.5, tool: 'shovel', gravity: true });
blk('terracotta', 'Terracotta', ['#a0583a', 'planks', '#8a4a30', 8], stoneLike(1.25));
blk('mycelium', 'Mycelium', { top: ['#7a6a80', '', '#000', 20], side: ['#866043', 'fringe', '#7a6a80'], bottom: '#866043' }, { hard: 0.6, tool: 'shovel', drop: 'dirt' });
blk('podzol', 'Podzol', { top: ['#5a4020', '', '#000', 20], side: ['#866043', 'fringe', '#5a4020'], bottom: '#866043' }, { hard: 0.5, tool: 'shovel', drop: 'dirt' });
blk('cactus', 'Cactus', ['#2f8a3a', 'cane', '#1a5a24'], { hard: 0.4, solid: true, hurt: true });
blk('pumpkin', 'Pumpkin', { top: ['#c8761a', 'logtop', '#a05a10'], side: ['#d98a20', 'cane', '#b06a10'], bottom: '#c8761a' }, wood(1));
blk('melon', 'Melon', { top: ['#6a9a2a', 'logtop', '#4a7a1a'], side: ['#7ab030', 'cane', '#3a6a10'], bottom: '#6a9a2a' }, { ...wood(1), drop: ['melon_slice', 3, 7] });
blk('mushroom_block', 'Red Mushroom Block', ['#c82828', 'dots', '#f0f0f0'], wood(0.2));
blk('netherrack', 'Netherrack', ['#7a2e2e', '', '#000', 22], stoneLike(0.4));
blk('soul_sand', 'Soul Sand', ['#5a4638', 'dots', '#2a2018', 14], { hard: 0.5, tool: 'shovel', soul: true });
blk('basalt', 'Basalt', ['#4a4a52', 'logside', '#2a2a30'], stoneLike(1.25));
blk('blackstone', 'Blackstone', ['#2c2830', 'cobble', '#1a161c'], stoneLike(1.5));
blk('glowstone', 'Glowstone', ['#e8c060', 'dots', '#fff0a0', 30], { hard: 0.3, light: 15, drop: ['glowstone_dust', 2, 4] });
blk('nether_brick', 'Nether Bricks', ['#3a1a20', 'bricks', '#220c10'], stoneLike(2));
blk('crimson_nylium', 'Crimson Nylium', { top: ['#a02a46', '', '#000', 24], side: ['#7a2e2e', 'fringe', '#a02a46'], bottom: '#7a2e2e' }, { ...stoneLike(0.4), drop: 'netherrack' });
blk('warped_nylium', 'Warped Nylium', { top: ['#1a8a7a', '', '#000', 24], side: ['#7a2e2e', 'fringe', '#1a8a7a'], bottom: '#7a2e2e' }, { ...stoneLike(0.4), drop: 'netherrack' });
blk('crimson_wart_block', 'Nether Wart Block', ['#8a1a2a', 'dots', '#b02a3a'], { hard: 1, tool: 'axe' });
blk('warped_wart_block', 'Warped Wart Block', ['#1a7a6a', 'dots', '#2aa88a'], { hard: 1, tool: 'axe' });
blk('shroomlight', 'Shroomlight', ['#f08a3a', 'dots', '#ffd080'], { hard: 1, light: 15 });
blk('end_stone', 'End Stone', ['#dcd8a0', '', '#000', 16], stoneLike(3));
blk('purpur', 'Purpur Block', ['#a878a8', 'bricks', '#8a5a8a'], stoneLike(1.5));
blk('prismarine', 'Prismarine Bricks', ['#4a9a8a', 'bricks', '#2a6a5a'], stoneLike(1.5));
blk('sea_lantern', 'Sea Lantern', ['#c8f0e8', 'grid', '#7ac8b8'], { hard: 0.3, light: 15 });
blk('sculk', 'Sculk', ['#0a2a3a', 'dots', '#20c0d0'], { hard: 0.2 });
blk('deepslate', 'Deepslate Bricks', ['#3a3a42', 'bricks', '#202026'], stoneLike(3.5));
blk('mossy_cobble', 'Mossy Cobblestone', ['#5e7a5a', 'cobble', '#3a4a38'], stoneLike(2));
blk('spawner', 'Monster Spawner', ['#1a1a2a', 'grid', '#5a6a8a'], { ...stoneLike(5), drop: null, opaque: false, spawner: true });
blk('nether_portal', 'Nether Portal', ['#7a30e0', 'portal', '#c080ff'], { ...trans({ noItem: true, light: 11 }), shape: 'cube' });
blk('end_portal', 'End Portal', ['#0a0a18', 'portal', '#40e0a0'], { ...trans({ noItem: true, light: 12 }), shape: 'cube' });
blk('end_portal_frame', 'End Portal Frame', {
  top: ['#2a5a50', 'frame', '#0a2a20'],
  side: ['#dcd8a0', 'bricks', '#2a5a50'],
  bottom: '#dcd8a0',
}, { hard: Infinity });
blk('end_portal_frame_eye', 'End Portal Frame (Eye)', {
  top: ['#2a5a50', 'eye', '#40e0a0'],
  side: ['#dcd8a0', 'bricks', '#2a5a50'],
  bottom: '#dcd8a0',
}, { hard: Infinity, noItem: true });
blk('dragon_egg', 'Dragon Egg', ['#14081c', 'dots', '#8a30c8'], { hard: 3, light: 1 });
blk('bed', 'Bed', { top: ['#c82828', 'bed', '#eee'], side: ['#8a5a30', 'planks', '#c82828'], bottom: '#8a5a30' }, { hard: 0.2, station: 'bed', shape: 'cube' });
blk('farmland', 'Farmland', { top: ['#5a3a20', 'grid', '#3a2410'], side: '#866043', bottom: '#866043' }, { hard: 0.6, tool: 'shovel', drop: 'dirt' });

export const CROPS = {
  wheat: { seed: 'wheat_seeds', color: '#c8b43a', yield: [['wheat', 1, 1], ['wheat_seeds', 0, 3]] },
  carrot: { seed: 'carrot', color: '#e07a1a', yield: [['carrot', 2, 4]] },
  potato: { seed: 'potato', color: '#c8a85a', yield: [['potato', 2, 4]] },
  pumpkin: { seed: 'pumpkin_seeds', color: '#6a9a2a', yield: [['pumpkin_seeds', 1, 2]], fruit: 'pumpkin' },
  melon: { seed: 'melon_seeds', color: '#6a9a2a', yield: [['melon_seeds', 1, 2]], fruit: 'melon' },
  nether_wart: { seed: 'nether_wart', color: '#a01830', yield: [['nether_wart', 2, 4]], on: ['soul_sand'] },
};

for (const [c, d] of Object.entries(CROPS)) {
  for (let s = 0; s < 4; s++) {
    if (c === 'nether_wart' && s > 2) continue;
    blk(`${c}_${s}`, `${c} (stage ${s})`, ['#000', 'crop:' + s, d.color], plant({
      noItem: true,
      crop: c,
      stage: s,
      maxStage: c === 'nether_wart' ? 2 : 3,
      drop: (r) => (s >= (c === 'nether_wart' ? 2 : 3)
        ? d.yield.map(([k, a, b]) => [k, a + Math.floor(r() * (b - a + 1))]).filter((x) => x[1] > 0)
        : [[d.seed, 1]]),
    }));
  }
}

blk('sugarcane', 'Sugar Cane', ['#000', 'cane2', '#7acc4a'], plant({ noItem: false }));
blk('tall_grass', 'Grass', ['#000', 'plant', '#8fc060'], plant({ tint: 'grass', tintAll: true, drop: (r) => (r() < 0.12 ? [['wheat_seeds', 1]] : []) }));
blk('flower_red', 'Poppy', ['#000', 'flower', '#d82020'], plant());
blk('flower_yellow', 'Dandelion', ['#000', 'flower', '#f0d820'], plant());
blk('dead_bush', 'Dead Bush', ['#000', 'plant', '#8a6a3a'], plant({ drop: ['stick', 0, 2] }));
blk('sapling', 'Oak Sapling', ['#000', 'plant', '#3a8a2a'], plant());
blk('brown_mushroom', 'Brown Mushroom', ['#000', 'flower', '#9a6a3a'], plant());
blk('rail', 'Rail', ['#8a7a6a', 'rail', '#5a5a5a'], flat({ rail: true }));
blk('powered_rail', 'Powered Rail', ['#8a7a6a', 'rail', '#f0c020'], flat({ rail: true, powered: true }));

// Redstone family
blk('redstone_dust', 'Redstone Dust', ['#000', 'dust', '#6a0a0a'], flat({ rs: 'dust' }));
blk('redstone_dust_on', 'Redstone Dust (on)', ['#000', 'dust', '#ff2020'], flat({ rs: 'dust', on: true, noItem: true, drop: 'redstone_dust', light: 3 }));
blk('lever', 'Lever', ['#000', 'lever', '#8a8a8a'], plant({ rs: 'lever', hard: 0.5 }));
blk('lever_on', 'Lever (on)', ['#000', 'lever', '#ff4040'], plant({ rs: 'lever', on: true, noItem: true, drop: 'lever', hard: 0.5 }));
blk('button', 'Stone Button', ['#000', 'lever', '#7d7d7d'], plant({ rs: 'button', hard: 0.5 }));
blk('button_on', 'Stone Button (on)', ['#000', 'lever', '#ff4040'], plant({ rs: 'button', on: true, noItem: true, drop: 'button', hard: 0.5 }));
blk('pressure_plate', 'Pressure Plate', ['#8a8a8a', 'plate', '#6a6a6a'], flat({ rs: 'plate' }));
blk('pressure_plate_on', 'Pressure Plate (on)', ['#8a8a8a', 'plate', '#ff4040'], flat({ rs: 'plate', on: true, noItem: true, drop: 'pressure_plate' }));
blk('redstone_lamp', 'Redstone Lamp', ['#6a4a2a', 'dots', '#a07a4a'], { hard: 0.3, rs: 'lamp' });
blk('redstone_lamp_on', 'Redstone Lamp (on)', ['#f8d080', 'dots', '#fff0b0'], { hard: 0.3, rs: 'lamp', on: true, light: 15, noItem: true, drop: 'redstone_lamp' });

const dirBlock = (k, n, a, extra = {}) => blk(k, n, {
  top: ['#6e6e6e', 'cobble', '#4a4a4a'],
  side: ['#6e6e6e', 'front', a],
  bottom: ['#6e6e6e', 'cobble', '#4a4a4a'],
}, { ...stoneLike(3.5), directional: true, ...extra });

blk('piston', 'Piston', { top: ['#b8935a', 'planks', '#8a6a3a'], side: ['#8a8a8a', 'cobble', '#b8935a'], bottom: '#6e6e6e' }, { ...stoneLike(1.5), rs: 'piston', directional: true });
blk('sticky_piston', 'Sticky Piston', { top: ['#6aa84a', 'dots', '#4a8a2a'], side: ['#8a8a8a', 'cobble', '#b8935a'], bottom: '#6e6e6e' }, { ...stoneLike(1.5), rs: 'piston', sticky: true, directional: true });
dirBlock('observer', 'Observer', '#222', { rs: 'observer' });
dirBlock('dispenser', 'Dispenser', '#222', { rs: 'dispenser', station: 'dispenser' });
dirBlock('dropper', 'Dropper', '#444', { rs: 'dropper', station: 'dispenser' });
blk('hopper', 'Hopper', ['#3a3a40', 'anvil', '#222'], { ...stoneLike(3), rs: 'hopper', station: 'hopper', opaque: false });
blk('repeater', 'Redstone Repeater', ['#9a9a9a', 'plate', '#c82828'], flat({ rs: 'repeater', directional: true }));
blk('comparator', 'Redstone Comparator', ['#9a9a9a', 'plate', '#e8a0a0'], flat({ rs: 'repeater', directional: true }));
blk('piston_head', 'Piston Head', ['#b8935a', 'planks', '#8a6a3a'], { hard: 0.5, noItem: true, drop: null });
blk('door', 'Door', ['#b8935a', 'door', '#5a3a1a'], { ...wood(3), rs: 'door', opaque: false });
blk('door_open', 'Door (open)', ['#b8935a', 'door', '#5a3a1a'], { ...plant({ rs: 'door', on: true, noItem: true, drop: 'door', hard: 3, tool: 'axe' }) });
blk('beacon', 'Beacon', ['#6ae0e0', 'frame', '#101820'], { hard: 3, light: 15, opaque: false });
blk('wither_skull', 'Wither Skeleton Skull', ['#2a2a2a', 'dots', '#555'], { hard: 1, opaque: false });
blk('end_gateway', 'End Gateway', ['#0a0a18', 'portal', '#c080ff'], { ...trans({ noItem: true, light: 12 }), shape: 'cube' });

export const BID_COUNT = BLOCKS.length;

// ---------------- ITEMS ----------------
export function itm(key, name, icon, o = {}) {
  ITEMS[key] = { key, name, icon, stack: 64, block: false, ...o };
}
const mat = (k, n, kind, c) => itm(k, n, [kind, c]);
mat('stick', 'Stick', 'stick', '#9a7a42');
mat('coal', 'Coal', 'gem', '#2a2a2a');
mat('charcoal', 'Charcoal', 'gem', '#4a3a2a');
mat('copper_ingot', 'Copper Ingot', 'ingot', '#d8784a');
mat('iron_ingot', 'Iron Ingot', 'ingot', '#e0e0e0');
mat('gold_ingot', 'Gold Ingot', 'ingot', '#f8d838');
mat('diamond', 'Diamond', 'gem', '#58f0e8');
mat('emerald', 'Emerald', 'gem', '#28d868');
mat('redstone', 'Redstone Dust', 'dust', '#e01818');
mat('lapis', 'Lapis Lazuli', 'dust', '#2a58d8');
mat('netherite_scrap', 'Netherite Scrap', 'ingot', '#7a5a4a');
mat('netherite_ingot', 'Netherite Ingot', 'ingot', '#4a3f45');
mat('flint', 'Flint', 'gem', '#4a4a4a');
mat('string', 'String', 'stick', '#f0f0f0');
mat('feather', 'Feather', 'stick', '#f4f4f4');
mat('leather', 'Leather', 'blob', '#a0602e');
mat('bone', 'Bone', 'stick', '#eae6d8');
mat('bone_meal', 'Bone Meal', 'dust', '#f4f4f0');
mat('gunpowder', 'Gunpowder', 'dust', '#7a7a7a');
mat('slimeball', 'Slimeball', 'blob', '#6ad84a');
itm('ender_pearl', 'Ender Pearl', ['orb', '#1a6a5a'], { stack: 16 });
itm('eye_of_ender', 'Eye of Ender', ['orb', '#40e0a0']);
mat('blaze_rod', 'Blaze Rod', 'stick', '#f0a010');
mat('blaze_powder', 'Blaze Powder', 'dust', '#f8b020');
mat('glowstone_dust', 'Glowstone Dust', 'dust', '#f0d070');
mat('shulker_shell', 'Shulker Shell', 'blob', '#9a5aaa');
mat('nether_star', 'Nether Star', 'gem', '#f8f8ff');
mat('spider_eye', 'Spider Eye', 'blob', '#8a1a2a');
mat('sugar', 'Sugar', 'dust', '#fafafa');
mat('paper', 'Paper', 'book', '#f0f0e0');
mat('book', 'Book', 'book', '#8a5a2a');
mat('egg', 'Egg', 'orb', '#f0e8d0');
mat('wither_skull_item', 'Wither Skull', 'gem', '#333');
mat('wheat', 'Wheat', 'stick', '#d8c050');
mat('wheat_seeds', 'Wheat Seeds', 'dust', '#6a9a2a');
mat('pumpkin_seeds', 'Pumpkin Seeds', 'dust', '#d8c8a0');
mat('melon_seeds', 'Melon Seeds', 'dust', '#2a2a2a');
itm('nether_wart', 'Nether Wart', ['blob', '#a01830']);
itm('elytra', 'Elytra', ['wing', '#8a8a98'], { stack: 1, armor: { slot: 1, pts: 0 }, dur: 432, elytra: true });
itm('bucket', 'Bucket', ['bucket', '#c8c8c8'], { stack: 16 });
itm('water_bucket', 'Water Bucket', ['bucket', '#3a6fe0'], { stack: 1, places: 'water', returns: 'bucket' });
itm('lava_bucket', 'Lava Bucket', ['bucket', '#e8680f'], { stack: 1, places: 'lava', returns: 'bucket' });
itm('fishing_rod', 'Fishing Rod', ['rod', '#9a7a42'], { stack: 1, dur: 64 });
itm('flint_and_steel', 'Flint and Steel', ['tool:flint', '#aaa'], { stack: 1, dur: 64 });
itm('shears', 'Shears', ['tool:shears', '#ddd'], { stack: 1, dur: 238 });
itm('boat', 'Boat', ['boat', '#a07838'], { stack: 1 });
itm('minecart', 'Minecart', ['cart', '#aaa'], { stack: 1 });
itm('saddle', 'Saddle', ['blob', '#6a4a2a'], { stack: 1 });
itm('glass_bottle', 'Glass Bottle', ['bottle', '#c8e8f0']);

for (const [k, n, c] of [
  ['potion_water', 'Water Bottle', '#3a6fe0'],
  ['potion_awkward', 'Awkward Potion', '#6a7aa0'],
  ['potion_healing', 'Potion of Healing', '#e82a3a'],
  ['potion_swiftness', 'Potion of Swiftness', '#7ad8f0'],
  ['potion_strength', 'Potion of Strength', '#c8481a'],
  ['potion_fire', 'Potion of Fire Resistance', '#f09a20'],
]) {
  itm(k, n, ['bottle', c], { stack: 1, potion: k.slice(7), returns: 'glass_bottle' });
}

const food = (k, n, c, h, s, kind = 'food', extra = {}) => itm(k, n, [kind, c], { food: { h, s }, ...extra });
food('apple', 'Apple', '#d82a2a', 4, 2.4);
food('bread', 'Bread', '#c8943a', 5, 6);
food('carrot', 'Carrot', '#e07a1a', 3, 3.6, 'food', { plants: 'carrot_0' });
food('potato', 'Potato', '#c8a85a', 1, 0.6, 'food', { plants: 'potato_0' });
food('baked_potato', 'Baked Potato', '#a87a3a', 5, 6);
food('beef', 'Raw Beef', '#c0403a', 3, 1.8);
food('cooked_beef', 'Steak', '#6a3a1a', 8, 12.8);
food('porkchop', 'Raw Porkchop', '#e8908a', 3, 1.8);
food('cooked_porkchop', 'Cooked Porkchop', '#a8643a', 8, 12.8);
food('chicken', 'Raw Chicken', '#e8c8b8', 2, 1.2);
food('cooked_chicken', 'Cooked Chicken', '#b8844a', 6, 7.2);
food('mutton', 'Raw Mutton', '#b8504a', 2, 1.2);
food('cooked_mutton', 'Cooked Mutton', '#7a4a2a', 6, 9.6);
food('rotten_flesh', 'Rotten Flesh', '#6a7a3a', 4, 0.8);
food('fish', 'Raw Fish', '#7aa8c8', 2, 0.4);
food('cooked_fish', 'Cooked Fish', '#b8884a', 5, 6);
food('melon_slice', 'Melon Slice', '#d83a4a', 2, 1.2);
food('golden_apple', 'Golden Apple', '#f8d838', 4, 9.6, 'food', { heal: 8 });
itm('sugarcane_item', 'Sugar Cane', ['stick', '#7acc4a']);
ITEMS.sugarcane.name = 'Sugar Cane';
itm('wheat_dummy', 'x', ['gem', '#000'], { noItem: true });
ITEMS.wheat_seeds.plants = 'wheat_0';
ITEMS.pumpkin_seeds.plants = 'pumpkin_0';
ITEMS.melon_seeds.plants = 'melon_0';
ITEMS.nether_wart.plants = 'nether_wart_0';
ITEMS.sapling.plants = null;

export const TIERS = {
  wooden: { tier: 0, speed: 2, dmg: 4, dur: 59, color: '#b8935a', repair: 'planks' },
  stone: { tier: 1, speed: 4, dmg: 5, dur: 131, color: '#8a8a8a', repair: 'cobble' },
  iron: { tier: 2, speed: 6, dmg: 6, dur: 250, color: '#e0e0e0', repair: 'iron_ingot' },
  golden: { tier: 0, speed: 12, dmg: 4, dur: 32, color: '#f8d838', repair: 'gold_ingot' },
  diamond: { tier: 3, speed: 8, dmg: 7, dur: 1561, color: '#58f0e8', repair: 'diamond' },
  netherite: { tier: 4, speed: 9, dmg: 8, dur: 2031, color: '#4a3f45', repair: 'netherite_ingot' },
};
const TOOLS = { pickaxe: -2, axe: -1, shovel: -2.5, sword: 0, hoe: 0 };
for (const [m, t] of Object.entries(TIERS)) {
  for (const [k, dm] of Object.entries(TOOLS)) {
    itm(`${m}_${k}`, `${m[0].toUpperCase() + m.slice(1)} ${k[0].toUpperCase() + k.slice(1)}`, [`tool:${k}`, t.color], {
      stack: 1, tool: k, tier: t.tier, speed: t.speed,
      dmg: Math.max(1, t.dmg + dm + (k === 'hoe' ? -t.dmg + 1 : 0)), dur: t.dur, material: m, repair: t.repair,
    });
  }
}

export const ARMOR_MATS = {
  leather: { pts: [1, 3, 2, 1], dur: 55, color: '#a0602e', repair: 'leather' },
  iron: { pts: [2, 6, 5, 2], dur: 165, color: '#e0e0e0', repair: 'iron_ingot' },
  golden: { pts: [2, 5, 3, 1], dur: 77, color: '#f8d838', repair: 'gold_ingot' },
  diamond: { pts: [3, 8, 6, 3], dur: 363, color: '#58f0e8', repair: 'diamond' },
  netherite: { pts: [3, 8, 6, 3], dur: 407, color: '#4a3f45', repair: 'netherite_ingot' },
};
export const ARMOR_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'];
for (const [m, a] of Object.entries(ARMOR_MATS)) {
  ARMOR_SLOTS.forEach((s, i) => itm(
    `${m}_${s}`,
    `${m[0].toUpperCase() + m.slice(1)} ${s[0].toUpperCase() + s.slice(1)}`,
    [`armor:${s}`, a.color],
    { stack: 1, armor: { slot: i, pts: a.pts[i] }, dur: (a.dur * [0.6, 1, 0.9, 0.8][i]) | 0, material: m, repair: a.repair }
  ));
}

export function def(k) { return typeof k === 'number' ? BLOCKS[k] : ITEMS[k]; }
export const isSolidId = new Uint8Array(256);
export const isOpaqueId = new Uint8Array(256);
export const lightId = new Uint8Array(256);
for (const b of BLOCKS) {
  isSolidId[b.id] = b.solid ? 1 : 0;
  isOpaqueId[b.id] = b.opaque ? 1 : 0;
  lightId[b.id] = b.light;
}

export function canHarvest(d, tool) {
  if (!d.needTool) return true;
  return !!tool && tool.tool === d.tool && tool.tier >= d.tier;
}

export function breakTime(d, tool, ench = 0) {
  if (d.hard === Infinity) return Infinity;
  if (d.hard <= 0) return 0;
  const ok = canHarvest(d, tool);
  let t = d.hard * (ok ? 1.5 : 5);
  if (tool && tool.tool === d.tool) t /= tool.speed * (1 + 0.35 * ench);
  else if (tool && tool.tool === 'sword' && d.key.includes('leaves')) t /= 4;
  return t;
}

export function dropsFor(d, rnd, tool) {
  if (d.needTool && !canHarvest(d, tool)) return [];
  const dr = d.drop;
  if (dr === null) return [];
  if (typeof dr === 'function') return dr(rnd);
  if (dr === undefined) return [[d.key, 1]];
  if (typeof dr === 'string') return [[dr, 1]];
  const [k, a, b] = dr;
  const n = a + Math.floor(rnd() * (b - a + 1));
  return n > 0 ? [[k, n]] : [];
}
