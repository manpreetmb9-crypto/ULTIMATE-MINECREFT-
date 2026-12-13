// World container: chunk streaming, block access, edits, physics, raycasting
import { B, BLOCKS, isSolidId } from './blocks.js';
import { createGenerator, CH, HEIGHT } from './dimensions.js';

export const UNLOADED = 255;
const skyBlock = new Uint8Array(256);
for (const b of BLOCKS) skyBlock[b.id] = b.id !== 0 && (b.opaque || b.liquid || b.key.includes('leaves')) ? 1 : 0;
export const ck = (cx, cz) => cx + ',' + cz;

export class World {
  constructor({ dim = 'overworld', seed = 1, opts = {}, workers = null } = {}) {
    this.dim = dim; this.seed = seed; this.opts = opts;
    this.gen = createGenerator(dim, seed, opts);
    this.chunks = new Map(); this.pending = new Set(); this.ready = [];
    this.edits = new Map(); this.meta = new Map(); this.ents = new Map(); this.loot = new Map();
    this.spawners = new Map();
    this.populated = new Set(); this.workers = workers; this.rr = 0; this.wanted = []; this.lastKey = '';
    this.onLoad = null; this.onUnload = null; this.onDirty = null; this.onBlock = null;
    if (workers) {
      workers.forEach((w) => {
        w.onmessage = (e) => {
          if (e.data.dim === this.dim && e.data.seed === this.seed) this.ready.push(e.data);
          else this.pending.delete(ck(e.data.cx, e.data.cz));
        };
        w.onerror = () => { this.workers = null; };
      });
    }
  }

  dispose() {
    if (this.workers) this.workers.forEach((w) => { w.onmessage = null; });
    this.chunks.clear();
    this.ready.length = 0;
  }

  // ---- block access ----
  getBlock(x, y, z) {
    if (y < 0 || y >= HEIGHT) return 0;
    const c = this.chunks.get(ck(x >> 4, z >> 4));
    if (!c) return UNLOADED;
    return c.data[(x & 15) + (z & 15) * 16 + y * 256];
  }

  isSolid(x, y, z) {
    const id = this.getBlock(x, y, z);
    return id === UNLOADED || isSolidId[id] === 1;
  }

  setBlock(x, y, z, id, record = true) {
    if (y < 0 || y >= HEIGHT) return false;
    const cx = x >> 4, cz = z >> 4, c = this.chunks.get(ck(cx, cz));
    if (!c) return false;
    const idx = (x & 15) + (z & 15) * 16 + y * 256;
    const old = c.data[idx];
    if (old === id) return false;
    c.data[idx] = id;
    if (record) {
      let e = this.edits.get(ck(cx, cz));
      if (!e) this.edits.set(ck(cx, cz), (e = new Map()));
      e.set(idx, id);
    }
    const hi = (x & 15) + (z & 15) * 16, hm = c.hmap;
    if (skyBlock[id] && y + 1 > hm[hi]) hm[hi] = y + 1;
    else if (!skyBlock[id] && y + 1 === hm[hi]) {
      let h = y;
      while (h > 0 && !skyBlock[c.data[hi + (h - 1) * 256]]) h--;
      hm[hi] = h;
    }
    this.markDirty(c);
    if ((x & 15) === 0) this.markDirtyAt(cx - 1, cz);
    if ((x & 15) === 15) this.markDirtyAt(cx + 1, cz);
    if ((z & 15) === 0) this.markDirtyAt(cx, cz - 1);
    if ((z & 15) === 15) this.markDirtyAt(cx, cz + 1);
    if (this.onBlock) this.onBlock(x, y, z, id, old);
    return true;
  }

  markDirtyAt(cx, cz) { const c = this.chunks.get(ck(cx, cz)); if (c) this.markDirty(c); }
  markDirty(c) { c.dirty = true; if (this.onDirty) this.onDirty(c); }
  biomeAt(x, z) { const c = this.chunks.get(ck(x >> 4, z >> 4)); return c ? c.biomes[(x & 15) + (z & 15) * 16] : 0; }
  skyExposed(x, y, z) { const c = this.chunks.get(ck(x >> 4, z >> 4)); if (!c) return true; return y + 1 >= c.hmap[(x & 15) + (z & 15) * 16]; }
  topY(x, z) { const c = this.chunks.get(ck(x >> 4, z >> 4)); if (!c) return -1; return c.hmap[(x & 15) + (z & 15) * 16] - 1; }
  groundY(x, z, fromY = HEIGHT - 1) {
    for (let y = Math.min(fromY, HEIGHT - 1); y > 0; y--) {
      const id = this.getBlock(x, y, z);
      if (id === UNLOADED) return -1;
      if (isSolidId[id]) return y;
    }
    return -1;
  }
  liquidAt(x, y, z) { const id = this.getBlock(x, y, z); return id === B.water ? 'water' : id === B.lava ? 'lava' : null; }

  // ---- chunk streaming ----
  ingest(r) {
    const key = ck(r.cx, r.cz);
    this.pending.delete(key);
    if (this.chunks.has(key)) return;
    const c = { cx: r.cx, cz: r.cz, data: r.data, biomes: r.biomes, hmap: new Uint8Array(256), dirty: true, mesh: null, light: null, lod: 0 };
    const ed = this.edits.get(key);
    if (ed) for (const [i, id] of ed) c.data[i] = id;
    for (let i = 0; i < 256; i++) {
      let h = HEIGHT - 1;
      while (h > 0 && !skyBlock[c.data[i + h * 256]]) h--;
      c.hmap[i] = h + (skyBlock[c.data[i + h * 256]] ? 1 : 0);
    }
    const ox = r.cx * 16, oz = r.cz * 16;
    for (const [x, y, z, t] of r.extras.loot) if (!this.loot.has(`${x},${y},${z}`) && !this.ents.has(`${x},${y},${z}`)) this.loot.set(`${x},${y},${z}`, t);
    for (const [x, y, z, m] of r.extras.spawners) this.spawners.set(`${x},${y},${z}`, m);
    void ox; void oz;
    this.chunks.set(key, c);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.markDirtyAt(r.cx + dx, r.cz + dz);
    if (this.onLoad) this.onLoad(c);
  }

  generateSync(cx, cz) {
    const r = this.gen.genChunk(cx, cz);
    this.ingest({ cx, cz, data: r.data, biomes: r.biomes, extras: r.extras });
    return this.chunks.get(ck(cx, cz));
  }

  update(px, pz, rd, budgetMs = 6) {
    const pcx = Math.floor(px / 16), pcz = Math.floor(pz / 16), k = pcx + ',' + pcz + ',' + rd;
    if (k !== this.lastKey) {
      this.lastKey = k;
      const w = [];
      for (let dz = -rd; dz <= rd; dz++) {
        for (let dx = -rd; dx <= rd; dx++) {
          const d = dx * dx + dz * dz;
          if (d <= rd * rd + 1) w.push([pcx + dx, pcz + dz, d]);
        }
      }
      w.sort((a, b) => a[2] - b[2]);
      this.wanted = w;
      for (const [key, c] of this.chunks) {
        if (Math.abs(c.cx - pcx) > rd + 2 || Math.abs(c.cz - pcz) > rd + 2) {
          this.chunks.delete(key);
          if (this.onUnload) this.onUnload(c);
        }
      }
    }
    if (!this.workers && this.pending.size) this.pending.clear();
    const t0 = performance.now();
    while (this.ready.length && performance.now() - t0 < budgetMs) this.ingest(this.ready.shift());
    let inflight = this.pending.size;
    for (const [cx, cz] of this.wanted) {
      const key = ck(cx, cz);
      if (this.chunks.has(key) || this.pending.has(key)) continue;
      if (this.workers) {
        if (inflight >= this.workers.length * 3) break;
        this.pending.add(key);
        inflight++;
        this.workers[this.rr++ % this.workers.length].postMessage({ dim: this.dim, seed: this.seed, opts: this.opts, cx, cz });
      } else {
        if (performance.now() - t0 > budgetMs) break;
        this.generateSync(cx, cz);
      }
    }
  }

  loadedAround(x, z, r = 1) {
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (!this.chunks.has(ck(cx + a, cz + b))) return false;
    return true;
  }

  // ---- physics ----
  collides(x, y, z, hw, h) {
    const x0 = Math.floor(x - hw), x1 = Math.floor(x + hw - 1e-6);
    const z0 = Math.floor(z - hw), z1 = Math.floor(z + hw - 1e-6);
    const y0 = Math.floor(y), y1 = Math.floor(y + h - 1e-6);
    for (let by = y0; by <= y1; by++) for (let bz = z0; bz <= z1; bz++) for (let bx = x0; bx <= x1; bx++) if (this.isSolid(bx, by, bz)) return true;
    return false;
  }

  moveAABB(p, v, hw, h, dt) {
    const res = { ground: false, hitX: false, hitZ: false, ceil: false };
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt) / 0.35)), sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      p.x += v.x * sdt;
      if (this.collides(p.x, p.y, p.z, hw, h)) {
        p.x = v.x > 0 ? Math.floor(p.x + hw) - hw - 1e-4 : Math.floor(p.x - hw) + 1 + hw + 1e-4;
        v.x = 0;
        res.hitX = true;
      }
      p.z += v.z * sdt;
      if (this.collides(p.x, p.y, p.z, hw, h)) {
        p.z = v.z > 0 ? Math.floor(p.z + hw) - hw - 1e-4 : Math.floor(p.z - hw) + 1 + hw + 1e-4;
        v.z = 0;
        res.hitZ = true;
      }
      p.y += v.y * sdt;
      if (this.collides(p.x, p.y, p.z, hw, h)) {
        if (v.y < 0) { p.y = Math.floor(p.y) + 1 + 1e-4; res.ground = true; }
        else { p.y = Math.floor(p.y + h) - h - 1e-4; res.ceil = true; }
        v.y = 0;
      }
    }
    return res;
  }

  raycast(ox, oy, oz, dx, dy, dz, maxD = 6, liquids = false) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(1 / (dx || 1e-9)), tdy = Math.abs(1 / (dy || 1e-9)), tdz = Math.abs(1 / (dz || 1e-9));
    let tx = (dx > 0 ? x + 1 - ox : ox - x) * tdx, ty = (dy > 0 ? y + 1 - oy : oy - y) * tdy, tz = (dz > 0 ? z + 1 - oz : oz - z) * tdz;
    let face = [0, 0, 0], t = 0;
    for (let i = 0; i < 80 && t <= maxD; i++) {
      const id = this.getBlock(x, y, z);
      if (id !== 0 && id !== UNLOADED) {
        const d = BLOCKS[id];
        if (d && (liquids ? true : !d.liquid) && d.shape !== 'none' && id !== B.nether_portal && id !== B.end_portal && id !== B.end_gateway) {
          return { x, y, z, id, face, dist: t };
        }
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; face = [-sx, 0, 0]; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; face = [0, -sy, 0]; }
      else { z += sz; t = tz; tz += tdz; face = [0, 0, -sz]; }
    }
    return null;
  }

  // ---- serialization ----
  serialize() {
    const edits = {};
    for (const [k, m] of this.edits) edits[k] = [...m.entries()].flat();
    return { edits, meta: [...this.meta.entries()], ents: [...this.ents.entries()], loot: [...this.loot.entries()], populated: [...this.populated] };
  }

  deserialize(o) {
    if (!o) return;
    this.edits.clear();
    for (const k of Object.keys(o.edits || {})) {
      const a = o.edits[k], m = new Map();
      for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]);
      this.edits.set(k, m);
    }
    this.meta = new Map(o.meta || []);
    this.ents = new Map(o.ents || []);
    this.loot = new Map(o.loot || []);
    this.populated = new Set(o.populated || []);
  }
}
