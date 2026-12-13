// Boss fights (Ender Dragon, Wither), End Crystals, village raids, beacons
import * as THREE from 'three';
import { B, BLOCKS } from './blocks.js';
import { END_PILLARS } from './dimensions.js';
import { ck } from './world.js';

export function placeOffline(world, x, y, z, id) {
  if (world.chunks.has(ck(x >> 4, z >> 4))) return world.setBlock(x, y, z, id);
  const key = ck(x >> 4, z >> 4); let e = world.edits.get(key); if (!e) world.edits.set(key, (e = new Map())); e.set((x & 15) + (z & 15) * 16 + y * 256, id); return true;
}
const bx = (w, h, d, c, mats, emis) => { const m = new THREE.MeshLambertMaterial({ color: c }); if (emis) m.emissive = new THREE.Color(emis); mats.push(m); return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); };

export class Bosses {
  constructor(scene, game) {
    this.scene = scene; this.game = game; this.crystals = []; this.dragon = null; this.wither = null; this.raid = null; this.beacons = new Map(); this.tick = 0; this.clouds = [];
  }
  clear() {
    for (const c of this.crystals) { this.scene.remove(c.mesh); c.mesh.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); if (c.beam) { this.scene.remove(c.beam); c.beam.geometry.dispose(); } }
    this.crystals = [];
    for (const k of ['dragon', 'wither']) { const b = this[k]; if (b) { this.scene.remove(b.group); b.mats.forEach((m) => m.dispose()); this[k] = null; } }
    for (const b of this.beacons.values()) if (b.beam) { this.scene.remove(b.beam); b.beam.geometry.dispose(); b.beam.material.dispose(); }
    this.beacons.clear(); this.raid = null; this.clouds = []; this.game.ui?.setBossBar('dragon', null); this.game.ui?.setBossBar('wither', null); this.game.ui?.setBossBar('raid', null);
  }
  // ===== End fight =====
  enterEnd() {
    const g = this.game; if (g.flags.has('dragon_killed') || this.dragon) return;
    for (const p of END_PILLARS) this.spawnCrystal(p.x + 0.5, p.h + 2, p.z + 0.5);
    this.spawnDragon();
  }
  spawnCrystal(x, y, z) {
    const mats = [], g = new THREE.Group(); const a = bx(0.8, 0.8, 0.8, 0xd070ff, mats, 0x8030c0); a.rotation.set(0.6, 0.6, 0); g.add(a); const b = bx(1.1, 1.1, 1.1, 0xffffff, mats, 0xffffff); b.material.transparent = true; b.material.opacity = 0.25; g.add(b);
    g.position.set(x, y, z); this.scene.add(g); const c = { pos: { x, y, z }, mesh: g, mats, alive: true, beam: null }; this.crystals.push(c); return c;
  }
  spawnDragon() {
    const mats = [], root = new THREE.Group(), dk = 0x181820, parts = { neck: [], tail: [], wings: [] };
    const body = bx(3, 2.2, 5, dk, mats); root.add(body);
    const head = new THREE.Group(); const hm = bx(1.6, 1.4, 2.6, dk, mats); hm.position.z = -1.3; head.add(hm); const jaw = bx(1.4, 0.4, 2, 0x101018, mats); jaw.position.set(0, -0.6, -1.2); head.add(jaw);
    for (const sx of [-1, 1]) { const e = bx(0.3, 0.3, 0.1, 0xe040ff, mats, 0xe040ff); e.position.set(sx * 0.5, 0.2, -2.6); head.add(e); const h = bx(0.2, 0.5, 0.2, 0x303040, mats); h.position.set(sx * 0.5, 0.9, -0.4); head.add(h); }
    root.add(head); parts.head = head;
    for (let i = 0; i < 4; i++) { const s = bx(1.5 - i * 0.1, 1.5 - i * 0.1, 1.8, dk, mats); parts.neck.push(s); root.add(s); }
    for (let i = 0; i < 8; i++) { const s = bx(1.6 - i * 0.15, 1.5 - i * 0.12, 2, dk, mats); parts.tail.push(s); root.add(s); }
    for (const sx of [-1, 1]) { const w = new THREE.Group(); const w1 = bx(8, 0.3, 3.2, 0x22222c, mats); w1.position.x = sx * 4; w.add(w1); const w2 = bx(6, 0.25, 2.4, 0x1a1a24, mats); w2.position.set(sx * 11, 0, 0.3); w.add(w2); w.position.set(sx * 1.5, 0.8, -0.5); root.add(w); parts.wings.push(w); }
    root.scale.setScalar(1.1);
    this.scene.add(root);
    this.dragon = { group: root, mats, parts, pos: { x: 0, y: 90, z: 60 }, vel: { x: 0, y: 0, z: 0 }, hp: 200, max: 200, phase: 'circle', pt: 0, ang: 0, yaw: 0, trail: [], hurtT: 0, dying: 0, hitDone: false, shots: 0, name: 'Ender Dragon' };
    this.game.ui.setBossBar('dragon', { name: 'Ender Dragon', frac: 1, color: '#c040ff' });
    this.game.sound('dragon', 1, 1);
  }
  rayHit(ox, oy, oz, dx, dy, dz, reach) {
    let best = null;
    const test = (b, cx, cy, cz, r) => { const rx = cx - ox, ry = cy - oy, rz = cz - oz, t = rx * dx + ry * dy + rz * dz; if (t < 0 || t > reach) return; const px = ox + dx * t - cx, py = oy + dy * t - cy, pz = oz + dz * t - cz; if (px * px + py * py + pz * pz < r * r && (!best || t < best.dist)) best = { boss: b, dist: t }; };
    const D = this.dragon; if (D && D.dying === 0) { test(D, D.pos.x, D.pos.y, D.pos.z, 3.4); test(D, D.pos.x - Math.sin(D.yaw) * 5.5, D.pos.y, D.pos.z - Math.cos(D.yaw) * 5.5, 2); for (let i = 0; i < 3; i++) test(D, D.trail[Math.min(D.trail.length - 1, (i + 1) * 10)]?.x ?? D.pos.x, D.trail[Math.min(D.trail.length - 1, (i + 1) * 10)]?.y ?? D.pos.y, D.trail[Math.min(D.trail.length - 1, (i + 1) * 10)]?.z ?? D.pos.z, 2); }
    const W = this.wither; if (W) test(W, W.pos.x, W.pos.y + 1.5, W.pos.z, 1.6);
    for (const c of this.crystals) if (c.alive) test(c, c.pos.x, c.pos.y, c.pos.z, 1.1);
    return best;
  }
  hurt(b, dmg) {
    const g = this.game;
    if (b.alive !== undefined) { this.breakCrystal(b, true); return; }
    if (b.hurtT > 0 || b.dying) return; b.hurtT = 0.35; if (b.phase === 'perch') dmg *= 1.5; if (b === this.wither && b.hp < b.max / 2) dmg *= 0.6; if (b === this.wither && b.charge > 0) return;
    b.hp -= dmg; b.group.traverse((o) => { if (o.material?.emissive && !o.userData.keep) o.material.emissive.setHex(0x661111); });
    g.sound(b === this.dragon ? 'dragon' : 'wither', 0.6, 1.3); g.fx.burst(b.pos.x, b.pos.y, b.pos.z, 0xff2040, 8);
    if (b.hp <= 0) { if (b === this.dragon) { b.dying = 0.001; g.sound('dragon', 1, 0.5); } else this.killWither(); }
  }
  breakCrystal(c, byPlayer) {
    if (!c.alive) return; c.alive = false; this.scene.remove(c.mesh); if (c.beam) { this.scene.remove(c.beam); c.beam = null; }
    const g = this.game; g.explode(c.pos.x, c.pos.y, c.pos.z, 3, { noBlocks: false, glass: true, crystal: true }); if (byPlayer) g.stat('crystals');
    const D = this.dragon; if (D && Math.hypot(D.pos.x - c.pos.x, D.pos.y - c.pos.y, D.pos.z - c.pos.z) < 14) { D.hurtT = 0; this.hurt(D, 10); }
  }
  dragonCloud(x, y, z) { this.clouds.push({ x, y, z, t: 6 }); }
  killDragon(D) {
    const g = this.game, w = g.world;
    g.explode(D.pos.x, D.pos.y, D.pos.z, 5, { noBlocks: true }); g.player.addXp(12000); g.sound('explode', 1); g.say('The Ender Dragon has been defeated!'); g.flag('dragon_killed');
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) placeOffline(w, a, 65, b, B.end_portal);
    placeOffline(w, 0, 70, 0, B.dragon_egg); g.flag('egg');
    const ang = Math.random() * 6.28, gx = Math.round(Math.cos(ang) * 70), gz = Math.round(Math.sin(ang) * 70);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) placeOffline(w, gx + a, 74, gz + b, B.bedrock);
    placeOffline(w, gx, 75, gz, B.end_gateway); placeOffline(w, gx, 76, gz, B.end_gateway);
    g.endGate = { x: gx, z: gz };
    this.scene.remove(D.group); D.mats.forEach((m) => m.dispose()); this.dragon = null;
    this.game.ui.setBossBar('dragon', null);
    g.say('An End Gateway has appeared! The exit portal is open.');
  }
  // ===== Wither =====
  checkWitherBuild(x, y, z) {
    const w = this.game.world;
    for (const [ax, az] of [[1, 0], [0, 1]]) for (let o = -1; o <= 1; o++) {
      const cx = x - o * ax, cz = z - o * az; let ok = true;
      for (let k = -1; k <= 1 && ok; k++) { if (w.getBlock(cx + k * ax, y, cz + k * az) !== B.wither_skull || w.getBlock(cx + k * ax, y - 1, cz + k * az) !== B.soul_sand) ok = false; }
      if (ok && w.getBlock(cx, y - 2, cz) === B.soul_sand) {
        for (let k = -1; k <= 1; k++) { w.setBlock(cx + k * ax, y, cz + k * az, 0); w.setBlock(cx + k * ax, y - 1, cz + k * az, 0); } w.setBlock(cx, y - 2, cz, 0);
        this.spawnWither(cx + 0.5, y - 1, cz + 0.5); return true;
      }
    }
    return false;
  }
  spawnWither(x, y, z) {
    if (this.wither) return; const mats = [], root = new THREE.Group(), dk = 0x2a2a2e;
    const body = bx(0.8, 2, 0.5, dk, mats); body.position.y = 1.5; root.add(body); const heads = [];
    for (const [hx, s] of [[0, 0.9], [-0.9, 0.7], [0.9, 0.7]]) { const h = bx(s, s, s, 0x38383e, mats); h.position.set(hx, 2.9, 0); for (const e of [-0.2, 0.2]) { const ey = bx(0.15 * s, 0.12 * s, 0.05, 0xe8e8e8, mats, 0xffffff); ey.position.set(e * s, 0.1 * s, -s / 2); h.add(ey); } root.add(h); heads.push(h); }
    const bar = bx(2.2, 0.15, 0.3, dk, mats); bar.position.y = 2.3; root.add(bar); for (let i = 0; i < 3; i++) { const r = bx(1.6 - i * 0.3, 0.12, 0.3, 0xcfcfcf, mats); r.position.y = 2 - i * 0.35; root.add(r); } const tail = bx(0.35, 1.2, 0.35, dk, mats); tail.position.y = 0.5; root.add(tail);
    root.scale.setScalar(1.6); root.position.set(x, y, z); this.scene.add(root);
    this.wither = { group: root, mats, pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 }, hp: 300, max: 300, charge: 5, cd: 2, hurtT: 0, name: 'Wither', heads, isWither: true, ang: 0 };
    this.game.ui.setBossBar('wither', { name: 'Wither', frac: 0.05, color: '#6a6a7a' });
    this.game.sound('wither', 1, 0.8); this.game.say('The Wither has awoken!');
  }
  killWither() {
    const g = this.game, W = this.wither; if (!W) return; g.explode(W.pos.x, W.pos.y + 2, W.pos.z, 3, { noBlocks: true }); g.drops.spawn('nether_star', 1, W.pos.x, W.pos.y + 1, W.pos.z);
    g.player.addXp(50); g.flag('wither_killed'); g.say('The Wither has been defeated!');
    this.scene.remove(W.group); W.mats.forEach((m) => m.dispose()); this.wither = null;
    g.ui.setBossBar('wither', null);
  }
  // ===== Raids =====
  startRaid(pos) {
    const g = this.game; if (this.raid || g.rules.difficulty === 'peaceful' || g.world.dim !== 'overworld') return false;
    this.raid = { wave: 0, waves: 3, mobs: [], timer: 4, center: { x: pos?.x ?? g.player.pos.x, z: pos?.z ?? g.player.pos.z }, total: 1 };
    g.say('A raid is approaching the village!'); g.ui.setBossBar('raid', { name: 'Raid', frac: 1, color: '#c03030' }); return true;
  }
  spawnWave() {
    const r = this.raid, g = this.game, P = g.player, n = 3 + r.wave * 2; r.wave++; r.mobs = [];
    for (let i = 0; i < n + (r.wave > 1 ? 1 : 0); i++) {
      const a = Math.random() * 6.28, d = 24 + Math.random() * 8, x = Math.floor(P.pos.x + Math.cos(a) * d), z = Math.floor(P.pos.z + Math.sin(a) * d), y = g.world.groundY(x, z, Math.floor(P.pos.y) + 12); if (y < 0) continue;
      const type = r.wave >= 2 && i % 4 === 3 ? 'witch' : 'pillager'; const m = g.mobs.spawn(type, x + 0.5, y + 1.1, z + 0.5); if (m) { m.keep = true; m.angry = 999; r.mobs.push(m); }
    }
    if (!r.mobs.length) { r.wave--; r.timer = 2; return; }
    r.total = r.mobs.length; g.say(`Raid wave ${r.wave}/${r.waves}!`); g.sound('villager', 1, 0.5);
  }
  // ===== Beacons =====
  registerBeacon(x, y, z) { const k = `${x},${y},${z}`; if (!this.beacons.has(k)) this.beacons.set(k, { x, y, z, level: 0, beam: null }); }
  beaconLevel(x, y, z) {
    const w = this.game.world; let lvl = 0;
    for (let l = 1; l <= 4; l++) { let ok = true; for (let dx = -l; dx <= l && ok; dx++) for (let dz = -l; dz <= l; dz++) { const id = w.getBlock(x + dx, y - l, z + dz); if (id !== B.iron_block && id !== B.gold_block && id !== B.diamond_block && id !== B.emerald_block && id !== B.netherite_block) { ok = false; break; } } if (ok) lvl = l; else break; }
    return lvl;
  }
  // ===== update =====
  update(dt) {
    const g = this.game, P = g.player, w = g.world; this.tick += dt;
    const bossActive = !!(this.dragon || this.wither || this.raid);
    g.audioBoss?.(bossActive && (this.dragon || this.wither));
    // crystals
    const D = this.dragon;
    for (const c of this.crystals) { if (!c.alive) continue; c.mesh.rotation.y += dt; c.mesh.position.y = c.pos.y + Math.sin(this.tick * 2) * 0.15; if (D && !D.dying) { if (!c.beam) { const gm = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]); c.beam = new THREE.Line(gm, new THREE.LineBasicMaterial({ color: 0xff60ff })); this.scene.add(c.beam); } const pa = c.beam.geometry.attributes.position; pa.setXYZ(0, c.pos.x, c.pos.y, c.pos.z); pa.setXYZ(1, D.pos.x, D.pos.y, D.pos.z); pa.needsUpdate = true; D.hp = Math.min(D.max, D.hp + dt * 1.0); } else if (c.beam) c.beam.visible = false; }
    if (D) this.updateDragon(D, dt);
    if (this.wither) this.updateWither(this.wither, dt);
    // dragon clouds
    for (let i = this.clouds.length - 1; i >= 0; i--) { const c = this.clouds[i]; c.t -= dt; if (Math.random() < dt * 20) g.fx.burst(c.x + (Math.random() - 0.5) * 5, c.y + 0.3, c.z + (Math.random() - 0.5) * 5, 0xb030e0, 1); if (Math.hypot(P.pos.x - c.x, P.pos.z - c.z) < 3 && Math.abs(P.pos.y - c.y) < 3) { c.hit = (c.hit || 0) + dt; if (c.hit > 0.5) { c.hit = 0; g.hurtPlayer(2, 'magic'); } } if (c.t <= 0) this.clouds.splice(i, 1); }
    // raid
    const r = this.raid;
    if (r) {
      r.mobs = r.mobs.filter((m) => !m.dead && g.mobs.list.includes(m));
      if (r.wave > 0) g.ui.setBossBar('raid', { name: `Raid - Wave ${r.wave}/${r.waves}`, frac: Math.max(0.02, r.mobs.length / (r.total || 1)), color: '#c03030' });
      if (P.dead) { this.raid = null; g.ui.setBossBar('raid', null); }
      else if (!r.mobs.length) { r.timer -= dt; if (r.timer <= 0) { if (r.wave >= r.waves) { g.flag('raid_won'); g.say('Victory! You are the Hero of the Village!'); for (let i = 0; i < 12; i++) g.drops.spawn('emerald', 1, P.pos.x, P.pos.y + 1, P.pos.z); g.player.addXp(100); this.raid = null; g.ui.setBossBar('raid', null); } else { this.spawnWave(); r.timer = 6; } } }
    }
    // beacons
    this.bt = (this.bt || 0) - dt;
    if (this.bt <= 0) {
      this.bt = 1.5;
      for (const [k, b] of [...this.beacons]) {
        if (w.getBlock(b.x, b.y, b.z) !== B.beacon) { if (b.beam) { this.scene.remove(b.beam); b.beam.geometry.dispose(); } this.beacons.delete(k); continue; }
        b.level = this.beaconLevel(b.x, b.y, b.z); let clear = true; for (let y = b.y + 1; y < 128; y++) if (w.isSolid(b.x, y, b.z)) { clear = false; break; }
        const on = b.level > 0 && clear;
        if (on && !b.beam) { b.beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 160, 0.35), new THREE.MeshBasicMaterial({ color: 0x80f0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); b.beam.position.set(b.x + 0.5, b.y + 81, b.z + 0.5); this.scene.add(b.beam); }
        if (!on && b.beam) { this.scene.remove(b.beam); b.beam.geometry.dispose(); b.beam = null; }
        if (on) { g.flag('beacon_built'); if (Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < 10 + b.level * 10) { P.fx.speed = Math.max(P.fx.speed, 6); if (b.level >= 3) P.fx.regen = Math.max(P.fx.regen, 6); if (b.level >= 4) P.fx.strength = Math.max(P.fx.strength, 6); } }
      }
    }
  }
  updateDragon(D, dt) {
    const g = this.game, P = g.player, p = D.pos, v = D.vel;
    if (D.hurtT > 0) { D.hurtT -= dt; if (D.hurtT <= 0) D.group.traverse((o) => { if (o.material?.emissive && o.material.color.getHex() === 0x181820 || o.material?.color?.getHex?.() === 0x22222c || o.material?.color?.getHex?.() === 0x1a1a24) o.material.emissive.setHex(0); }); }
    if (D.dying) {
      D.dying += dt; p.y += 2 * dt; D.group.rotation.z += dt * 0.5; if (Math.random() < dt * 30) g.fx.burst(p.x + (Math.random() - 0.5) * 6, p.y + (Math.random() - 0.5) * 3, p.z + (Math.random() - 0.5) * 6, 0xe060ff, 6);
      g.ui.setBossBar('dragon', { name: 'Ender Dragon', frac: 0.001, color: '#c040ff' });
      D.group.position.set(p.x, p.y, p.z); if (D.dying > 7) this.killDragon(D); return;
    }
    D.pt += dt; let tx, ty, tz, spd = 14;
    const dP = Math.hypot(P.pos.x - p.x, P.pos.y - p.y, P.pos.z - p.z);
    switch (D.phase) {
      case 'circle': D.ang += dt * 0.32; tx = Math.cos(D.ang) * 44; tz = Math.sin(D.ang) * 44; ty = 82 + Math.sin(D.ang * 3) * 7; spd = 15;
        if (D.pt > 9 + Math.random() * 3 && !P.dead) { const r = Math.random(); D.phase = D.hp < D.max * 0.5 && r < 0.4 ? 'perch' : r < 0.6 ? 'fire' : 'dive'; D.pt = 0; D.hitDone = false; D.shots = 0; }
        break;
      case 'dive': tx = P.pos.x; ty = P.pos.y + 1.2; tz = P.pos.z; spd = 24;
        if (dP < 5 && !D.hitDone) { D.hitDone = true; g.hurtPlayer(12, 'mob', null); P.vel.x += (P.pos.x - p.x) * 1.4; P.vel.z += (P.pos.z - p.z) * 1.4; P.vel.y = 9; g.sound('dragon', 0.8, 1.2); }
        if (D.pt > 6 || (D.hitDone && dP > 12)) { D.phase = 'circle'; D.pt = 0; D.ang = Math.atan2(p.z, p.x); }
        break;
      case 'fire': { const a = D.pt * 0.5; tx = P.pos.x + Math.cos(a) * 28; tz = P.pos.z + Math.sin(a) * 28; ty = P.pos.y + 14; spd = 12; D.fireT = (D.fireT || 0) - dt;
        if (D.fireT <= 0 && dP < 50) { D.fireT = 1.3; g.projectiles.shoot('dragon', { x: p.x, y: p.y, z: p.z }, { x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, D, 16, 0.02); g.sound('fire', 0.8); D.shots++; }
        if (D.pt > 9) { D.phase = 'circle'; D.pt = 0; } break; }
      case 'perch': tx = 0; tz = 0; ty = 69; spd = 12;
        if (Math.hypot(p.x, p.z) < 6 && Math.abs(p.y - 69) < 5) { v.x *= 0.8; v.z *= 0.8; D.perched = (D.perched || 0) + dt; D.fireT = (D.fireT || 0) - dt; if (D.fireT <= 0 && dP < 30) { D.fireT = 1.5; g.projectiles.shoot('dragon', { x: p.x, y: p.y + 1, z: p.z - 3 }, { x: P.pos.x, y: P.pos.y, z: P.pos.z }, D, 14, 0.02); } if (D.perched > 10) { D.perched = 0; D.phase = 'circle'; D.pt = 0; } }
        break;
      default: tx = 0; ty = 80; tz = 0;
    }
    const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, l = Math.hypot(dx, dy, dz) || 1;
    v.x += ((dx / l) * spd - v.x) * Math.min(1, 1.4 * dt); v.y += ((dy / l) * spd - v.y) * Math.min(1, 1.4 * dt); v.z += ((dz / l) * spd - v.z) * Math.min(1, 1.4 * dt);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (D.phase !== 'perch') { const sp = Math.hypot(v.x, v.z); if (sp > 0.5) D.yaw = Math.atan2(-v.x, -v.z); }
    D.trail.unshift({ x: p.x, y: p.y, z: p.z }); if (D.trail.length > 140) D.trail.pop();
    const grp = D.group; grp.position.set(p.x, p.y, p.z); grp.rotation.set(Math.max(-0.5, Math.min(0.5, v.y * 0.03)), D.yaw, 0, 'YXZ');
    const flap = Math.sin(this.tick * (D.phase === 'perch' ? 2 : 4)) * 0.6; D.parts.wings[0].rotation.z = flap; D.parts.wings[1].rotation.z = -flap;
    D.parts.head.position.set(0, 0.3, -2.5); D.parts.head.rotation.x = Math.sin(this.tick * 1.5) * 0.1;
    const place = (mesh, tpos) => { const ex = (tpos.x - p.x) / 1.1, ey = (tpos.y - p.y) / 1.1, ez = (tpos.z - p.z) / 1.1; const c = Math.cos(-D.yaw), s = Math.sin(-D.yaw); mesh.position.set(ex * c + ez * s, ey, -ex * s + ez * c); };
    D.parts.neck.forEach((m, i) => { m.position.set(0, 0.35 + i * 0.1, -(2.2 - i * 0.55)); });
    D.parts.tail.forEach((m, i) => { const t = D.trail[Math.min(D.trail.length - 1, 12 + i * 8)]; if (t) place(m, t); m.position.y -= 0.1 * i; });
    if (D.phase === 'perch') grp.rotation.x = 0;
    g.ui.setBossBar('dragon', { name: 'Ender Dragon', frac: Math.max(0.01, D.hp / D.max), color: '#c040ff' });
    if (dP < 3.5 && D.phase !== 'dive') { g.hurtPlayer(6, 'mob', null); P.vel.y = 6; P.vel.x += (P.pos.x - p.x) * 1.5; P.vel.z += (P.pos.z - p.z) * 1.5; }
  }
  updateWither(W, dt) {
    const g = this.game, P = g.player, p = W.pos, v = W.vel;
    if (W.hurtT > 0) W.hurtT -= dt;
    if (W.charge > 0) { W.charge -= dt; g.ui.setBossBar('wither', { name: 'Wither', frac: Math.min(1, 1 - W.charge / 5) * 0.1 + 0.02, color: '#9a9aaa' }); W.group.position.y += dt * 0.2; W.group.children.forEach((c) => { if (c.material) c.material.emissive?.setHex(Math.floor(W.charge * 6) % 2 ? 0x777777 : 0); }); if (W.charge <= 0) { g.explode(p.x, p.y + 1, p.z, 3, { noBlocks: false, fromMob: true }); W.group.children.forEach((c) => c.material?.emissive?.setHex(0)); } return; }
    W.ang += dt * 0.5; const tx = P.pos.x + Math.cos(W.ang) * 9, tz = P.pos.z + Math.sin(W.ang) * 9, ty = P.pos.y + 6 + Math.sin(W.ang * 2) * 2;
    const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, l = Math.hypot(dx, dy, dz) || 1;
    v.x += ((dx / l) * 6 - v.x) * Math.min(1, dt); v.y += ((dy / l) * 6 - v.y) * Math.min(1, dt); v.z += ((dz / l) * 6 - v.z) * Math.min(1, dt);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; W.group.position.set(p.x, p.y, p.z);
    const yaw = Math.atan2(-(P.pos.x - p.x), -(P.pos.z - p.z)); W.group.rotation.y = yaw;
    W.cd -= dt; if (W.cd <= 0 && !P.dead) { W.cd = W.hp < W.max / 2 ? 1.1 : 1.8; for (const h of W.heads.slice(0, W.hp < W.max / 2 ? 3 : 1)) { g.projectiles.shoot('wskull', { x: p.x + (h.position.x) * 1.6 * Math.cos(yaw), y: p.y + 4.4, z: p.z - h.position.x * 1.6 * Math.sin(yaw) }, { x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, W, 14, 0.03); } g.sound('wither', 0.7, 1.4); }
    if (W.hp < W.max / 2 && Math.random() < dt * 0.1) W.hp = Math.min(W.max, W.hp + 3);
    g.ui.setBossBar('wither', { name: 'Wither', frac: Math.max(0.01, W.hp / W.max), color: '#9a9aaa' });
    for (const m of g.mobs.list) if (!m.dead && m.def.cat !== 'vehicle' && Math.hypot(m.pos.x - p.x, m.pos.y - p.y - 2, m.pos.z - p.z) < 2.2) g.mobs.hurt(m, 2, { from: 'force' });
  }
  onMobDeath() {}
  serialize() { return { dragon: this.dragon ? { hp: this.dragon.hp } : null, crystals: this.crystals.filter((c) => c.alive).map((c) => c.pos), beacons: [...this.beacons.keys()], endGate: this.game.endGate || null, wither: !!this.wither }; }
  deserialize(o, dim) {
    if (!o) return; if (o.endGate) this.game.endGate = o.endGate;
    for (const k of o.beacons || []) { const [x, y, z] = k.split(',').map(Number); this.registerBeacon(x, y, z); }
    if (dim === 'end' && o.dragon && !this.game.flags.has('dragon_killed')) { for (const c of o.crystals || []) this.spawnCrystal(c.x, c.y, c.z); this.spawnDragon(); if (this.dragon) this.dragon.hp = o.dragon.hp; }
  }
}
export { BLOCKS };
