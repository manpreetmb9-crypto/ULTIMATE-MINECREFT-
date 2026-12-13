// Redstone engine: sources, dust propagation, repeaters, lamps, doors, pistons, TNT, dispensers, droppers, observers, hoppers
import { B, BLOCKS, ITEMS } from './blocks.js';
import { UNLOADED } from './world.js';
import { canSmelt } from './crafting.js';

export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const N6 = DIRS;
const DIAG = [[1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1], [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1]];
export function dirFromLook(look, allowVertical = true) {
  const [x, y, z] = look; if (allowVertical && Math.abs(y) > 0.75) return y > 0 ? 2 : 3;
  return Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 1) : (z > 0 ? 4 : 5);
}
const key = (x, y, z) => `${x},${y},${z}`;

export class Redstone {
  constructor(game) { this.game = game; this.queue = new Map(); this.applying = false; this.plates = new Set(); this.hoppers = new Set(); this.timers = []; this.ht = 0; this.pt = 0; }
  reset() { this.queue.clear(); this.plates.clear(); this.hoppers.clear(); this.timers = []; }
  meta(x, y, z) { const w = this.game.world, k = key(x, y, z); let m = w.meta.get(k); if (!m) { m = {}; w.meta.set(k, m); } return m; }
  onBlockChange(x, y, z, id, old) {
    if (this.applying) return;
    const w = this.game.world;
    if (id === B.hopper) this.hoppers.add(key(x, y, z)); if (old === B.hopper) this.hoppers.delete(key(x, y, z));
    let rel = !!(BLOCKS[id]?.rs || id === B.tnt || BLOCKS[old]?.rs || old === B.tnt);
    for (const [dx, dy, dz] of N6) {
      const nid = w.getBlock(x + dx, y + dy, z + dz);
      if (nid === B.observer) { const m = this.meta(x + dx, y + dy, z + dz), d = DIRS[m.dir ?? 4]; if (x + dx + d[0] === x && y + dy + d[1] === y && z + dz + d[2] === z) { m.pulse = 0.2; this.timers.push([0.22, x + dx, y + dy, z + dz]); this.queue.set(key(x + dx, y + dy, z + dz), [x + dx, y + dy, z + dz]); } }
      if (nid !== UNLOADED && (BLOCKS[nid]?.rs || nid === B.tnt)) rel = true;
    }
    if (rel) this.queue.set(key(x, y, z), [x, y, z]);
  }
  interact(x, y, z) {
    const w = this.game.world, id = w.getBlock(x, y, z), g = this.game;
    switch (id) {
      case B.lever: case B.lever_on: w.setBlock(x, y, z, id === B.lever ? B.lever_on : B.lever); g.sound('click'); return true;
      case B.button: w.setBlock(x, y, z, B.button_on); this.timers.push([1, x, y, z]); g.sound('click'); return true;
      case B.door: case B.door_open: w.setBlock(x, y, z, id === B.door ? B.door_open : B.door); g.sound('click'); return true;
      default: return false;
    }
  }
  tick(dt) {
    const w = this.game.world, g = this.game;
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i]; t[0] -= dt; if (t[0] > 0) continue; this.timers.splice(i, 1);
      const [, x, y, z] = t, id = w.getBlock(x, y, z);
      if (id === B.button_on) w.setBlock(x, y, z, B.button); const m = w.meta.get(key(x, y, z)); if (m && m.pulse) { m.pulse = 0; this.queue.set(key(x, y, z), [x, y, z]); }
    }
    this.pt -= dt;
    if (this.pt <= 0) {
      this.pt = 0.15; const pressed = new Set(), P = g.player;
      const add = (px, py, pz) => { const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz); const id = w.getBlock(bx, by, bz); if (id === B.pressure_plate || id === B.pressure_plate_on) pressed.add(key(bx, by, bz)); };
      add(P.pos.x, P.pos.y + 0.05, P.pos.z); for (const m of g.mobs.list) if (!m.dead) add(m.pos.x, m.pos.y + 0.05, m.pos.z); for (const e of g.drops.list) add(e.pos.x, e.pos.y, e.pos.z);
      for (const k of pressed) if (!this.plates.has(k)) { const [x, y, z] = k.split(',').map(Number); this.plates.add(k); w.setBlock(x, y, z, B.pressure_plate_on); g.sound('click'); }
      for (const k of [...this.plates]) if (!pressed.has(k)) { this.plates.delete(k); const [x, y, z] = k.split(',').map(Number); if (w.getBlock(x, y, z) === B.pressure_plate_on) w.setBlock(x, y, z, B.pressure_plate); }
    }
    let n = 0; for (const [k, p] of this.queue) { this.queue.delete(k); this.recompute(p[0], p[1], p[2]); if (++n > 12) break; }
    this.ht -= dt; if (this.ht <= 0) { this.ht = 0.4; this.tickHoppers(); }
  }
  emits(c, tx, ty, tz) {
    const id = c.id, d = c.d;
    if (id === B.lever_on || id === B.button_on || id === B.pressure_plate_on) return true;
    if (d.rs === 'repeater' && c.on) { const dd = DIRS[c.dir]; return c.x + dd[0] === tx && c.y + dd[1] === ty && c.z + dd[2] === tz; }
    if (id === B.observer && c.pulse) { const dd = DIRS[c.dir]; return c.x - dd[0] === tx && c.y - dd[1] === ty && c.z - dd[2] === tz; }
    return false;
  }
  recompute(sx, sy, sz) {
    const w = this.game.world, g = this.game, region = new Map(), stack = [[sx, sy, sz]];
    for (const [dx, dy, dz] of N6) stack.push([sx + dx, sy + dy, sz + dz]);
    while (stack.length && region.size < 700) {
      const [a, b, c] = stack.pop(), k = key(a, b, c); if (region.has(k)) continue;
      const id = w.getBlock(a, b, c); if (id === UNLOADED) continue; const d = BLOCKS[id]; if (!d || !(d.rs || id === B.tnt)) continue;
      const cell = { x: a, y: b, z: c, id, d, dir: w.meta.get(k)?.dir ?? 4, pulse: w.meta.get(k)?.pulse, on: false, lv: 0 }; region.set(k, cell);
      for (const [dx, dy, dz] of N6) stack.push([a + dx, b + dy, c + dz]); if (d.rs === 'dust') for (const [dx, dy, dz] of DIAG) stack.push([a + dx, b + dy, c + dz]);
    }
    const cells = [...region.values()], dust = cells.filter((c) => c.d.rs === 'dust'), reps = cells.filter((c) => c.d.rs === 'repeater');
    const dustAt = (x, y, z) => { const c = region.get(key(x, y, z)); return c && c.d.rs === 'dust' ? c : null; };
    const poweredCell = (x, y, z, exclude) => {
      for (const [dx, dy, dz] of N6) { const c = region.get(key(x + dx, y + dy, z + dz)); if (!c || c === exclude) continue; if (c.d.rs === 'dust') { if (c.lv > 0) return true; } else if (this.emits(c, x, y, z)) return true; }
      return false;
    };
    for (let it = 0; it < 24; it++) {
      let ch = false;
      for (const c of reps) { const dd = DIRS[c.dir], on = poweredCell(c.x - dd[0], c.y - dd[1], c.z - dd[2]) || ((region.get(key(c.x - dd[0], c.y - dd[1], c.z - dd[2])) || {}).lv > 0); if (on !== c.on) { c.on = on; ch = true; } }
      for (const c of dust) {
        let best = 0;
        for (const [dx, dy, dz] of N6) { const n = region.get(key(c.x + dx, c.y + dy, c.z + dz)); if (!n) continue; if (n.d.rs === 'dust') { if (n.lv - 1 > best) best = n.lv - 1; } else if (this.emits(n, c.x, c.y, c.z)) best = 15; }
        for (const [dx, dy, dz] of DIAG) { const n = dustAt(c.x + dx, c.y + dy, c.z + dz); if (n && n.lv - 1 > best) best = n.lv - 1; }
        if (best > c.lv) { c.lv = best; ch = true; }
      }
      if (!ch) break;
    }
    this.applying = true;
    try {
      for (const c of dust) { const want = c.lv > 0 ? B.redstone_dust_on : B.redstone_dust; if (c.id !== want) w.setBlock(c.x, c.y, c.z, want); }
      for (const c of cells) {
        const rs = c.d.rs; if (rs === 'dust' || rs === 'lever' || rs === 'button' || rs === 'plate' || rs === 'repeater' || rs === 'observer' || rs === 'hopper') continue;
        const p = poweredCell(c.x, c.y, c.z), m = this.meta(c.x, c.y, c.z), was = !!m.powered; m.powered = p;
        if (rs === 'lamp') { const want = p ? B.redstone_lamp_on : B.redstone_lamp; if (c.id !== want) { w.setBlock(c.x, c.y, c.z, want); if (p) g.flag('redstone_powered'); } }
        else if (rs === 'door') { if (p !== was) w.setBlock(c.x, c.y, c.z, p ? B.door_open : B.door); }
        else if (c.id === B.tnt) { if (p) { w.setBlock(c.x, c.y, c.z, 0); g.primeTnt(c.x + 0.5, c.y, c.z + 0.5, 3); } }
        else if (rs === 'piston') { if (p && !m.ext) { if (this.extend(c, m)) { m.ext = true; g.flag('redstone_powered'); g.sound('click'); } } else if (!p && m.ext) { this.retract(c); m.ext = false; } }
        else if ((rs === 'dispenser' || rs === 'dropper') && p && !was) this.fire(c);
      }
    } finally { this.applying = false; }
  }
  extend(c, m) {
    const w = this.game.world, [dx, dy, dz] = DIRS[c.dir ?? 4]; let n = 0;
    for (; n < 12; n++) { const id = w.getBlock(c.x + dx * (n + 1), c.y + dy * (n + 1), c.z + dz * (n + 1)); if (id === 0 || BLOCKS[id]?.liquid || BLOCKS[id]?.shape === 'cross') break; if (id === UNLOADED || BLOCKS[id].hard === Infinity || id === B.obsidian || id === B.piston_head) return false; }
    if (n >= 12) return false;
    for (let i = n; i >= 1; i--) { const id = w.getBlock(c.x + dx * i, c.y + dy * i, c.z + dz * i); w.setBlock(c.x + dx * (i + 1), c.y + dy * (i + 1), c.z + dz * (i + 1), id); }
    w.setBlock(c.x + dx, c.y + dy, c.z + dz, B.piston_head); void m; return true;
  }
  retract(c) {
    const w = this.game.world, [dx, dy, dz] = DIRS[c.dir ?? 4];
    if (w.getBlock(c.x + dx, c.y + dy, c.z + dz) === B.piston_head) {
      w.setBlock(c.x + dx, c.y + dy, c.z + dz, 0);
      if (c.d.sticky) { const id = w.getBlock(c.x + dx * 2, c.y + dy * 2, c.z + dz * 2); if (id !== 0 && id !== UNLOADED && !BLOCKS[id].liquid && BLOCKS[id].hard !== Infinity) { w.setBlock(c.x + dx, c.y + dy, c.z + dz, id); w.setBlock(c.x + dx * 2, c.y + dy * 2, c.z + dz * 2, 0); } }
    }
  }
  fire(c) {
    const g = this.game, w = g.world, e = w.ents.get(key(c.x, c.y, c.z)); if (!e) return; const [dx, dy, dz] = DIRS[c.dir ?? 4];
    const opts = e.items.map((s, i) => (s ? i : -1)).filter((i) => i >= 0); if (!opts.length) return; const i = opts[Math.floor(Math.random() * opts.length)], s = e.items[i];
    s.n--; const k = s.k; if (s.n <= 0) e.items[i] = null; g.sound('click', 0.6);
    if (k === 'tnt' && c.d.rs === 'dispenser') g.primeTnt(c.x + 0.5 + dx, c.y + 0.5 + dy, c.z + 0.5 + dz, 3);
    else g.drops.spawn(k, 1, c.x + 0.5 + dx * 0.9, c.y + 0.5 + dy * 0.9, c.z + 0.5 + dz * 0.9, { x: dx * 5, y: dy * 5 + 2, z: dz * 5 });
  }
  tickHoppers() {
    const g = this.game, w = g.world, P = g.player;
    for (const k of this.hoppers) {
      const [x, y, z] = k.split(',').map(Number); if (Math.hypot(x - P.pos.x, z - P.pos.z) > 60) continue; if (w.getBlock(x, y, z) !== B.hopper) { this.hoppers.delete(k); continue; }
      let e = w.ents.get(k); if (!e) { e = { type: 'hopper', items: new Array(5).fill(null) }; w.ents.set(k, e); }
      for (let i = g.drops.list.length - 1; i >= 0; i--) { const it = g.drops.list[i]; if (Math.abs(it.pos.x - (x + 0.5)) < 0.9 && Math.abs(it.pos.z - (z + 0.5)) < 0.9 && it.pos.y > y + 0.5 && it.pos.y < y + 2.2) { const left = this.putInto(e.items, it.k, it.n); if (left < it.n) { if (left <= 0) g.drops.removeAt(i); else it.n = left; break; } } }
      const above = w.ents.get(key(x, y + 1, z)); if (above && above.items && w.getBlock(x, y + 1, z) !== B.hopper) { const arr = above.type === 'furnace' ? [above.out] : above.items; for (let i = 0; i < arr.length; i++) { const s = arr[i]; if (s) { if (this.putInto(e.items, s.k, 1) === 0) { s.n--; if (s.n <= 0) { if (above.type === 'furnace') above.out = null; else above.items[i] = null; } } break; } } }
      const below = w.ents.get(key(x, y - 1, z)), bid = w.getBlock(x, y - 1, z);
      for (let i = 0; i < 5; i++) {
        const s = e.items[i]; if (!s) continue; let moved = false;
        if (below && below.items && (bid === B.chest || bid === B.shulker_box || bid === B.hopper || bid === B.dispenser || bid === B.dropper)) moved = this.putInto(below.items, s.k, 1) === 0;
        else if (below && below.type === 'furnace') { if (canSmelt(below.kind, s.k)) { if (!below.in || below.in.k === s.k && below.in.n < 64) { if (below.in) below.in.n++; else below.in = { k: s.k, n: 1 }; moved = true; } } else if (!below.fuel || below.fuel.k === s.k) { if (below.fuel) below.fuel.n++; else below.fuel = { k: s.k, n: 1 }; moved = true; } }
        else if (bid === B.chest && !below) { const ne = { type: 'chest', items: new Array(27).fill(null) }; w.ents.set(key(x, y - 1, z), ne); moved = this.putInto(ne.items, s.k, 1) === 0; }
        if (moved) { s.n--; if (s.n <= 0) e.items[i] = null; break; }
      }
    }
  }
  putInto(arr, k, n) {
    const ms = ITEMS[k]?.stack || 64, dur = ITEMS[k]?.dur;
    if (!dur) for (let i = 0; i < arr.length && n > 0; i++) { const s = arr[i]; if (s && s.k === k && !s.e && s.n < ms) { const t = Math.min(ms - s.n, n); s.n += t; n -= t; } }
    for (let i = 0; i < arr.length && n > 0; i++) if (!arr[i]) { const t = Math.min(ms, n); arr[i] = { k, n: t }; if (dur) arr[i].d = dur; n -= t; }
    return n;
  }
}
