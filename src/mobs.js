// Mobs, NPCs, vehicles, projectiles and dropped items
import * as THREE from 'three';
import { PROFESSIONS, TRADES, piglinBarter } from './crafting.js';
import { ITEMS, B } from './blocks.js';
import { BIOMES } from './dimensions.js';
import { iconURL } from './textures.js';

const geoCache = {};
const G = (w, h, d) => (geoCache[`${w},${h},${d}`] ||= new THREE.BoxGeometry(w, h, d));
const mkPart = (w, h, d, color, mats) => { const m = new THREE.MeshLambertMaterial({ color }); mats.push(m); return new THREE.Mesh(G(w, h, d), m); };
function limb(w, h, d, color, mats, x, y, z) { const p = new THREE.Group(); p.position.set(x, y, z); const m = mkPart(w, h, d, color, mats); m.position.y = -h / 2; p.add(m); return p; }
function headGrp(w, h, d, color, eye, mats, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); const m = mkPart(w, h, d, color, mats); m.position.y = h / 2; g.add(m);
  if (eye) for (const sx of [-1, 1]) { const e = mkPart(w * 0.18, h * 0.14, 0.02, eye, mats); e.position.set(sx * w * 0.24, h * 0.58, -d / 2 - 0.01); g.add(e); }
  return g;
}
const mt = (kind, o) => ({ kind, ...o });
const T = {};
const def = (k, n, cat, hp, sp, hw, h, model, o = {}) => { T[k] = { k, n, cat, hp, sp, hw, h, m: model, drops: [], xp: [0, 0], dmg: 0, ...o }; };
const biped = (s, head, body, arm, leg, eye, o = {}) => mt('biped', { s, head, body, arm, leg, eye, ...o });
const quad = (L, W, H, legH, head, c1, c2, c3, o = {}) => mt('quad', { L, W, H, legH, head, c1, c2, c3, ...o });

// passive
def('cow', 'Cow', 'passive', 10, 1.5, 0.45, 1.4, quad(1.0, 0.7, 0.7, 0.55, [0.55, 0.55, 0.5], '#4a3a2a', '#ede8e0', '#d8c8b0', { spots: '#ede8e0', hx: [[0.1, 0.2, 0.1, -0.3, 0.4, 0, '#e8e8e8'], [0.1, 0.2, 0.1, 0.3, 0.4, 0, '#e8e8e8']] }), { drops: [['leather', 0, 2], ['beef', 1, 3]], food: ['wheat'], xp: [1, 3], sound: 'cow', spawn: { dim: 'overworld', biomes: ['plains', 'forest', 'birch_forest', 'taiga', 'savanna'], w: 8, pack: [2, 4] } });
def('sheep', 'Sheep', 'passive', 8, 1.5, 0.45, 1.3, quad(0.9, 0.65, 0.65, 0.5, [0.45, 0.45, 0.5], '#eeeeee', '#d0b090', '#d8b898', { wool: '#f2f2f2' }), { drops: [['wool', 1, 1], ['mutton', 1, 2]], food: ['wheat'], xp: [1, 3], sound: 'sheep', spawn: { dim: 'overworld', biomes: ['plains', 'forest', 'birch_forest', 'taiga', 'mountains', 'savanna'], w: 8, pack: [2, 4] } });
def('pig', 'Pig', 'passive', 10, 1.5, 0.4, 0.9, quad(0.8, 0.6, 0.55, 0.35, [0.5, 0.45, 0.45], '#f0a0a0', '#f0a0a0', '#d88888', { hx: [[0.25, 0.18, 0.1, 0, 0.1, -0.27, '#d88080']] }), { drops: [['porkchop', 1, 3]], food: ['carrot', 'potato'], xp: [1, 3], sound: 'pig', spawn: { dim: 'overworld', biomes: ['plains', 'forest', 'birch_forest', 'taiga', 'savanna', 'jungle'], w: 8, pack: [2, 3] } });
def('chicken', 'Chicken', 'passive', 4, 1.6, 0.25, 0.7, quad(0.4, 0.3, 0.45, 0.3, [0.22, 0.3, 0.22], '#f4f4f4', '#e8b020', '#f4f4f4', { hx: [[0.1, 0.08, 0.1, 0, 0.12, -0.15, '#f0a020']] }), { drops: [['feather', 0, 2], ['chicken', 1, 1]], food: ['wheat_seeds'], xp: [1, 3], sound: 'chicken', spawn: { dim: 'overworld', biomes: ['plains', 'forest', 'birch_forest', 'taiga', 'savanna', 'jungle'], w: 6, pack: [2, 4] } });
def('horse', 'Horse', 'passive', 22, 2.8, 0.55, 1.6, quad(1.2, 0.65, 0.8, 0.9, [0.4, 0.8, 0.55], '#8a5a30', '#6a4020', '#3a2010', { neck: true }), { drops: [['leather', 0, 2]], food: ['apple', 'golden_apple', 'carrot'], xp: [1, 3], sound: 'pig', rideable: true, rs: 9, spawn: { dim: 'overworld', biomes: ['plains', 'savanna'], w: 2, pack: [1, 3] } });
def('donkey', 'Donkey', 'passive', 20, 2.4, 0.5, 1.4, quad(1.1, 0.6, 0.7, 0.75, [0.4, 0.7, 0.5], '#7a7a80', '#5a5a60', '#4a4a50', { neck: true }), { drops: [['leather', 0, 2]], food: ['apple', 'carrot'], xp: [1, 3], sound: 'pig', rideable: true, rs: 6.5, spawn: { dim: 'overworld', biomes: ['plains', 'savanna'], w: 1, pack: [1, 2] } });
def('turtle', 'Turtle', 'passive', 30, 0.6, 0.4, 0.4, mt('turtle', { c: '#3a7a3a', c2: '#6aa04a' }), { food: ['sugarcane'], sound: 'default', amphibious: true, spawn: { dim: 'overworld', biomes: ['beach'], w: 3, pack: [1, 3] } });
def('dolphin', 'Dolphin', 'passive', 10, 4, 0.5, 0.6, mt('fish', { c: '#7a8aa0', c2: '#e0e8f0' }), { water: true, sound: 'cat', spawn: { dim: 'overworld', biomes: ['ocean', 'deep_ocean'], w: 3, pack: [1, 3], water: true }, drops: [['fish', 0, 1]] });
def('bee', 'Bee', 'neutral', 10, 2.5, 0.2, 0.4, mt('flyer', { c: '#f0c020', c2: '#2a2a2a', s: 0.4, wing: '#e8f4ff' }), { fly: 1.5, dmg: 2, sound: 'phantom', spawn: { dim: 'overworld', biomes: ['plains', 'forest', 'birch_forest'], w: 2, pack: [1, 2], day: true } });
def('cat', 'Cat', 'neutral', 10, 3, 0.3, 0.7, quad(0.55, 0.3, 0.3, 0.3, [0.3, 0.28, 0.28], '#d8903a', '#c88030', '#e8a050'), { food: ['fish'], sound: 'cat', village: true });
def('wolf', 'Wolf', 'neutral', 8, 3.4, 0.3, 0.85, quad(0.7, 0.35, 0.4, 0.5, [0.35, 0.32, 0.32], '#b8b8b8', '#a0a0a0', '#d0d0d0', { hx: [[0.1, 0.12, 0.08, -0.12, 0.35, 0.05, '#a0a0a0'], [0.1, 0.12, 0.08, 0.12, 0.35, 0.05, '#a0a0a0']] }), { dmg: 4, food: ['beef', 'porkchop', 'chicken', 'mutton', 'rotten_flesh', 'bone'], sound: 'wolf', ai: 'wolf', spawn: { dim: 'overworld', biomes: ['taiga', 'forest'], w: 3, pack: [2, 4] } });
def('allay', 'Allay', 'neutral', 20, 3, 0.25, 0.6, mt('flyer', { c: '#58c8f0', c2: '#a8e8ff', s: 0.5, wing: '#a8e8ff' }), { fly: 2.5, sound: 'villager', ai: 'allay' });
def('villager', 'Villager', 'neutral', 20, 1.6, 0.3, 1.8, biped(1, '#c8987a', '#7a5a3a', '#7a5a3a', '#5a4a3a', '#2a6a2a', { nose: true, armsFold: true }), { sound: 'villager', ai: 'villager', drops: [], village: true });
def('iron_golem', 'Iron Golem', 'neutral', 100, 2.2, 0.7, 2.7, biped(1.5, '#c8c8c8', '#c0c0c0', '#b0b0b0', '#a0a0a0', '#d83030', { nose: true, vine: true }), { dmg: 14, ai: 'golem', drops: [['iron_ingot', 3, 5]], sound: 'zombie', village: true });

// hostile
def('zombie', 'Zombie', 'hostile', 20, 2.4, 0.3, 1.8, biped(1, '#5a9a4a', '#2a7aa0', '#5a9a4a', '#3a3a9a', '#101010', { armsUp: true }), { dmg: 3, xp: [5, 5], drops: [['rotten_flesh', 0, 2], ['iron_ingot', 0, 0]], burns: true, ai: 'melee', sound: 'zombie', spawn: { dim: 'overworld', w: 10, night: true } });
def('skeleton', 'Skeleton', 'hostile', 20, 2.4, 0.3, 1.8, biped(1, '#d8d8d0', '#c8c8c0', '#c8c8c0', '#c8c8c0', '#101010', { thin: true }), { dmg: 3, xp: [5, 5], drops: [['bone', 0, 2]], burns: true, ai: 'archer', sound: 'skeleton', spawn: { dim: 'overworld', w: 8, night: true } });
def('creeper', 'Creeper', 'hostile', 20, 2.3, 0.3, 1.7, mt('creeper', { c: '#4aa83a', c2: '#2a7a2a' }), { dmg: 0, xp: [5, 5], drops: [['gunpowder', 0, 2]], ai: 'creeper', sound: 'creeper', spawn: { dim: 'overworld', w: 8, night: true } });
def('spider', 'Spider', 'hostile', 16, 3.2, 0.5, 0.9, mt('spider', { c: '#3a2a2a', c2: '#d83030' }), { dmg: 2, xp: [5, 5], drops: [['string', 0, 2], ['spider_eye', 0, 1]], ai: 'melee', nightOnly: true, sound: 'spider', spawn: { dim: 'overworld', w: 7, night: true } });
def('enderman', 'Enderman', 'hostile', 40, 3.2, 0.3, 2.9, biped(1.5, '#161616', '#161616', '#161616', '#161616', '#c040ff', { thin: true, tall: true }), { dmg: 7, xp: [5, 5], drops: [['ender_pearl', 0, 1]], ai: 'ender', neutralUntilLook: true, sound: 'enderman', spawn: { dim: 'overworld', w: 1, night: true }, spawnEnd: true });
def('witch', 'Witch', 'hostile', 26, 2.2, 0.3, 1.9, biped(1, '#a07a5a', '#5a2a7a', '#5a2a7a', '#3a1a4a', '#101010', { nose: true, hat: '#2a1a3a' }), { dmg: 0, xp: [5, 5], drops: [['redstone', 0, 2], ['glowstone_dust', 0, 2], ['sugar', 0, 2], ['stick', 0, 2]], ai: 'witch', sound: 'witch', spawn: { dim: 'overworld', w: 2, night: true, biomes: ['swamp'] } });
def('slime', 'Slime', 'hostile', 16, 2, 0.5, 1, mt('blob', { c: '#6ad84a', alpha: 0.85, eye: '#103010' }), { dmg: 3, xp: [4, 4], drops: [['slimeball', 0, 2]], ai: 'slime', sound: 'slime', spawn: { dim: 'overworld', w: 3, night: true, biomes: ['swamp'], deep: true } });
def('phantom', 'Phantom', 'hostile', 20, 4.5, 0.45, 0.5, mt('flyer', { c: '#3a4a9a', c2: '#2a3a7a', s: 0.9, wing: '#2a3a6a', eye: '#40ff80', long: true }), { dmg: 3, xp: [5, 5], burns: true, ai: 'phantom', fly: 1, sound: 'phantom', spawn: { dim: 'overworld', w: 2, night: true, sky: true } });
def('drowned', 'Drowned', 'hostile', 20, 2.2, 0.3, 1.8, biped(1, '#4a8a8a', '#2a6a8a', '#4a8a8a', '#2a5a7a', '#101010', { armsUp: true }), { dmg: 3, xp: [5, 5], drops: [['rotten_flesh', 0, 2], ['gold_ingot', 0, 0]], ai: 'melee', amphibious: true, sound: 'zombie', spawn: { dim: 'overworld', w: 5, water: true, biomes: ['ocean', 'deep_ocean', 'river'] } });
def('pillager', 'Pillager', 'hostile', 24, 2.4, 0.3, 1.9, biped(1, '#a09080', '#5a5a5a', '#5a5a5a', '#4a4a4a', '#101010', { nose: true }), { dmg: 4, xp: [5, 5], drops: [['emerald', 0, 1], ['arrow_dummy', 0, 0]], ai: 'archer', ranged: 'bolt', sound: 'villager' });
def('warden', 'Warden', 'hostile', 500, 2.0, 0.45, 2.9, biped(1.5, '#0a2a3a', '#0a2a3a', '#0e3a4a', '#0a2a3a', '#20e0d0', { bulk: true }), { dmg: 30, xp: [5, 5], drops: [['diamond', 2, 5], ['emerald', 3, 6]], ai: 'melee', sound: 'warden', reach: 2.4, boss: false });
def('blaze', 'Blaze', 'hostile', 20, 2.5, 0.3, 1.8, mt('flyer', { c: '#f0a020', c2: '#f8d040', s: 1.2, wing: '#f0a020', rods: true, eye: '#301000' }), { dmg: 5, xp: [10, 10], drops: [['blaze_rod', 0, 1]], ai: 'blaze', fly: 3, sound: 'blaze', fireImmune: true, spawn: { dim: 'nether', w: 0 } });
def('ghast', 'Ghast', 'hostile', 10, 1.8, 1.9, 4, mt('blob', { c: '#f0f0f0', big: 4, eye: '#802020', tentacles: true }), { dmg: 6, xp: [5, 5], drops: [['gunpowder', 0, 2]], ai: 'ghast', fly: 2, sound: 'ghast', fireImmune: true, spawn: { dim: 'nether', w: 3, air: true } });
def('piglin', 'Piglin', 'hostile', 16, 2.6, 0.3, 1.9, biped(1, '#d8987a', '#8a5a2a', '#d8987a', '#4a3a2a', '#101010', { nose: true, tusks: true }), { dmg: 5, xp: [5, 5], drops: [['gold_ingot', 0, 1]], ai: 'piglin', fireImmune: true, sound: 'piglin', spawn: { dim: 'nether', w: 6, biomes: ['nether_wastes', 'crimson_forest'] } });
def('hoglin', 'Hoglin', 'hostile', 40, 3, 0.55, 1.4, quad(1.1, 0.8, 0.8, 0.5, [0.6, 0.55, 0.6], '#9a6a50', '#8a5a40', '#e8d8b0', { hx: [[0.08, 0.2, 0.08, -0.25, 0.3, -0.25, '#f0e8c0'], [0.08, 0.2, 0.08, 0.25, 0.3, -0.25, '#f0e8c0']] }), { dmg: 6, xp: [5, 5], drops: [['porkchop', 2, 4], ['leather', 0, 1]], ai: 'melee', fireImmune: true, sound: 'pig', spawn: { dim: 'nether', w: 3, biomes: ['crimson_forest'] } });
def('wither_skeleton', 'Wither Skeleton', 'hostile', 20, 2.5, 0.35, 2.4, biped(1.3, '#2a2a2a', '#222', '#2a2a2a', '#222', '#a0a0a0', { thin: true }), { dmg: 6, xp: [5, 5], drops: [['coal', 0, 1], ['bone', 0, 2], ['wither_skull', 0, 0]], ai: 'melee', fireImmune: true, witherHit: true, sound: 'skeleton' });
def('shulker', 'Shulker', 'hostile', 30, 0, 0.5, 1, mt('blob', { c: '#9a5aaa', eye: '#e8e0a0', big: 1 }), { dmg: 4, xp: [5, 5], drops: [['shulker_shell', 0, 1]], ai: 'shulker', sound: 'slime' });

// vehicles
def('boat', 'Boat', 'vehicle', 20, 0, 0.7, 0.5, mt('boat', {}), { vehicle: 'boat' });
def('minecart', 'Minecart', 'vehicle', 20, 0, 0.45, 0.6, mt('cart', {}), { vehicle: 'cart' });

export const MOB_TYPES = T;

function buildModel(d, mats) {
  const root = new THREE.Group(), m = d.m, parts = { legs: [], arms: [] }; root.userData.parts = parts;
  if (m.kind === 'biped') {
    const s = m.s, tall = m.tall ? 1.45 : 1, w = (m.thin ? 0.2 : 0.25) * s, legH = 0.75 * s * tall, bodyH = 0.75 * s * (m.tall ? 1.1 : 1), headS = 0.5 * s, bw = (m.bulk ? 0.8 : 0.5) * s;
    const body = mkPart(bw, bodyH, 0.25 * s, m.body, mats); body.position.set(0, legH + bodyH / 2, 0); root.add(body);
    if (m.armsFold) { const f = mkPart(0.6 * s, 0.2 * s, 0.2 * s, m.arm, mats); f.position.set(0, legH + bodyH * 0.55, -0.2 * s); root.add(f); }
    const lx = bw / 4 + (m.bulk ? 0.08 : 0);
    for (const sx of [-1, 1]) { const l = limb(w * 1.1, legH, w * 1.1, m.leg, mats, sx * lx, legH, 0); root.add(l); parts.legs.push(l); }
    if (!m.armsFold) for (const sx of [-1, 1]) { const a = limb(w, bodyH * (m.tall ? 1.15 : 1), w, m.arm, mats, sx * (bw / 2 + w / 2), legH + bodyH, 0); root.add(a); parts.arms.push(a); if (m.armsUp) a.rotation.x = -1.4; }
    const hd = headGrp(headS, headS, headS, m.head, m.eye, mats, 0, legH + bodyH, 0); root.add(hd); parts.head = hd;
    if (m.nose) { const n = mkPart(0.1 * s, 0.2 * s, 0.12 * s, m.head, mats); n.position.set(0, headS * 0.4, -headS / 2 - 0.05 * s); hd.add(n); }
    if (m.hat) { const h1 = mkPart(headS * 1.5, 0.05, headS * 1.5, m.hat, mats); h1.position.y = headS; hd.add(h1); const h2 = mkPart(headS * 0.7, headS * 0.7, headS * 0.7, m.hat, mats); h2.position.y = headS + 0.3 * s; hd.add(h2); }
    if (m.tusks) for (const sx of [-1, 1]) { const t = mkPart(0.06, 0.12, 0.06, '#f0f0e0', mats); t.position.set(sx * 0.12 * s, 0.1 * s, -headS / 2 - 0.02); hd.add(t); }
    if (m.vine) { const v = mkPart(0.1, 0.5 * s, 0.1, '#4a8a3a', mats); v.position.set(0.3 * s, legH + bodyH * 0.6, -0.14 * s); root.add(v); }
    if (m.nose && d.k === 'villager') { const rb = mkPart(0.55, 0.55, 0.3, m.body, mats); rb.position.set(0, 0.5, 0); root.add(rb); parts.robe = rb; }
  } else if (m.kind === 'quad') {
    const [hw, hh, hd2] = m.head, ly = m.legH, bodyY = ly + m.H / 2;
    const body = mkPart(m.W, m.H, m.L, m.wool || m.c1, mats); body.position.set(0, bodyY, 0); root.add(body);
    if (m.wool) { const sk = mkPart(m.W * 0.98, m.H * 0.5, m.L * 0.98, m.c2, mats); sk.position.set(0, bodyY - m.H * 0.4, 0); root.add(sk); }
    if (m.spots) for (let i = 0; i < 4; i++) { const sp = mkPart(0.22 + Math.random() * 0.2, 0.18, 0.22 + Math.random() * 0.2, m.spots, mats); sp.position.set((Math.random() - 0.5) * m.W, bodyY + (m.H / 2) * (0.5 + Math.random() * 0.5), (Math.random() - 0.5) * m.L * 0.8); root.add(sp); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = limb(0.18, ly, 0.18, m.c2, mats, sx * m.W * 0.32, ly, sz * m.L * 0.36); root.add(l); parts.legs.push(l); }
    const hy = m.neck ? ly + m.H + 0.15 : ly + m.H * 0.85, hz = -m.L / 2 - hd2 * 0.3;
    const hdg = headGrp(hw, hh, hd2, m.c3 && !m.neck ? m.c3 : m.c1, '#101010', mats, 0, m.neck ? hy - 0.2 : hy - hh * 0.5, hz); root.add(hdg); parts.head = hdg;
    if (m.neck) { const nk = mkPart(0.25, 0.7, 0.25, m.c1, mats); nk.position.set(0, ly + m.H + 0.1, -m.L / 2 + 0.1); nk.rotation.x = -0.4; root.add(nk); hdg.position.set(0, ly + m.H + 0.4, -m.L / 2 - 0.15); }
    for (const [w, h, dd, x, y, z, c] of m.hx || []) { const e = mkPart(w, h, dd, c, mats); e.position.set(x, y, z); hdg.add(e); }
    if (m.name === 'chicken') { /* wings handled by hx */ }
  } else if (m.kind === 'creeper') {
    const body = mkPart(0.5, 1.0, 0.3, m.c, mats); body.position.set(0, 0.7 + 0.25, 0); root.add(body);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = limb(0.24, 0.45, 0.24, m.c2, mats, sx * 0.13, 0.45, sz * 0.15); root.add(l); parts.legs.push(l); }
    const hd = headGrp(0.5, 0.5, 0.5, m.c, '#101010', mats, 0, 1.2, 0); root.add(hd); parts.head = hd; parts.body = body;
  } else if (m.kind === 'spider') {
    const body = mkPart(0.7, 0.5, 0.9, m.c, mats); body.position.set(0, 0.5, 0.1); root.add(body);
    const hd = headGrp(0.5, 0.45, 0.5, m.c, m.c2, mats, 0, 0.3, -0.55); root.add(hd); parts.head = hd;
    for (let i = 0; i < 8; i++) { const sx = i < 4 ? -1 : 1, z = (i % 4) * 0.22 - 0.35; const l = limb(0.9, 0.08, 0.08, m.c, mats, sx * 0.3, 0.5, z); l.rotation.z = sx * 0.6; l.children[0].position.set(sx * 0.45, 0, 0); l.children[0].position.y = 0; root.add(l); parts.legs.push(l); }
  } else if (m.kind === 'flyer') {
    const s = m.s, body = mkPart(0.5 * s, 0.4 * s, (m.long ? 1.1 : 0.6) * s, m.c, mats); body.position.set(0, 0.4 * s, 0); root.add(body);
    const hd = headGrp(0.4 * s, 0.35 * s, 0.4 * s, m.c2 || m.c, m.eye || '#101010', mats, 0, 0.3 * s, -0.4 * s); root.add(hd); parts.head = hd;
    for (const sx of [-1, 1]) { const w = limb(0.9 * s, 0.05, 0.5 * s, m.wing, mats, sx * 0.2 * s, 0.6 * s, 0); w.children[0].position.set(sx * 0.45 * s, 0, 0); w.children[0].position.y = 0; root.add(w); parts.legs.push(w); }
    if (m.rods) for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28, r = mkPart(0.1, 0.5, 0.1, m.c2, mats); r.position.set(Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5); root.add(r); }
  } else if (m.kind === 'blob') {
    const s = m.big || 1, b = mkPart(0.9 * s, 0.9 * s, 0.9 * s, m.c, mats); b.position.y = 0.45 * s; root.add(b);
    if (m.alpha) b.material.transparent = true, b.material.opacity = m.alpha;
    for (const sx of [-1, 1]) { const e = mkPart(0.16 * s, 0.16 * s, 0.05, m.eye, mats); e.position.set(sx * 0.22 * s, 0.55 * s, -0.46 * s); root.add(e); }
    if (m.tentacles) for (let i = 0; i < 6; i++) { const t = limb(0.3, 1.2, 0.3, m.c, mats, (i % 3 - 1) * 1.0, 0, (Math.floor(i / 3) - 0.5) * 1.2); root.add(t); parts.legs.push(t); }
    parts.head = b;
  } else if (m.kind === 'fish') {
    const b = mkPart(0.5, 0.45, 1.4, m.c, mats); b.position.y = 0.3; root.add(b);
    const bl = mkPart(0.42, 0.18, 1.2, m.c2, mats); bl.position.set(0, -0.15, 0); b.add(bl);
    const snout = mkPart(0.24, 0.16, 0.35, m.c, mats); snout.position.set(0, -0.05, -0.82); b.add(snout);
    const dorsal = mkPart(0.08, 0.28, 0.32, m.c, mats); dorsal.position.set(0, 0.32, 0.05); dorsal.rotation.x = -0.3; b.add(dorsal);
    for (const sx of [-1, 1]) {
      const fin = mkPart(0.32, 0.06, 0.22, m.c, mats); fin.position.set(sx * 0.34, -0.05, -0.1); fin.rotation.z = sx * 0.45; b.add(fin);
      const eye = mkPart(0.05, 0.07, 0.07, '#101010', mats); eye.position.set(sx * 0.26, 0.06, -0.5); b.add(eye);
    }
    const t = limb(0.75, 0.08, 0.32, m.c, mats, 0, 0.3, 0.8); root.add(t); parts.legs.push(t); parts.head = b;
  } else if (m.kind === 'turtle') {
    const b = mkPart(0.8, 0.25, 0.9, m.c, mats); b.position.y = 0.3; root.add(b); const sh = mkPart(0.6, 0.15, 0.7, m.c2, mats); sh.position.y = 0.2; b.add(sh);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = limb(0.2, 0.1, 0.3, m.c, mats, sx * 0.4, 0.25, sz * 0.3); root.add(l); parts.legs.push(l); }
    const hd = headGrp(0.25, 0.2, 0.25, m.c, '#101010', mats, 0, 0.2, -0.55); root.add(hd); parts.head = hd;
  } else if (m.kind === 'boat') {
    const b = mkPart(1.4, 0.3, 1.9, '#a07838', mats); b.position.y = 0.15; root.add(b);
    for (const [x, z, w, d2] of [[-0.65, 0, 0.12, 1.9], [0.65, 0, 0.12, 1.9], [0, -0.9, 1.4, 0.12], [0, 0.9, 1.4, 0.12]]) { const r = mkPart(w, 0.4, d2, '#8a6228', mats); r.position.set(x, 0.4, z); root.add(r); }
  } else if (m.kind === 'cart') {
    const b = mkPart(1, 0.12, 1.2, '#8a8a90', mats); b.position.y = 0.25; root.add(b);
    for (const [x, z, w, d2] of [[-0.45, 0, 0.1, 1.2], [0.45, 0, 0.1, 1.2], [0, -0.55, 1, 0.1], [0, 0.55, 1, 0.1]]) { const r = mkPart(w, 0.4, d2, '#8a8a90', mats); r.position.set(x, 0.45, z); root.add(r); }
  }
  return root;
}

// ---------- projectiles ----------
const projGeo = new THREE.BoxGeometry(0.18, 0.18, 0.5);
export class Projectiles {
  constructor(scene, game) { this.scene = scene; this.game = game; this.list = []; }
  shoot(kind, from, to, owner, speed = 18, spread = 0.03) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.hypot(dx, dy, dz) || 1;
    const col = { arrow: 0xd8d0b0, fire: 0xff8a20, ghast: 0xffb060, potion: 0x8a2ac8, wskull: 0x1a1a1a, dragon: 0xc040ff, pearl: 0x1a8a7a, bolt: 0xd8d0b0 }[kind] || 0xffffff;
    const big = kind === 'ghast' ? 3 : kind === 'wskull' || kind === 'dragon' ? 2 : 1;
    const mesh = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: col }));
    mesh.scale.setScalar(big); this.scene.add(mesh);
    const grav = kind === 'arrow' || kind === 'bolt' || kind === 'potion' || kind === 'pearl' ? 12 : 0;
    const lead = grav ? (d / speed) * 4 : 0;
    this.list.push({ kind, owner, pos: { x: from.x, y: from.y, z: from.z }, vel: { x: (dx / d) * speed + (Math.random() - 0.5) * spread * speed, y: (dy / d) * speed + lead + (Math.random() - 0.5) * spread * speed, z: (dz / d) * speed + (Math.random() - 0.5) * spread * speed }, mesh, life: 8, grav });
    return this.list[this.list.length - 1];
  }
  update(dt) {
    const g = this.game, w = g.world;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.life -= dt; p.vel.y -= p.grav * dt; p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt;
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z); p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z);
      let hit = false;
      const bid = w.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y), Math.floor(p.pos.z));
      if (bid !== 0 && w.isSolid(Math.floor(p.pos.x), Math.floor(p.pos.y), Math.floor(p.pos.z))) hit = true;
      if (p.owner !== 'player' && !hit) { const P = g.player; if (!P.dead && Math.abs(P.pos.x - p.pos.x) < 0.5 && Math.abs(P.pos.z - p.pos.z) < 0.5 && p.pos.y > P.pos.y - 0.1 && p.pos.y < P.pos.y + 1.9) { this.hitPlayer(p); hit = true; } }
      if (!hit && p.kind !== 'pearl') for (const m of g.mobs.list) { if (m.dead || m === p.owner || m.def.cat === 'vehicle') continue; if (p.owner !== 'player' && p.owner && p.owner.def?.cat === 'hostile' && m.def.cat === 'hostile') continue; if (Math.abs(m.pos.x - p.pos.x) < m.def.hw + 0.2 && Math.abs(m.pos.z - p.pos.z) < m.def.hw + 0.2 && p.pos.y > m.pos.y && p.pos.y < m.pos.y + m.def.h) { if (p.owner === 'player' || p.owner?.def?.k === 'iron_golem' || m.def.cat !== 'hostile' || p.owner !== m) { g.mobs.hurt(m, this.dmgOf(p), { from: p.owner === 'player' ? 'player' : 'mob', dir: [p.vel.x, p.vel.z] }); hit = true; break; } } }
      if (hit || p.life <= 0) { this.impact(p, hit); this.remove(i); }
    }
    for (const [k, v] of Object.entries(this.clouds || {})) void k, void v;
  }
  dmgOf(p) { return { arrow: 4, bolt: 5, fire: 5, ghast: 6, potion: 4, wskull: 8, dragon: 6, pearl: 0 }[p.kind] || 3; }
  hitPlayer(p) { const g = this.game; if (p.kind === 'pearl') return; g.hurtPlayer(this.dmgOf(p), p.kind === 'arrow' || p.kind === 'bolt' ? 'arrow' : 'magic', p.owner); if (p.kind === 'fire') g.player.burn = 5; if (p.kind === 'wskull') g.player.fx.wither = 8; g.sound('hurt'); }
  impact(p, hit) {
    const g = this.game;
    if (p.kind === 'ghast' || p.kind === 'wskull') g.explode(p.pos.x, p.pos.y, p.pos.z, p.kind === 'ghast' ? 2.2 : 1.5, { fire: p.kind === 'ghast', noBlocks: p.kind === 'wskull' });
    else if (p.kind === 'potion') { g.fx.burst(p.pos.x, p.pos.y, p.pos.z, 0x8a2ac8, 14); }
    else if (p.kind === 'dragon') g.bosses?.dragonCloud?.(p.pos.x, p.pos.y, p.pos.z);
    else if (p.kind === 'pearl' && p.owner === 'player') { g.teleportPlayer(p.pos.x, p.pos.y + 0.5, p.pos.z); g.hurtPlayer(5, 'fall'); }
    else if (hit && (p.kind === 'fire')) g.fx.burst(p.pos.x, p.pos.y, p.pos.z, 0xff8020, 8);
  }
  remove(i) { const p = this.list[i]; this.scene.remove(p.mesh); p.mesh.material.dispose(); this.list.splice(i, 1); }
  clear() { while (this.list.length) this.remove(this.list.length - 1); }
}

// ---------- item entities ----------
const texCache = {};
function iconTex(k) { if (texCache[k]) return texCache[k]; const t = new THREE.TextureLoader().load(iconURL(k)); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; return (texCache[k] = t); }
export class ItemEntities {
  constructor(scene) { this.scene = scene; this.list = []; }
  spawn(k, n, x, y, z, vel, extra) {
    if (!ITEMS[k] || n <= 0) return;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(k), transparent: true, alphaTest: 0.2, depthWrite: true, color: 0xffffff })); spr.scale.set(0.42, 0.42, 1); this.scene.add(spr);
    if (this.list.length > 220) this.removeAt(0);
    this.list.push({ k, n, extra, pos: { x, y, z }, vel: vel || { x: (Math.random() - 0.5) * 2, y: 3, z: (Math.random() - 0.5) * 2 }, age: 0, spr, delay: 0.6 });
  }
  removeAt(i) { const e = this.list[i]; this.scene.remove(e.spr); e.spr.material.dispose(); this.list.splice(i, 1); }
  clear() { while (this.list.length) this.removeAt(0); }
  update(dt, player, world, onPick) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]; e.age += dt; e.delay -= dt;
      if (e.age > 300) { this.removeAt(i); continue; }
      e.vel.y -= 22 * dt; e.vel.x *= 0.98; e.vel.z *= 0.98;
      const nx = e.pos.x + e.vel.x * dt, nz = e.pos.z + e.vel.z * dt;
      if (!world.isSolid(Math.floor(nx), Math.floor(e.pos.y + 0.1), Math.floor(e.pos.z))) e.pos.x = nx; else e.vel.x = 0;
      if (!world.isSolid(Math.floor(e.pos.x), Math.floor(e.pos.y + 0.1), Math.floor(nz))) e.pos.z = nz; else e.vel.z = 0;
      const ny = e.pos.y + e.vel.y * dt;
      if (world.isSolid(Math.floor(e.pos.x), Math.floor(ny - 0.15), Math.floor(e.pos.z))) { if (e.vel.y < 0) { e.pos.y = Math.floor(ny - 0.15) + 1.15; e.vel.y = 0; e.vel.x *= 0.7; e.vel.z *= 0.7; } else { e.vel.y = 0; } } else e.pos.y = ny;
      if (world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y), Math.floor(e.pos.z)) === B.lava || e.pos.y < -10) { this.removeAt(i); continue; }
      const dx = player.pos.x - e.pos.x, dy = player.pos.y + 0.9 - e.pos.y, dz = player.pos.z - e.pos.z, d = Math.hypot(dx, dy, dz);
      if (!player.dead && e.delay <= 0 && d < 1.9) { if (d > 0.5) { e.pos.x += (dx / d) * 8 * dt; e.pos.y += (dy / d) * 8 * dt; e.pos.z += (dz / d) * 8 * dt; e.vel.y = 0; } else { const left = onPick(e); if (left <= 0) { this.removeAt(i); continue; } e.n = left; } }
      e.spr.position.set(e.pos.x, e.pos.y + 0.15 + Math.sin(e.age * 3) * 0.05, e.pos.z);
    }
  }
}

// ---------- mob manager ----------
let nextId = 1;
export class MobManager {
  constructor(scene, game) { this.scene = scene; this.game = game; this.list = []; this.spawnT = 0; this.say = 0; }
  clear() { for (const m of [...this.list]) this.remove(m); this.list.length = 0; }
  remove(m) { this.scene.remove(m.group); for (const x of m.mats) x.dispose(); const i = this.list.indexOf(m); if (i >= 0) this.list.splice(i, 1); if (m.rider) m.rider = null; }
  spawn(type, x, y, z, o = {}) {
    const d = T[type]; if (!d) return null;
    const mats = [], group = buildModel(d, mats), m = {
      id: nextId++, type, def: d, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, yaw: Math.random() * 6.28, hp: d.hp, maxHp: d.hp, baby: !!o.baby, group, mats, parts: group.userData.parts,
      dead: false, deathT: 0, hurtT: 0, walk: 0, speedNow: 0, cd: 0, love: 0, age: o.baby ? -300 : 0, state: 'idle', wt: 0, wx: x, wz: z, target: null, tame: !!o.tame, owner: o.owner || null,
      prof: o.prof || (type === 'villager' ? PROFESSIONS[Math.floor(Math.random() * PROFESSIONS.length)] : null), size: o.size || 1, home: o.home || null, burnT: 0, sound: 2 + Math.random() * 10, panic: 0,
      fuse: 0, cd2: 0, sheared: 0, saddled: !!o.saddled, rider: null, extra: {}, life: 0, ground: false,
    };
    if (type === 'slime') { m.size = o.size || [1, 2, 4][Math.floor(Math.random() * 3)]; m.hp = m.maxHp = m.size * m.size; }
    if (type === 'villager') { m.trades = (o.trades || TRADES[m.prof]).map((t) => ({ ...t, used: t.used || 0 })); const col = { farmer: '#8a6a30', librarian: '#e8e8e8', blacksmith: '#2a2a2a', armorer: '#6a6a70', weaponsmith: '#7a4a3a', cleric: '#8a2a8a', butcher: '#e0e0d0', cartographer: '#a07a3a' }[m.prof]; if (m.parts.robe) m.parts.robe.material.color.set(col); m.mats[0].color.set(col); }
    group.scale.setScalar((m.baby ? 0.5 : 1) * (type === 'slime' ? m.size * 0.6 : 1)); group.position.set(x, y, z); this.scene.add(group); this.list.push(m);
    return m;
  }
  // ---- queries ----
  ray(ox, oy, oz, dx, dy, dz, reach) {
    let best = null, bd = reach;
    for (const m of this.list) {
      if (m.dead || m === this.game.player.mount) continue; const s = m.baby ? 0.5 : m.def.cat === 'vehicle' ? 1 : m.size > 1 ? m.size * 0.6 : 1, hw = m.def.hw * s + 0.05, h = m.def.h * s;
      let t0 = 0, t1 = bd;
      for (const [o, d, lo, hi] of [[ox, dx, m.pos.x - hw, m.pos.x + hw], [oy, dy, m.pos.y, m.pos.y + h], [oz, dz, m.pos.z - hw, m.pos.z + hw]]) {
        if (Math.abs(d) < 1e-8) { if (o < lo || o > hi) { t1 = -1; break; } } else { let a = (lo - o) / d, b = (hi - o) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { t1 = -1; break; } }
      }
      if (t1 >= 0 && t0 < bd) { bd = t0; best = m; }
    }
    return best ? { mob: best, dist: bd } : null;
  }
  count(cat) { let n = 0; for (const m of this.list) if (!m.dead && m.def.cat === cat) n++; return n; }
  nearby(x, y, z, r, fn) { const out = []; for (const m of this.list) if (!m.dead && Math.hypot(m.pos.x - x, m.pos.y - y, m.pos.z - z) < r && (!fn || fn(m))) out.push(m); return out; }
  // ---- damage ----
  hurt(m, dmg, o = {}) {
    if (m.dead || m.def.cat === 'vehicle' && o.from !== 'player') return false;
    const g = this.game; if (m.hurtT > 0.25 && o.from !== 'force') return false;
    if (m.def.fireImmune && o.fire) return false;
    m.hp -= dmg; m.hurtT = 0.45; m.panic = m.def.cat === 'passive' ? 6 : 0;
    for (const x of m.mats) x.emissive?.setHex(0xaa1111);
    if (o.dir) { const l = Math.hypot(o.dir[0], o.dir[1]) || 1; m.vel.x += (o.dir[0] / l) * 5 * (o.kb ?? 1); m.vel.z += (o.dir[1] / l) * 5 * (o.kb ?? 1); m.vel.y = Math.max(m.vel.y, 4.5); }
    g.sound(m.def.sound || 'hit', 0.8, 1.2, m.pos.x, m.pos.y, m.pos.z); g.fx.burst(m.pos.x, m.pos.y + m.def.h * 0.6, m.pos.z, 0xc02020, 6);
    if (o.from === 'player') { if (m.def.cat === 'neutral' || m.def.cat === 'passive') { m.target = g.player; m.angry = 20; if (m.type === 'villager') { for (const gm of this.nearby(m.pos.x, m.pos.y, m.pos.z, 24, (q) => q.type === 'iron_golem')) gm.target = g.player; } if (m.def.cat === 'neutral' && m.type !== 'villager') for (const w of this.nearby(m.pos.x, m.pos.y, m.pos.z, 14, (q) => q.type === m.type)) { w.target = g.player; w.angry = 20; } } else m.target = g.player; m.lastHitBy = 'player'; }
    else if (o.mobSrc) { m.target = o.mobSrc; }
    if (m.hp <= 0) this.kill(m, o);
    return true;
  }
  kill(m, o = {}) {
    if (m.dead) return; m.dead = true; m.deathT = 0; const g = this.game, d = m.def;
    if (m.rider) { if (m.rider === g.player) g.player.mount = null; m.rider = null; }
    g.sound(d.sound || 'hit', 1, 0.6, m.pos.x, m.pos.y, m.pos.z);
    if (d.cat === 'vehicle') { g.drops.spawn(m.type, 1, m.pos.x, m.pos.y + 0.5, m.pos.z); this.remove(m); return; }
    const burning = m.burnT > 0;
    if (!m.baby) for (const [k, a, b] of d.drops) { let n = a + Math.floor(Math.random() * (b - a + 1)); if (k === 'wither_skull') { if (Math.random() < 0.08) n = 1; else n = 0; } if (k === 'iron_ingot' && d.cat === 'hostile' && Math.random() > 0.03) n = 0; if (k === 'gold_ingot' && d.cat === 'hostile' && m.type === 'drowned' && Math.random() > 0.05) n = 0; if (k === 'arrow_dummy') n = 0; if (k === 'blaze_rod' && Math.random() < 0.4) n = 0; if (k === 'ender_pearl' && Math.random() < 0.4) n = 0; let key = k; if (burning) key = { beef: 'cooked_beef', porkchop: 'cooked_porkchop', chicken: 'cooked_chicken', mutton: 'cooked_mutton' }[k] || k; if (m.type === 'slime' && m.size > 1) n = 0; if (n > 0) { g.drops.spawn(key, n, m.pos.x, m.pos.y + 0.5, m.pos.z); g.stat(key === 'blaze_rod' ? 'blaze_rod' : key === 'ender_pearl' ? 'pearls' : key === 'shulker_shell' ? 'shulker_shell' : 'drop', n); } }
    if (m.type === 'slime' && m.size > 1) for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) this.spawn('slime', m.pos.x + (Math.random() - 0.5), m.pos.y + 0.3, m.pos.z + (Math.random() - 0.5), { size: m.size / 2 });
    if (o.from === 'player') {
      const xp = m.baby ? 0 : d.xp[0] + Math.floor(Math.random() * (d.xp[1] - d.xp[0] + 1)); if (xp) { g.player.addXp(xp); g.sound('pop', 0.6); }
      if (d.cat === 'hostile') g.stat('hostile_kills'); g.stat('kills'); g.stat('kill_' + m.type);
      if (d.cat === 'hostile' && m.pillagerCaptain) g.bosses?.startRaid?.(m.pos);
    }
    if (m.type === 'warden') g.stat('warden_kills');
    if (o.golem) g.stat('golem_kills');
    if (g.bosses?.onMobDeath) g.bosses.onMobDeath(m);
  }
  // ---- interaction ----
  interact(m, held, player) {
    const g = this.game, d = m.def;
    if (d.vehicle) { this.mount(m, player); return true; }
    if (m.type === 'villager' && held && ['bread', 'carrot', 'potato'].includes(held.k) && player.sneaking && m.love <= 0 && !m.baby) { if (g.mode !== 'creative') player.inv.takeHeld(1); m.love = 30; g.fx.burst(m.pos.x, m.pos.y + 1.6, m.pos.z, 0xff4080, 8); g.sound('villager', 0.6); g.say('The villager is willing to breed.'); return true; }
    if (m.type === 'villager' && !m.baby) { g.openTrade(m); return true; }
    if (held) {
      const k = held.k;
      if (d.food && d.food.includes(k) && m.love <= 0 && !m.baby && !(m.type === 'wolf' && !m.tame)) { if (m.type === 'wolf' && m.hp < m.maxHp) { m.hp = Math.min(m.maxHp, m.hp + 6); } if (g.mode !== 'creative') player.inv.takeHeld(1); m.love = 30; g.fx.burst(m.pos.x, m.pos.y + 1, m.pos.z, 0xff4080, 8); g.sound('eat', 0.5); return true; }
      if (m.type === 'wolf' && k === 'bone' && !m.tame) { if (g.mode !== 'creative') player.inv.takeHeld(1); if (Math.random() < 0.34) { m.tame = true; m.owner = 'player'; m.hp = m.maxHp = 20; m.target = null; g.stat('tamed'); g.fx.burst(m.pos.x, m.pos.y + 1, m.pos.z, 0xff4080, 14); g.say('The wolf is tamed!'); } else g.fx.burst(m.pos.x, m.pos.y + 1, m.pos.z, 0x808080, 6); return true; }
      if (m.type === 'cat' && k === 'fish' && !m.tame) { player.inv.takeHeld(1); if (Math.random() < 0.4) { m.tame = true; m.owner = 'player'; g.say('The cat is tamed!'); g.stat('tamed'); } return true; }
      if (m.type === 'sheep' && k === 'shears' && !m.sheared && !m.baby) { m.sheared = 120; g.drops.spawn('wool', 1 + Math.floor(Math.random() * 3), m.pos.x, m.pos.y + 0.8, m.pos.z); g.sound('pop'); return true; }
      if (d.rideable && k === 'saddle' && !m.saddled) { m.saddled = true; player.inv.takeHeld(1); g.say('Saddled.'); return true; }
      if (m.type === 'piglin' && k === 'gold_ingot') { player.inv.takeHeld(1); const [bk, bn] = piglinBarter(Math.random); setTimeout(() => g.drops.spawn(bk, bn, m.pos.x, m.pos.y + 1, m.pos.z, { x: (player.pos.x - m.pos.x) * 1.5, y: 3, z: (player.pos.z - m.pos.z) * 1.5 }), 1200); g.stat('bartered'); m.target = null; m.barter = 3; g.sound('piglin'); return true; }
    }
    if (m.type === 'villager' && held && ['bread', 'carrot', 'potato'].includes(held.k)) return false;
    if (d.rideable && !m.baby) { this.mount(m, player); return true; }
    if (m.type === 'wolf' && m.tame) { m.sit = !m.sit; g.say(m.sit ? 'Wolf is sitting.' : 'Wolf follows you.'); return true; }
    return false;
  }
  mount(m, player) {
    const g = this.game; if (m.rider) return; if (player.mount) this.dismount(player); m.rider = player; player.mount = m; player.vel.x = player.vel.y = player.vel.z = 0; g.stat(m.def.vehicle || 'horse'); g.say('Press Shift to dismount');
    if (m.def.vehicle === 'cart') { m.extra.dir = null; }
  }
  dismount(player) { const m = player.mount; if (!m) return; m.rider = null; player.mount = null; player.pos.x = m.pos.x + 1; player.pos.y = m.pos.y + 0.5; player.pos.z = m.pos.z; }
  // ---- update ----
  update(dt) {
    const g = this.game, P = g.player, w = g.world;
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.7; this.trySpawn(); }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i], d = m.def;
      const dist = Math.hypot(m.pos.x - P.pos.x, m.pos.z - P.pos.z);
      if (m.dead) { m.deathT += dt; m.group.rotation.z = Math.min(1.5, m.deathT * 4); m.group.position.y = m.pos.y; if (m.deathT > 1.0) this.remove(m); continue; }
      if (dist > 90 && !m.tame && d.cat !== 'vehicle' && !m.home && !m.keep) { if (d.cat !== 'passive' || dist > 140) { this.remove(m); continue; } }
      if (dist > 70 && !m.tame) { m.group.visible = false; continue; } m.group.visible = true;
      if (!w.chunks.has(Math.floor(m.pos.x / 16) + ',' + Math.floor(m.pos.z / 16))) continue;
      if (m.rider && m.rider === P && P.mount !== m) m.rider = null;
      m.life += dt; m.age += dt;
      if (m.baby && m.age >= 0) { m.baby = false; m.group.scale.setScalar(m.type === 'slime' ? m.size * 0.6 : 1); }
      if (m.hurtT > 0) { m.hurtT -= dt; if (m.hurtT <= 0) for (const x of m.mats) x.emissive?.setHex(0); }
      if (m.love > 0) m.love -= dt; if (m.sheared > 0) m.sheared -= dt; if (m.cd > 0) m.cd -= dt; if (m.cd2 > 0) m.cd2 -= dt; if (m.angry > 0) m.angry -= dt;
      if (d.cat === 'vehicle') { this.updateVehicle(m, dt); continue; }
      this.environment(m, dt);
      if (m.dead) continue;
      this.think(m, dt, dist);
      this.physics(m, dt);
      m.sound -= dt; if (m.sound <= 0 && dist < 24) { m.sound = 6 + Math.random() * 14; if (d.sound && Math.random() < 0.7) g.sound(d.sound, 0.7, m.baby ? 1.6 : 1, m.pos.x, m.pos.y, m.pos.z); }
      this.animate(m, dt);
    }
    // breeding
    for (const a of this.list) { if (a.love > 0 && !a.dead && !a.baby && a.def.cat !== 'hostile' && a.cd2 <= 0) { for (const b of this.list) { if (b !== a && b.type === a.type && b.love > 0 && !b.baby && b.cd2 <= 0 && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 2.5) { a.love = b.love = 0; a.cd2 = b.cd2 = 300; this.spawn(a.type, (a.pos.x + b.pos.x) / 2, a.pos.y, (a.pos.z + b.pos.z) / 2, { baby: true, tame: a.tame, owner: a.owner, home: a.home }); g.stat('bred'); g.player.addXp(1 + Math.floor(Math.random() * 4)); g.fx.burst(a.pos.x, a.pos.y + 1, a.pos.z, 0xff4080, 12); break; } } } }
  }
  environment(m, dt) {
    const g = this.game, w = g.world, d = m.def, p = m.pos, fl = Math.floor;
    const inWater = w.liquidAt(fl(p.x), fl(p.y + 0.2), fl(p.z)) === 'water', inLava = w.liquidAt(fl(p.x), fl(p.y + 0.2), fl(p.z)) === 'lava';
    m.inWater = inWater;
    if (inLava && !d.fireImmune) { m.burnT = 8; m.lavaT = (m.lavaT || 0) + dt; if (m.lavaT > 0.5) { m.lavaT = 0; this.hurt(m, 4, { from: 'force', fire: true }); } }
    if (d.burns && g.isDay() && w.dim === 'overworld' && w.skyExposed(fl(p.x), fl(p.y + 1), fl(p.z)) && !inWater && !g.weather.rain) m.burnT = Math.max(m.burnT, 3);
    if (m.burnT > 0) { m.burnT -= dt; if (inWater) m.burnT = 0; m.burnSec = (m.burnSec || 0) + dt; if (m.burnSec >= 1) { m.burnSec = 0; if (!d.fireImmune) this.hurt(m, 1, { from: 'force', fire: true }); } if (Math.random() < dt * 8) g.fx.burst(p.x, p.y + d.h * 0.6, p.z, 0xff7020, 1); }
    if (d.water && !inWater && m.life > 1) { m.airT = (m.airT || 0) + dt; if (m.airT > 8) { m.airT = 0; this.hurt(m, 1, { from: 'force' }); } } else m.airT = 0;
    if (p.y < -10) { if (m.type === 'enderman' || w.dim === 'end') this.remove(m); else this.hurt(m, 99, { from: 'force' }); }
    if (g.rules.difficulty === 'peaceful' && d.cat === 'hostile' && !d.boss && !m.keep) this.remove(m);
  }
  steer(m, tx, tz, mul = 1) { const dx = tx - m.pos.x, dz = tz - m.pos.z, l = Math.hypot(dx, dz); if (l < 0.15) { m.mx = 0; m.mz = 0; return l; } m.mx = (dx / l) * mul; m.mz = (dz / l) * mul; return l; }
  think(m, dt, distP) {
    const g = this.game, P = g.player, d = m.def, w = g.world; m.mx = 0; m.mz = 0; m.jump = false; m.run = false;
    const dxp = P.pos.x - m.pos.x, dzp = P.pos.z - m.pos.z, dyp = P.pos.y + 1 - (m.pos.y + d.h * 0.5), d3 = Math.hypot(dxp, dyp, dzp);
    const targetOK = (t) => t && (t === P ? !P.dead && P.mode !== 'creative' : !t.dead);
    const aware = d.cat === 'hostile' && g.rules.difficulty !== 'peaceful';
    const ai = d.ai || (d.cat === 'passive' ? 'passive' : d.cat === 'neutral' ? 'passive' : 'melee');
    const wander = (speed = 0.5, rate = 4) => {
      m.wt -= dt; if (m.wt <= 0) { m.wt = 2 + Math.random() * rate; if (Math.random() < 0.55) { const a = Math.random() * 6.28, r = 3 + Math.random() * 6, b = m.home || m.pos; m.wx = b.x + Math.cos(a) * r; m.wz = b.z + Math.sin(a) * r; m.walking = true; } else m.walking = false; }
      if (m.walking) { const l = this.steer(m, m.wx, m.wz, speed); if (l < 0.5) m.walking = false; }
    };
    const chase = (t, reach, mul = 1) => { const l = this.steer(m, t.pos.x, t.pos.z, mul); m.yaw = Math.atan2(-(t.pos.x - m.pos.x), -(t.pos.z - m.pos.z)); return l; };
    const hitP = (dmg) => { if (m.cd <= 0 && d3 < (d.reach || 1.6) + d.hw && !P.dead) { m.cd = 1; g.hurtPlayer(dmg, 'mob', m); P.vel.x += (dxp / (distP || 1)) * 5; P.vel.z += (dzp / (distP || 1)) * 5; P.vel.y = Math.max(P.vel.y, 4); if (d.witherHit) P.fx.wither = 8; g.sound(d.sound || 'hit', 0.8); } };
    if (m.panic > 0) { m.panic -= dt; if (m.panic > 0 && ai === 'passive') { this.steer(m, m.pos.x - dxp, m.pos.z - dzp, 1.6); m.run = true; this.jumpIfBlocked(m); return; } }
    switch (ai) {
      case 'passive': {
        if (m.rider) { if (m.rider === P) { const inp = g.input, f = inp.f - inp.b * 0.6, sd = inp.r - inp.l; const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw); const l = Math.hypot(f, sd) || 1; const mul = (m.def.rs || 6) / m.def.sp; if (f || sd) { m.mx = ((-sy * f + cy * sd) / l) * mul; m.mz = ((-cy * f - sy * sd) / l) * mul; } m.yaw = P.yaw; if (inp.jump && m.ground) m.vel.y = 9.5; if (inp.sneak) this.dismount(P); } return; }
        if (!m.baby && d.food && P.inv.held() && d.food.includes(P.inv.held().k) && distP < 9 && distP > 2) { this.steer(m, P.pos.x, P.pos.z, 0.8); break; }
        if (m.love > 0) { const mate = this.list.find((o) => o !== m && o.type === m.type && o.love > 0 && !o.dead); if (mate && Math.hypot(mate.pos.x - m.pos.x, mate.pos.z - m.pos.z) < 12) { this.steer(m, mate.pos.x, mate.pos.z, 0.8); break; } }
        if (m.baby && m.parent) { /* follow */ }
        if (d.water && m.inWater) { m.wt -= dt; if (m.wt <= 0) { m.wt = 3 + Math.random() * 4; m.wx = m.pos.x + (Math.random() - 0.5) * 16; m.wz = m.pos.z + (Math.random() - 0.5) * 16; m.wy = m.pos.y + (Math.random() - 0.5) * 3; } this.steer(m, m.wx, m.wz, 0.8); break; }
        if (d.fly) { m.wt -= dt; if (m.wt <= 0) { m.wt = 2 + Math.random() * 3; m.wx = m.pos.x + (Math.random() - 0.5) * 10; m.wz = m.pos.z + (Math.random() - 0.5) * 10; m.wy = (w.topY(Math.floor(m.wx), Math.floor(m.wz)) || m.pos.y) + 2 + Math.random() * 2; } this.steer(m, m.wx, m.wz, 0.8); if (m.type === 'bee' && (m.angry > 0) && targetOK(P)) { chase(P, 1, 1.1); m.wy = P.pos.y + 1; hitP(d.dmg); } break; }
        if (m.type === 'bee') break;
        wander(0.5); break;
      }
      case 'allay': { const l = Math.hypot(dxp, dzp); m.wy = P.pos.y + 1.8 + Math.sin(m.life * 2) * 0.3; if (l > 3) this.steer(m, P.pos.x, P.pos.z, 1.2); break; }
      case 'wolf': {
        if (m.tame) {
          if (m.sit) break;
          let tgt = m.target && !m.target.dead ? m.target : this.nearby(P.pos.x, P.pos.y, P.pos.z, 12, (q) => q.def.cat === 'hostile' && q.target === P)[0];
          if (tgt && !tgt.dead) { const l = chase(tgt, 1.4, 1.1); if (l < 1.4 && m.cd <= 0) { m.cd = 1; this.hurt(tgt, 4, { from: 'mob', mobSrc: m, dir: [tgt.pos.x - m.pos.x, tgt.pos.z - m.pos.z] }); } }
          else { if (distP > 20) { m.pos.x = P.pos.x + 1; m.pos.z = P.pos.z + 1; m.pos.y = P.pos.y; } else if (distP > 4) this.steer(m, P.pos.x, P.pos.z, 1); else wander(0.4); }
        } else if (m.angry > 0 && targetOK(P)) { const l = chase(P, 1.5, 1.1); m.run = true; if (l < 1.5) hitP(4); } else wander(0.5);
        break;
      }
      case 'villager': {
        const t = g.dayFrac, night = g.isNight();
        const zomb = this.nearby(m.pos.x, m.pos.y, m.pos.z, 9, (q) => q.def.cat === 'hostile' && q.type !== 'warden')[0];
        if (zomb) { this.steer(m, m.pos.x - (zomb.pos.x - m.pos.x), m.pos.z - (zomb.pos.z - m.pos.z), 1.5); m.run = true; break; }
        if (m.baby || !m.home) { wander(0.5); break; }
        if (night || t > 0.72) { if (m.bed) { const l = this.steer(m, m.bed.x, m.bed.z, 0.8); if (l < 1) m.sleeping = true; } else this.steer(m, m.home.x, m.home.z, 0.7); }
        else if (t > 0.55) { const l = this.steer(m, m.home.cx ?? m.home.x, m.home.cz ?? m.home.z, 0.6); if (l < 3) { m.mx = m.mz = 0; } }
        else { m.sleeping = false; wander(0.5, 6); }
        const near = distP < 5 && !night; m.sayT = (m.sayT || 5) - dt; if (near && m.sayT <= 0) { m.sayT = 14 + Math.random() * 10; g.say(`<${m.prof[0].toUpperCase() + m.prof.slice(1)}> ${['Hrmm!', 'Hmm... a fine day for trading.', 'Beware of the night, traveler.', 'Emeralds are worth their weight!', 'Iron golems keep us safe.', 'Have you seen the zombies?'][Math.floor(Math.random() * 6)]}`); g.sound('villager', 0.6, 1, m.pos.x, m.pos.y, m.pos.z); }
        if (m.love > 0 && m.love < 30) { /* willing */ }
        break;
      }
      case 'golem': {
        let tgt = m.target && !m.target.dead && m.target !== P ? m.target : null;
        if (!tgt && m.target === P && m.angry > 0 && targetOK(P)) tgt = P;
        if (!tgt) tgt = this.nearby(m.pos.x, m.pos.y, m.pos.z, 16, (q) => q.def.cat === 'hostile' && !q.dead)[0];
        if (tgt) { const tx = tgt.pos.x, tz = tgt.pos.z, l = this.steer(m, tx, tz, 1); m.yaw = Math.atan2(-(tx - m.pos.x), -(tz - m.pos.z)); if (l < 2.2 && m.cd <= 0) { m.cd = 1.2; if (tgt === P) { g.hurtPlayer(14, 'mob', m); P.vel.y = 6; } else this.hurt(tgt, 14, { from: 'mob', mobSrc: m, golem: true, dir: [tx - m.pos.x, tz - m.pos.z], kb: 2 }); g.sound('hit'); m.armUp = 0.4; } }
        else { m.target = null; wander(0.4, 6); }
        break;
      }
      case 'melee': case 'slime': case 'piglin': case 'ender': case 'archer': case 'witch': case 'creeper':
      case 'phantom': case 'blaze': case 'ghast': case 'shulker': {
        if (!aware && !(ai === 'piglin' || ai === 'ender')) { wander(0.4); break; }
        if (g.rules.difficulty === 'peaceful') { wander(0.3); break; }
        let t = P;
        if (ai === 'piglin') { const gold = P.inv.armor.some((s) => s && s.k.startsWith('golden_')); if ((gold && !m.angry) || m.barter > 0) { m.barter -= dt; wander(0.4); break; } }
        if (d.nightOnly && g.isDay() && !m.angry) { wander(0.4); break; }
        if (ai === 'ender') {
          const [lx, ly, lz] = P.look(); const dd = Math.hypot(dxp, dyp, dzp) || 1; const dot = (-dxp * lx - (dyp - 1.2) * ly * 0 - dzp * lz) / (Math.hypot(dxp, dzp) || 1);
          const looked = dot > 0.97 && distP < 32 && Math.abs(P.pitch - Math.atan2(-(dyp), Math.hypot(dxp, dzp)) * -1) < 0.4;
          void dd; if (!m.angry && looked && !P.inv.armor[0]) m.angry = 30;
          if (!(m.angry > 0)) { wander(0.4); if (w.dim === 'end' && distP < 22 && Math.random() < dt * 0.1) this.teleportMob(m, 8); break; }
          if (m.hurtT > 0.4 && Math.random() < 0.4) this.teleportMob(m, 10);
          if (m.inWater) this.teleportMob(m, 16);
        }
        if (!targetOK(t) || (distP > (d.detect || 26) && !m.angry)) { if (m.target && m.target !== P && !m.target.dead) t = m.target; else { wander(0.4); break; } }
        const dx = t.pos.x - m.pos.x, dz = t.pos.z - m.pos.z, dist = Math.hypot(dx, dz);
        switch (ai) {
          case 'creeper': { if (dist < 3 && Math.abs(dyp) < 2.5) { m.fuse += dt; m.mx = m.mz = 0; m.group.scale.setScalar(1 + Math.sin(m.fuse * 25) * 0.08 + m.fuse * 0.2); for (const x of m.mats) x.emissive?.setHex(Math.floor(m.fuse * 12) % 2 ? 0x777777 : 0); if (m.fuse > 1.5) { this.remove(m); g.explode(m.pos.x, m.pos.y + 0.5, m.pos.z, 3.2, { fromMob: true }); return; } } else { if (m.fuse > 0) { m.fuse = Math.max(0, m.fuse - dt); m.group.scale.setScalar(1); } chase(t, 1, 1); this.jumpIfBlocked(m); } break; }
          case 'archer': {
            m.yaw = Math.atan2(-dx, -dz);
            if (dist > 14) { chase(t, 1); } else if (dist < 6) { this.steer(m, m.pos.x - dx, m.pos.z - dz, 0.7); m.yaw = Math.atan2(-dx, -dz); } else { m.mx = Math.cos(m.life) * 0.4; m.mz = Math.sin(m.life) * 0.4; }
            if (dist < 20 && m.cd <= 0 && (d.ranged === 'bolt' || m.type === 'skeleton')) { m.cd = d.ranged === 'bolt' ? 2.5 : 1.8; g.projectiles.shoot(d.ranged === 'bolt' ? 'bolt' : 'arrow', { x: m.pos.x, y: m.pos.y + 1.4, z: m.pos.z }, { x: t.pos.x, y: t.pos.y + (t === P ? 1.2 : 0.9), z: t.pos.z }, m, 22, 0.04); g.sound('bow', 0.6); }
            this.jumpIfBlocked(m); break;
          }
          case 'witch': { m.yaw = Math.atan2(-dx, -dz); if (dist > 10) chase(t, 1, 0.8); else if (dist < 5) this.steer(m, m.pos.x - dx, m.pos.z - dz, 0.7); if (dist < 14 && m.cd <= 0) { m.cd = 3; g.projectiles.shoot('potion', { x: m.pos.x, y: m.pos.y + 1.6, z: m.pos.z }, { x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, m, 14, 0.03); } break; }
          case 'slime': { if (m.ground && m.cd <= 0) { m.cd = 0.6 + Math.random() * 0.5; m.vel.y = 6.5; m.vel.x = (dx / (dist || 1)) * 3; m.vel.z = (dz / (dist || 1)) * 3; m.yaw = Math.atan2(-dx, -dz); } if (dist < 0.9 + m.size * 0.3 && Math.abs(dyp) < 2) { if (m.cd2 <= 0) { m.cd2 = 1; g.hurtPlayer(Math.max(1, d.dmg * (m.size > 2 ? 1 : 0.5)), 'mob', m); } } break; }
          case 'phantom': { m.wy = P.pos.y + 6 + Math.sin(m.life * 0.8) * 2; const ang = m.life * 0.7; const swoop = Math.sin(m.life * 0.5) > 0.6; if (swoop) { this.steer(m, P.pos.x, P.pos.z, 1.5); m.wy = P.pos.y + 1; hitP(d.dmg); } else this.steer(m, P.pos.x + Math.cos(ang) * 10, P.pos.z + Math.sin(ang) * 10, 1); m.yaw = Math.atan2(-m.mx, -m.mz); break; }
          case 'blaze': { m.wy = P.pos.y + 3 + Math.sin(m.life) * 0.5; if (dist > 12) chase(t, 1); else if (dist < 6) this.steer(m, m.pos.x - dx, m.pos.z - dz, 0.6); m.yaw = Math.atan2(-dx, -dz); if (dist < 22 && m.cd <= 0) { m.shots = (m.shots || 0) + 1; m.cd = m.shots % 3 ? 0.35 : 3; g.projectiles.shoot('fire', { x: m.pos.x, y: m.pos.y + 1, z: m.pos.z }, { x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, m, 16, 0.05); g.sound('fire', 0.5); } break; }
          case 'ghast': { m.wy = Math.max(P.pos.y + 6, 40); m.yaw = Math.atan2(-dx, -dz); if (dist > 28) chase(t, 1, 0.6); else if (dist < 14) this.steer(m, m.pos.x - dx, m.pos.z - dz, 0.4); if (dist < 40 && m.cd <= 0) { m.cd = 4; g.projectiles.shoot('ghast', { x: m.pos.x, y: m.pos.y + 2, z: m.pos.z }, { x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, m, 12, 0.02); g.sound('ghast', 0.8); } break; }
          case 'shulker': { m.yaw = Math.atan2(-dx, -dz); if (dist < 20 && m.cd <= 0) { m.cd = 3; g.projectiles.shoot('wskull', { x: m.pos.x, y: m.pos.y + 1, z: m.pos.z }, { x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, m, 9, 0.02); } break; }
          default: { chase(t, 1.4, d.sp > 3 ? 1 : 1); if (m.type === 'zombie' || m.type === 'drowned' || m.type === 'wither_skeleton' || m.type === 'piglin' || m.type === 'pillager') m.armUp = 0.3; this.jumpIfBlocked(m); if (t === P) hitP(d.dmg); else if (m.cd <= 0 && Math.hypot(dx, dz) < 1.6) { m.cd = 1; this.hurt(t, d.dmg, { from: 'mob', mobSrc: m }); } }
        }
        break;
      }
      default: wander(0.4);
    }
    if (m.mx || m.mz) { if (ai !== 'archer' && ai !== 'witch' && ai !== 'blaze' && ai !== 'ghast' && ai !== 'shulker' && ai !== 'golem' && !(d.ai === 'wolf' && m.angry)) m.yaw = Math.atan2(-m.mx, -m.mz); if (!m.def.fly && !m.inWater) this.jumpIfBlocked(m); }
  }
  jumpIfBlocked(m) { m.jump = true; }
  teleportMob(m, r) {
    const w = this.game.world;
    for (let i = 0; i < 12; i++) { const x = Math.floor(m.pos.x + (Math.random() - 0.5) * r * 2), z = Math.floor(m.pos.z + (Math.random() - 0.5) * r * 2), y = w.groundY(x, z, Math.floor(m.pos.y) + 8); if (y > 0 && !w.isSolid(x, y + 1, z) && !w.isSolid(x, y + 2, z) && !w.liquidAt(x, y + 1, z)) { this.game.fx.burst(m.pos.x, m.pos.y + 1, m.pos.z, 0xb040ff, 12); m.pos.x = x + 0.5; m.pos.y = y + 1; m.pos.z = z + 0.5; m.vel.x = m.vel.y = m.vel.z = 0; this.game.fx.burst(m.pos.x, m.pos.y + 1, m.pos.z, 0xb040ff, 12); this.game.sound('enderman', 0.5, 1.5, m.pos.x, m.pos.y, m.pos.z); return; } }
  }
  physics(m, dt) {
    const w = this.game.world, d = m.def, v = m.vel, p = m.pos; const sc = m.baby ? 0.5 : m.type === 'slime' ? m.size * 0.6 : 1;
    const hw = Math.max(0.2, d.hw * sc), h = d.h * sc;
    let sp = d.sp * (m.run ? 1.5 : 1); if (m.type === 'slime') sp = 0; if (m.sleeping || m.sit) sp = 0;
    const inW = m.inWater;
    if (d.fly) {
      const ty = m.wy ?? p.y; v.x += ((m.mx || 0) * sp * (d.fly > 1 ? 1.5 : 1) - v.x) * Math.min(1, 4 * dt); v.z += ((m.mz || 0) * sp * (d.fly > 1 ? 1.5 : 1) - v.z) * Math.min(1, 4 * dt); v.y += (Math.max(-3, Math.min(3, (ty - p.y) * 1.5)) - v.y) * Math.min(1, 3 * dt);
      const r = w.moveAABB(p, v, hw, h, dt); if (r.hitX || r.hitZ) { v.y += 2; } m.ground = r.ground; return;
    }
    if (d.water && inW) { v.x += ((m.mx || 0) * sp - v.x) * Math.min(1, 4 * dt); v.z += ((m.mz || 0) * sp - v.z) * Math.min(1, 4 * dt); v.y += (Math.max(-2, Math.min(2, ((m.wy ?? p.y) - p.y))) - v.y) * Math.min(1, 2 * dt); if (!w.liquidAt(Math.floor(p.x), Math.floor(p.y + 0.8), Math.floor(p.z))) v.y = Math.min(v.y, 0); const r = w.moveAABB(p, v, hw, h, dt); m.ground = r.ground; return; }
    if (m.type !== 'slime') { const k = m.ground ? 12 : 3; v.x += ((m.mx || 0) * sp - v.x) * Math.min(1, k * dt); v.z += ((m.mz || 0) * sp - v.z) * Math.min(1, k * dt); }
    else if (m.ground) { v.x *= 0.7; v.z *= 0.7; }
    if (inW) { v.y += (m.jump || d.amphibious || true ? 6 : 0) * dt; v.y = Math.min(v.y, 2.5); v.x *= 0.85; v.z *= 0.85; } else { v.y -= 28 * dt; if (v.y < -50) v.y = -50; }
    const wasHit = m.jump && (m.mx || m.mz);
    const r = w.moveAABB(p, v, hw, h, dt); m.ground = r.ground;
    if (wasHit && (r.hitX || r.hitZ) && r.ground === false) { /* nothing */ }
    if (m.jump && m.ground && (r.hitX || r.hitZ) && !inW) v.y = 8.2;
    if (r.hitX || r.hitZ) { m.stuck = (m.stuck || 0) + dt; if (m.stuck > 1.5) { m.walking = false; m.wt = 0; m.stuck = 0; } } else m.stuck = 0;
    if (!m.fallStart) m.fallStart = p.y; if (m.ground || inW) { const f = m.fallStart - p.y; if (f > 4 && !inW) this.hurt(m, Math.floor(f - 3), { from: 'force' }); m.fallStart = p.y; } else if (p.y > m.fallStart) m.fallStart = p.y;
  }
  animate(m, dt) {
    const g = m.group, pr = m.parts, spd = Math.hypot(m.vel.x, m.vel.z);
    g.position.set(m.pos.x, m.pos.y + (m.def.fly ? 0.0 : 0), m.pos.z); if (m.rider === this.game.player) { const P = this.game.player; P.pos.x = m.pos.x; P.pos.z = m.pos.z; P.pos.y = m.pos.y + m.def.h * 0.75; P.vel.x = P.vel.y = P.vel.z = 0; P.fallDist = 0; }
    let dy = m.yaw - g.rotation.y; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283;
    g.rotation.y += dy * Math.min(1, 10 * dt);
    m.walk += spd * dt * 2.2; const sw = Math.sin(m.walk) * Math.min(1, spd * 0.5) * 0.9;
    const kind = m.def.m.kind;
    if (kind === 'biped') { if (pr.legs[0]) { pr.legs[0].rotation.x = sw; pr.legs[1].rotation.x = -sw; } if (!m.def.m.armsUp && !m.def.m.armsFold && pr.arms[0]) { pr.arms[0].rotation.x = -sw; pr.arms[1].rotation.x = sw; } else if (m.def.m.armsUp && pr.arms[0]) { const up = -1.4 + (m.armUp > 0 ? -0.3 : 0); pr.arms[0].rotation.x = up + sw * 0.1; pr.arms[1].rotation.x = up - sw * 0.1; } if (m.armUp > 0) { m.armUp -= dt; if (pr.arms[0] && !m.def.m.armsUp) { pr.arms[0].rotation.x = -2; pr.arms[1].rotation.x = -2; } } }
    else if (kind === 'quad' || kind === 'creeper' || kind === 'turtle') { const l = pr.legs; if (l.length === 4) { l[0].rotation.x = sw; l[3].rotation.x = sw; l[1].rotation.x = -sw; l[2].rotation.x = -sw; } }
    else if (kind === 'spider') pr.legs.forEach((l, i) => { l.rotation.y = Math.sin(m.walk + i) * 0.4 * Math.min(1, spd); });
    else if (kind === 'flyer') pr.legs.forEach((l, i) => { l.rotation.z = (i ? -1 : 1) * Math.sin(m.life * 14) * 0.6; });
    else if (kind === 'fish') { pr.legs[0].rotation.x = Math.sin(m.life * 6) * 0.4; g.rotation.x = -m.vel.y * 0.1; }
    if (m.sleeping && kind === 'biped') g.rotation.x = -1.4; else if (kind !== 'fish') g.rotation.x = 0;
    if (kind === 'blob' && m.type === 'slime') { const sq = m.ground ? 0.85 : 1.15; const s = m.size * 0.6; g.scale.set(s / sq, s * sq, s / sq); }
    if (pr.head && kind !== 'blob' && kind !== 'fish') { const P = this.game.player; const dx = P.pos.x - m.pos.x, dz = P.pos.z - m.pos.z; if (Math.hypot(dx, dz) < 8) { let a = Math.atan2(-dx, -dz) - g.rotation.y; while (a > Math.PI) a -= 6.283; while (a < -Math.PI) a += 6.283; pr.head.rotation.y = Math.max(-0.9, Math.min(0.9, a)); } else pr.head.rotation.y *= 0.9; }
    if (m.type === 'sheep' && m.sheared > 0) { /* skin only */ }
  }
  updateVehicle(m, dt) {
    const g = this.game, w = g.world, v = m.vel, p = m.pos, P = g.player, inp = g.input;
    if (m.def.vehicle === 'boat') {
      const inW = w.liquidAt(Math.floor(p.x), Math.floor(p.y + 0.2), Math.floor(p.z)) === 'water', above = w.liquidAt(Math.floor(p.x), Math.floor(p.y + 0.7), Math.floor(p.z)) === 'water';
      if (above) v.y += (3 - v.y) * Math.min(1, 4 * dt); else if (inW) v.y += (1.2 - v.y) * Math.min(1, 6 * dt); else v.y -= 25 * dt;
      let ax = 0; if (m.rider) { let dy = P.yaw - m.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; m.yaw += dy * Math.min(1, 2.5 * dt); ax = (inp.f ? 1 : 0) - (inp.b ? 0.5 : 0); }
      const sp = inW ? 8 : 1.2, tx = -Math.sin(m.yaw) * ax * sp, tz = -Math.cos(m.yaw) * ax * sp; v.x += (tx - v.x) * Math.min(1, 2 * dt); v.z += (tz - v.z) * Math.min(1, 2 * dt);
      const r = w.moveAABB(p, v, 0.7, 0.5, dt); void r;
    } else {
      const fl = Math.floor, onRail = (x, y, z) => { const id = w.getBlock(x, y, z); return id === B.rail || id === B.powered_rail; };
      const bx = fl(p.x), by = fl(p.y + 0.1), bz = fl(p.z);
      if (!onRail(bx, by, bz) && !(onRail(bx, by - 1, bz) && false)) { v.y -= 25 * dt; const r = w.moveAABB(p, v, 0.45, 0.6, dt); v.x *= 0.9; v.z *= 0.9; void r; }
      else {
        p.y = by + 0.06; v.y = 0; let dx = m.extra.dx || 0, dz = m.extra.dz || 0;
        const powered = w.getBlock(bx, by, bz) === B.powered_rail;
        if (m.rider) { const f = (inp.f ? 1 : 0) - (inp.b ? 1 : 0); if (f) { const lx = -Math.sin(P.yaw), lz = -Math.cos(P.yaw); if (Math.abs(lx) > Math.abs(lz)) { dx = Math.sign(lx) * f; dz = 0; } else { dz = Math.sign(lz) * f; dx = 0; } } }
        if (powered && (dx || dz)) { m.extra.spd = Math.min(12, (m.extra.spd || 0) + 8 * dt); }
        m.extra.spd = Math.max(0, (m.extra.spd || 0) + (m.rider && (inp.f || inp.b) ? 6 * dt : 0) - 2.5 * dt);
        m.extra.spd = Math.min(m.extra.spd, 10);
        if (m.extra.spd > 0.05 && (dx || dz)) {
          const nx = bx + dx, nz = bz + dz;
          const tryDirs = onRail(nx, by, nz) ? [[dx, dz]] : [[dz, dx], [-dz, -dx]].filter(([a, b]) => onRail(bx + a, by, bz + b));
          if (tryDirs.length && (onRail(nx, by, nz) || Math.abs(p.x - (bx + 0.5)) < 0.15 && Math.abs(p.z - (bz + 0.5)) < 0.15)) { dx = tryDirs[0][0]; dz = tryDirs[0][1]; }
          m.extra.dx = dx; m.extra.dz = dz;
          const stepx = dx * m.extra.spd * dt, stepz = dz * m.extra.spd * dt;
          const tx = p.x + stepx, tz = p.z + stepz;
          if (onRail(fl(tx), by, fl(tz))) { p.x = tx; p.z = tz; if (dx) p.z += (bz + 0.5 - p.z) * 0.3; if (dz) p.x += (bx + 0.5 - p.x) * 0.3; } else { p.x += (bx + 0.5 - p.x) * 0.5; p.z += (bz + 0.5 - p.z) * 0.5; m.extra.spd *= 0.3; }
          m.yaw = Math.atan2(-dx, -dz);
        }
      }
    }
    if (m.rider === P) { if (inp.sneak && !m.dismountLock) { this.dismount(P); } P.pos.x = p.x; P.pos.z = p.z; P.pos.y = p.y + 0.4; P.vel.x = P.vel.y = P.vel.z = 0; }
    m.group.position.set(p.x, p.y, p.z); m.group.rotation.y = m.yaw; m.mx = m.mz = 0;
    if (m.rider !== P && m.rider) m.rider = null;
  }
  trySpawn() {
    const g = this.game, P = g.player, w = g.world, dim = w.dim, rules = g.rules;
    if (!rules.mobSpawning || P.dead) return;
    const hostile = this.count('hostile'), passive = this.count('passive') + this.count('neutral');
    const night = g.isNight(), a = Math.random() * 6.28, r = 18 + Math.random() * 22, x = Math.floor(P.pos.x + Math.cos(a) * r), z = Math.floor(P.pos.z + Math.sin(a) * r);
    if (!w.chunks.has((x >> 4) + ',' + (z >> 4))) return;
    let y = w.groundY(x, z, Math.min(127, Math.floor(P.pos.y) + 14)); if (y < 0) return;
    if (dim === 'nether') { const cands = []; for (let yy = 125; yy > 33; yy--) { if (w.isSolid(x, yy, z) && !w.isSolid(x, yy + 1, z) && !w.isSolid(x, yy + 2, z)) cands.push(yy); } if (!cands.length) return; y = cands[Math.floor(Math.random() * cands.length)]; }
    if (dim === 'end') { y = w.groundY(x, z, 100); if (y < 0) return; }
    const below = w.getBlock(x, y, z), wet = w.liquidAt(x, y + 1, z) === 'water' || below === B.water;
    const biome = BIOMES[w.biomeAt(x, z)]?.k;
    const pool = [];
    for (const d of Object.values(T)) {
      const s = d.spawn; if (!s || s.dim !== dim && !(dim === 'end' && d.spawnEnd)) continue; if (s.w <= 0 && dim !== 'end') continue;
      if (s.biomes && !s.biomes.includes(biome)) continue;
      if (d.cat === 'hostile') { if (hostile >= (dim === 'end' ? 16 : 14) || rules.difficulty === 'peaceful') continue; if (s.night && dim === 'overworld') { const dark = !w.skyExposed(x, y + 1, z) || night; if (!dark) continue; } if (s.sky && (!night || w.groundY(x, z) < 0)) continue; }
      else { if (passive >= 18 || dim !== 'overworld') continue; if (s.day && night) continue; }
      if (s.water !== wet && (s.water || wet) && !d.water) continue; if (s.water && !wet) continue; if (!s.water && wet) continue;
      if (!s.water && d.cat !== 'hostile' && below !== B.grass && below !== B.sand && below !== B.snow) continue;
      pool.push([d, dim === 'end' && d.type !== 'enderman' ? s.w : (dim === 'end' ? 12 : s.w)]);
    }
    if (dim === 'end') { const e = T.enderman; pool.length = 0; if (hostile < 14) pool.push([e, 10]); }
    if (!pool.length) return;
    let tot = pool.reduce((s, e) => s + e[1], 0), rr = Math.random() * tot, pick = pool[0][0]; for (const [d, wt] of pool) { rr -= wt; if (rr <= 0) { pick = d; break; } }
    const s = pick.spawn || {}, n = s.pack ? s.pack[0] + Math.floor(Math.random() * (s.pack[1] - s.pack[0] + 1)) : 1;
    if (Math.hypot(P.pos.x - x, P.pos.z - z) < 12) return;
    if (pick.spawn?.air) { const yy = 50 + Math.floor(Math.random() * 40); if (w.isSolid(x, yy, z) || w.isSolid(x + 3, yy, z) || w.isSolid(x, yy + 3, z) || !w.loadedAround(x, z, 0)) return; for (let i = 0; i < 1; i++) this.spawn(pick.k, x + 0.5, yy, z + 0.5); return; }
    if (pick.spawn?.sky) { this.spawn(pick.k, x + 0.5, P.pos.y + 20, z + 0.5); return; }
    for (let i = 0; i < n; i++) this.spawn(pick.k, x + 0.5 + (Math.random() - 0.5) * 3, y + 1.1, z + 0.5 + (Math.random() - 0.5) * 3);
  }
  serialize() {
    return this.list.filter((m) => !m.dead && (m.def.cat !== 'hostile' || m.keep || m.def.boss)).slice(0, 120).map((m) => ({ type: m.type, x: m.pos.x, y: m.pos.y, z: m.pos.z, hp: m.hp, baby: m.baby, tame: m.tame, owner: m.owner, prof: m.prof, size: m.size, home: m.home, saddled: m.saddled, trades: m.trades, bed: m.bed }));
  }
  deserialize(a) { for (const o of a || []) { const m = this.spawn(o.type, o.x, o.y, o.z, o); if (m) { m.hp = o.hp; m.bed = o.bed; if (o.type === 'villager' && o.trades) m.trades = o.trades; } } }
}
export const MOB_LIST = Object.keys(T);
