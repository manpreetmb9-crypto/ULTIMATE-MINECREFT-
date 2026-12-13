// Quest / achievement / stage progression system (pure logic)
export const STAGES = [
  { n: 1, name: 'Start', desc: 'World creation, wood, tools, shelter and food' },
  { n: 2, name: 'Progress', desc: 'Mining, ores, farming, animals, villages' },
  { n: 3, name: 'Adventure', desc: 'Caves, dungeons, mobs and the Nether' },
  { n: 4, name: 'Boss Fight', desc: 'Stronghold, End Portal and the Ender Dragon' },
  { n: 5, name: 'End Game', desc: 'Elytra, End Cities, Wither, Beacon and mega bases' },
];

const has = (c, k, n = 1) => c.has(k, n);
const logCount = (c) => ['log', 'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_log'].reduce((a, k) => a + c.count(k), 0);
const Q = (id, stage, title, desc, check, xp = 10, items = [], ach = false) => ({ id, stage, title, desc, check, xp, items, ach });

export const QUESTS = [
  Q('wood', 1, 'Getting Wood', 'Punch a tree and collect 3 logs', (c) => c.s.logs >= 3 || logCount(c) >= 3, 5, [['apple', 2]]),
  Q('table', 1, 'Crafting Table', 'Craft a crafting table (Q or inventory)', (c) => c.s.crafted_table > 0 || has(c, 'table'), 5),
  Q('wpick', 1, 'Wooden Tools', 'Craft a wooden pickaxe', (c) => c.s.crafted_wooden_pickaxe > 0, 10),
  Q('stone', 1, 'Stone Age', 'Mine 8 cobblestone', (c) => c.s.cobble >= 8, 10, [['bread', 3]]),
  Q('furnace', 1, 'Hot Topic', 'Craft a furnace', (c) => c.s.crafted_furnace > 0, 10),
  Q('food', 1, 'Food Collector', 'Eat something', (c) => c.s.ate > 0, 5),
  Q('bed', 1, 'Sweet Dreams', 'Craft a bed and sleep through the night', (c) => c.f.has('slept'), 15, [['torch', 8]]),
  Q('house', 1, 'Home Sweet Home', 'Place 60 blocks to build a shelter', (c) => c.s.placed >= 60, 15),
  Q('coal', 2, 'Coal Miner', 'Collect coal', (c) => c.s.coal > 0, 10),
  Q('iron', 2, 'Acquire Hardware', 'Smelt an iron ingot', (c) => c.s.smelted_iron_ingot > 0 || has(c, 'iron_ingot'), 15),
  Q('ipick', 2, 'Iron Tools', 'Craft an iron pickaxe', (c) => c.s.crafted_iron_pickaxe > 0, 20),
  Q('farm', 2, 'Farmer', 'Harvest 3 crops', (c) => c.s.harvest >= 3, 15, [['bread', 4]]),
  Q('breed', 2, 'The Parrots and the Bats', 'Breed two animals', (c) => c.s.bred > 0, 20),
  Q('village', 2, 'Village Explorer', 'Find a village', (c) => c.f.has('found_village'), 20, [['emerald', 3]]),
  Q('trade', 2, 'What a Deal!', 'Trade with a villager', (c) => c.s.traded > 0, 20),
  Q('diamond', 2, 'DIAMONDS!', 'Collect a diamond', (c) => c.s.diamond > 0 || has(c, 'diamond'), 30),
  Q('kills', 3, 'Monster Hunter', 'Defeat 5 hostile mobs', (c) => c.s.hostile_kills >= 5, 25),
  Q('dungeon', 3, 'Dungeon Delver', 'Find a dungeon or mineshaft', (c) => c.f.has('found_dungeon') || c.f.has('found_mineshaft'), 25),
  Q('portal', 3, 'We Need to Go Deeper', 'Light a Nether Portal (obsidian + flint & steel)', (c) => c.f.has('portal_lit'), 40),
  Q('nether', 3, 'Into the Nether', 'Enter the Nether', (c) => c.f.has('in_nether'), 40),
  Q('fortress', 3, 'A Terrible Fortress', 'Find a Nether Fortress', (c) => c.f.has('found_fortress'), 40),
  Q('blaze', 3, 'Into Fire', 'Collect a Blaze Rod', (c) => has(c, 'blaze_rod') || c.s.blaze_rod > 0, 50),
  Q('wart', 3, 'Wart Collector', 'Collect Nether Wart', (c) => has(c, 'nether_wart') || c.s.nether_wart > 0, 30),
  Q('bastion', 3, 'Those Were the Days', 'Explore a Bastion Remnant', (c) => c.f.has('found_bastion'), 40),
  Q('barter', 3, 'Piglin Trader', 'Barter gold with a Piglin', (c) => c.s.bartered > 0, 30),
  Q('debris', 3, 'Hidden in the Depths', 'Mine Ancient Debris', (c) => c.s.ancient_debris > 0, 50),
  Q('netherite', 3, 'Cover Me in Debris', 'Craft a Netherite Ingot', (c) => c.s.crafted_netherite_ingot > 0 || has(c, 'netherite_ingot'), 80),
  Q('pearls', 4, 'Pearl Collector', 'Collect 12 Ender Pearls', (c) => c.count('ender_pearl') + c.count('eye_of_ender') >= 12 || c.s.pearls >= 12, 60),
  Q('eye', 4, 'Eye Spy', 'Craft an Eye of Ender', (c) => c.s.crafted_eye_of_ender > 0, 40),
  Q('stronghold', 4, 'Stronghold Found', 'Locate a Stronghold', (c) => c.f.has('found_stronghold'), 60),
  Q('endportal', 4, 'The End?', 'Activate the End Portal', (c) => c.f.has('portal_end'), 80),
  Q('end', 4, 'Enter the End', 'Travel to The End', (c) => c.f.has('in_end'), 80),
  Q('crystals', 4, 'Crystal Breaker', 'Destroy 3 End Crystals', (c) => c.s.crystals >= 3, 60),
  Q('dragon', 4, 'Free the End', 'Defeat the Ender Dragon', (c) => c.f.has('dragon_killed'), 500, [['golden_apple', 3], ['emerald', 10]]),
  Q('egg', 4, 'The Next Generation', 'Obtain the Dragon Egg', (c) => has(c, 'dragon_egg') || c.f.has('egg'), 100),
  Q('gateway', 5, 'Remote Getaway', 'Use an End Gateway', (c) => c.f.has('gateway'), 80),
  Q('endcity', 5, 'The City at the End of the Game', 'Find an End City', (c) => c.f.has('found_endcity'), 100),
  Q('elytra', 5, "Sky's the Limit", 'Obtain Elytra', (c) => has(c, 'elytra') || c.f.has('elytra_got'), 120),
  Q('shell', 5, 'Shulker Shell', 'Collect a Shulker Shell', (c) => has(c, 'shulker_shell') || c.s.shulker_shell > 0, 80),
  Q('wither', 5, 'Withering Heights', 'Defeat the Wither', (c) => c.f.has('wither_killed'), 300),
  Q('beacon', 5, 'Bring Home the Beacon', 'Build a Beacon on a pyramid', (c) => c.f.has('beacon_built'), 150),
  Q('monument', 5, 'Ocean Monument', 'Explore an Ocean Monument', (c) => c.f.has('found_monument'), 100),
  Q('mansion', 5, 'Woodland Mansion', 'Explore a Woodland Mansion', (c) => c.f.has('found_mansion'), 100),
  Q('ancient', 5, 'Ancient City', 'Explore an Ancient City', (c) => c.f.has('found_ancient'), 100),
  Q('redstone', 5, 'Redstone Machine', 'Power a Redstone Lamp or Piston', (c) => c.f.has('redstone_powered'), 80),
  Q('auto', 5, 'Automatic Farm', 'Place a Hopper and a Piston/Dropper', (c) => c.s.placed_hopper > 0 && (c.s.placed_piston > 0 || c.s.placed_dropper > 0), 80),
  Q('mega', 5, 'Mega Base', 'Place 1500 blocks', (c) => c.s.placed >= 1500, 150),
  Q('explore', 5, 'Complete World Exploration', 'Visit 12 different biomes', (c) => c.s.biomes_seen >= 12, 200),
  // achievements (not shown in tracker)
  Q('a_sprint', 0, 'Marathon', 'Travel 2000 blocks', (c) => c.s.distance >= 2000, 20, [], true),
  Q('a_fish', 0, 'Fisherman', 'Catch a fish', (c) => c.s.fished > 0, 15, [], true),
  Q('a_tnt', 0, 'Boom!', 'Detonate TNT', (c) => c.s.tnt > 0, 10, [], true),
  Q('a_boat', 0, 'Sailor', 'Ride a boat', (c) => c.s.boat > 0, 15, [], true),
  Q('a_cart', 0, 'Rail Baron', 'Ride a minecart', (c) => c.s.cart > 0, 15, [], true),
  Q('a_horse', 0, 'Rider', 'Ride a horse or donkey', (c) => c.s.horse > 0, 15, [], true),
  Q('a_enchant', 0, 'Enchanter', 'Enchant an item', (c) => c.s.enchanted > 0, 20, [], true),
  Q('a_potion', 0, 'Local Brewery', 'Brew a potion', (c) => c.s.brewed > 0, 20, [], true),
  Q('a_golem', 0, 'Iron Guardian', 'See an Iron Golem fight', (c) => c.s.golem_kills > 0, 20, [], true),
  Q('a_warden', 0, 'Quiet Please', 'Meet a Warden', (c) => c.s.warden_seen > 0, 30, [], true),
  Q('a_raid', 0, 'Hero of the Village', 'Defeat a village raid', (c) => c.f.has('raid_won'), 100, [['emerald', 12]], true),
  Q('a_level', 0, 'Experienced', 'Reach XP level 30', (c) => c.level >= 30, 50, [], true),
  Q('a_tame', 0, "Man's Best Friend", 'Tame a wolf', (c) => c.s.tamed > 0, 20, [], true),
  Q('a_elytra', 0, 'Soaring', 'Glide with Elytra', (c) => c.f.has('elytra_flown'), 40, [], true),
];

export class Quests {
  constructor() { this.done = new Set(); }
  update(ctx) {
    const out = [];
    for (const q of QUESTS) {
      if (this.done.has(q.id)) continue;
      let ok = false;
      try { ok = q.check(ctx); } catch { ok = false; }
      if (ok) { this.done.add(q.id); out.push(q); }
    }
    return out;
  }
  stage() {
    for (let s = 1; s <= 5; s++) if (QUESTS.some((q) => q.stage === s && !this.done.has(q.id))) return s;
    return 5;
  }
  stageProgress(s) {
    const l = QUESTS.filter((q) => q.stage === s);
    return [l.filter((q) => this.done.has(q.id)).length, l.length];
  }
  active(n = 4) {
    const s = this.stage();
    return QUESTS.filter((q) => q.stage === s && !this.done.has(q.id)).slice(0, n);
  }
  total() { return [this.done.size, QUESTS.length]; }
  toJSON() { return [...this.done]; }
  fromJSON(a) { this.done = new Set(a || []); }
}
