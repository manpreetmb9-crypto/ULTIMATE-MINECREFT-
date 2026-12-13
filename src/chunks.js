// Chunk lighting + meshing (culled faces, smooth light, AO, LOD) and shader materials
import * as THREE from 'three';
import { BLOCKS, B, isOpaqueId, lightId } from './blocks.js';
import { buildAtlas, atlas } from './textures.js';
import { BIOMES } from './dimensions.js';
import { UNLOADED, ck } from './world.js';

isOpaqueId[255] = 1;
const NCELL = 16 * 16 * 128;
const queue = new Int32Array(NCELL * 4);

export function computeLight(world, c, useN = true) {
  const data = c.data, sky = new Uint8Array(NCELL), blk = new Uint8Array(NCELL);
  let h = 0, t = 0, maxY = 0;
  for (let i = 0; i < 256; i++) if (c.hmap[i] > maxY) maxY = c.hmap[i];
  for (let i = 0; i < 256; i++) {
    let lvl = 15;
    for (let y = 127; y >= 0; y--) {
      const idx = i + y * 256, id = data[idx];
      if (isOpaqueId[id]) break;
      if (id === B.water) lvl = Math.max(0, lvl - 2);
      else if (id === B.leaves || id === B.spruce_leaves || id === B.birch_leaves) lvl = Math.max(0, lvl - 1);
      sky[idx] = lvl;
      if (y <= maxY + 1 && lvl > 1) queue[t++] = idx;
    }
  }
  const sq = t; h = 0;
  const flood = (arr, head, tail) => {
    while (head < tail) {
      const idx = queue[head++], lv = arr[idx]; if (lv <= 1) continue;
      const x = idx & 15, z = (idx >> 4) & 15, y = idx >> 8, nl = lv - 1;
      let n;
      if (x > 0) { n = idx - 1; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
      if (x < 15) { n = idx + 1; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
      if (z > 0) { n = idx - 16; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
      if (z < 15) { n = idx + 16; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
      if (y > 0) { n = idx - 256; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
      if (y < 127) { n = idx + 256; if (arr[n] < nl && !isOpaqueId[data[n]]) { arr[n] = nl; queue[tail++] = n; } }
    }
  };
  const edge = (arr, shift, tail0) => {
    let tail = tail0;
    if (!useN) return tail;
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const n = world.chunks.get(ck(c.cx + dx, c.cz + dz)); if (!n) continue;
      if (!n.light) n.light = computeLight(world, n, false);
      for (let a = 0; a < 16; a++) for (let y = 0; y < 128; y++) {
        const lx = dx === -1 ? 0 : dx === 1 ? 15 : a, lz = dz === -1 ? 0 : dz === 1 ? 15 : a;
        const nx = dx === -1 ? 15 : dx === 1 ? 0 : a, nz = dz === -1 ? 15 : dz === 1 ? 0 : a;
        const idx = lx + lz * 16 + y * 256, nv = (n.light[nx + nz * 16 + y * 256] >> shift) & 15;
        if (nv > 1 && arr[idx] < nv - 1 && !isOpaqueId[data[idx]]) { arr[idx] = nv - 1; queue[tail++] = idx; }
      }
    }
    return tail;
  };
  void h;
  let tail = edge(sky, 4, sq); flood(sky, 0, tail);
  t = 0; for (let i = 0; i < NCELL; i++) { const l = lightId[data[i]]; if (l > 0) { blk[i] = l; queue[t++] = i; } }
  tail = edge(blk, 0, t); flood(blk, 0, tail);
  const out = new Uint8Array(NCELL);
  for (let i = 0; i < NCELL; i++) out[i] = (sky[i] << 4) | blk[i];
  return out;
}

const FACES = [
  { n: [1, 0, 0], t1: [0, 1, 0], t2: [0, 0, 1], s: 0.82 },
  { n: [-1, 0, 0], t1: [0, 0, 1], t2: [0, 1, 0], s: 0.82 },
  { n: [0, 1, 0], t1: [0, 0, 1], t2: [1, 0, 0], s: 1 },
  { n: [0, -1, 0], t1: [1, 0, 0], t2: [0, 0, 1], s: 0.5 },
  { n: [0, 0, 1], t1: [1, 0, 0], t2: [0, 1, 0], s: 0.66 },
  { n: [0, 0, -1], t1: [0, 1, 0], t2: [1, 0, 0], s: 0.66 },
];
const CORN = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AOV = [0.5, 0.68, 0.84, 1];

class MB {
  constructor() { this.p = []; this.u = []; this.t = []; this.l = []; this.i = []; this.n = 0; }
  v(x, y, z, u, v, r, g, b, s, bk) {
    this.p.push(x, y, z); this.u.push(u, v); this.t.push(r, g, b); this.l.push(s, bk);
    return this.n++;
  }
  quad(a, b, c, d, flip, both) {
    if (flip) this.i.push(a, b, d, b, c, d); else this.i.push(a, b, c, a, c, d);
    if (both) { if (flip) this.i.push(d, b, a, d, c, b); else this.i.push(c, b, a, d, c, a); }
  }
  geometry() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(this.t), 3));
    g.setAttribute('light', new THREE.BufferAttribute(new Float32Array(this.l), 2));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1));
    g.computeBoundingSphere(); return g;
  }
}

export class ChunkRenderer {
  constructor(scene) {
    this.scene = scene; this.world = null; this.dirty = new Set(); this.meshed = new Set();
    buildAtlas();
    const tex = new THREE.CanvasTexture(atlas.canvas);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    this.uniforms = {
      map: { value: tex },
      uDay: { value: 1 },
      uMin: { value: 0.05 },
      uFog: { value: new THREE.Color(0.7, 0.8, 1) },
      uNear: { value: 40 },
      uFar: { value: 120 },
      uSky: { value: new THREE.Color(1, 1, 1) },
      uTime: { value: 0 }
    };
    const vs = `attribute vec3 tint; attribute vec2 light; varying vec2 vUv; varying vec3 vTint; varying vec2 vLight; varying float vDist;
void main(){ vUv=uv; vTint=tint; vLight=light; vec4 mv=modelViewMatrix*vec4(position,1.0); vDist=length(mv.xyz); gl_Position=projectionMatrix*mv; }`;
    const fs = (trans) => `uniform sampler2D map; uniform float uDay; uniform float uMin; uniform vec3 uFog; uniform float uNear; uniform float uFar; uniform vec3 uSky;
varying vec2 vUv; varying vec3 vTint; varying vec2 vLight; varying float vDist;
void main(){ vec4 t=texture2D(map,vUv); ${trans ? 'if(t.a<0.05) discard;' : 'if(t.a<0.5) discard;'}
float s=pow(vLight.x,1.4)*uDay; float b=pow(vLight.y,1.4);
vec3 lc=max(uSky*s, vec3(1.0,0.78,0.52)*b); lc=max(lc, vec3(uMin));
vec3 col=t.rgb*vTint*lc; float f=clamp((vDist-uNear)/(uFar-uNear),0.0,1.0);
col=mix(col,uFog,f*f*(3.0-2.0*f));
gl_FragColor=vec4(col,${trans ? 't.a' : '1.0'}); }`;
    this.matO = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vs, fragmentShader: fs(false) });
    this.matT = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vs, fragmentShader: fs(true), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.stats = { chunks: 0, tris: 0 };
  }
  setWorld(w) {
    this.clear(); this.world = w;
    w.onUnload = (c) => this.remove(c);
    w.onDirty = (c) => this.dirty.add(c);
  }
  clear() {
    if (!this.world) return;
    for (const c of this.world.chunks.values()) this.remove(c);
    this.dirty.clear(); this.meshed.clear(); this.world.onUnload = null; this.world.onDirty = null;
  }
  remove(c) {
    if (c.mesh) { for (const m of c.mesh) { this.scene.remove(m); m.geometry.dispose(); } c.mesh = null; }
    this.dirty.delete(c); this.meshed.delete(c);
  }
  update(cam, rd, budgetMs = 7) {
    const w = this.world; if (!w) return;
    const px = cam.x / 16, pz = cam.z / 16, t0 = performance.now();
    let relod = 0;
    for (const c of this.meshed) {
      const d = Math.hypot(c.cx + 0.5 - px, c.cz + 0.5 - pz), lod = d > Math.max(5, rd * 0.62) ? 1 : 0;
      if (lod !== c.lod && relod < 2) { c.lod = lod; this.dirty.add(c); relod++; }
    }
    if (!this.dirty.size) return;
    const list = [...this.dirty].sort((a, b) => Math.hypot(a.cx - px, a.cz - pz) - Math.hypot(b.cx - px, b.cz - pz));
    for (const c of list) {
      if (performance.now() - t0 > budgetMs) break;
      if (w.chunks.get(ck(c.cx, c.cz)) !== c) { this.dirty.delete(c); continue; }
      if (!(w.chunks.has(ck(c.cx + 1, c.cz)) && w.chunks.has(ck(c.cx - 1, c.cz)) && w.chunks.has(ck(c.cx, c.cz + 1)) && w.chunks.has(ck(c.cx, c.cz - 1)))) continue;
      this.build(c); this.dirty.delete(c);
    }
  }
  build(c) {
    const w = this.world;
    c.light = computeLight(w, c, true);
    const nb = [], nl = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = w.chunks.get(ck(c.cx + dx, c.cz + dz));
      nb.push(n ? n.data : null); nl.push(n ? n.light : null);
    }
    const get = (x, y, z) => {
      if (y < 0 || y > 127) return 0;
      const d = nb[(z < 0 ? 0 : z > 15 ? 2 : 1) * 3 + (x < 0 ? 0 : x > 15 ? 2 : 1)];
      return d ? d[(x & 15) + (z & 15) * 16 + y * 256] : UNLOADED;
    };
    const lt = (x, y, z) => {
      if (y > 127) return 0xf0; if (y < 0) return 0;
      const d = nl[(z < 0 ? 0 : z > 15 ? 2 : 1) * 3 + (x < 0 ? 0 : x > 15 ? 2 : 1)];
      return d ? d[(x & 15) + (z & 15) * 16 + y * 256] : 0xa0;
    };
    const O = new MB(), T = new MB(), lod = c.lod, data = c.data, uvt = atlas.uv;
    let topY = 127;
    while (topY > 0) {
      let any = false;
      for (let i = 0; i < 256; i++) if (data[i + topY * 256]) { any = true; break; }
      if (any) break; topY--;
    }
    for (let y = 0; y <= Math.min(127, topY + 1); y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const id = data[x + z * 16 + y * 256]; if (id === 0) continue;
      const d = BLOCKS[id]; if (!d || d.shape === 'none') continue;
      const mb = d.pass ? T : O, bio = BIOMES[c.biomes[x + z * 16]] || BIOMES[0];
      if (d.shape === 'cube') {
        for (let f = 0; f < 6; f++) {
          const F = FACES[f], nid = get(x + F.n[0], y + F.n[1], z + F.n[2]);
          if (d.liquid ? (nid === id || isOpaqueId[nid]) : (isOpaqueId[nid] || (!d.opaque && nid === id))) continue;
          const tname = f === 2 ? d.tex.top : f === 3 ? d.tex.bottom : d.tex.side, uv = uvt[tname];
          let tr = 1, tg = 1, tb = 1;
          if (d.tint && (f === 2 || d.tintAll)) {
            const col = d.tint === 'grass' ? bio.grass : bio.fol;
            tr = col[0]; tg = col[1]; tb = col[2];
          }
          const idxs = [], ao = [];
          const lowerTop = id === B.water && get(x, y + 1, z) !== B.water;
          for (let k = 0; k < 4; k++) {
            const a = CORN[k][0], b = CORN[k][1];
            const fx = x + F.n[0], fy = y + F.n[1], fz = z + F.n[2];
            const s1x = fx + a * F.t1[0], s1y = fy + a * F.t1[1], s1z = fz + a * F.t1[2];
            const s2x = fx + b * F.t2[0], s2y = fy + b * F.t2[1], s2z = fz + b * F.t2[2];
            const cx2 = s1x + b * F.t2[0], cy2 = s1y + b * F.t2[1], cz2 = s1z + b * F.t2[2];
            const o1 = isOpaqueId[get(s1x, s1y, s1z)], o2 = isOpaqueId[get(s2x, s2y, s2z)], oc = isOpaqueId[get(cx2, cy2, cz2)];
            let a3 = lod ? 3 : (o1 && o2 ? 0 : 3 - (o1 + o2 + oc));
            let sk = 0, bk = 0, cnt = 0, l;
            l = lt(fx, fy, fz); sk += l >> 4; bk += l & 15; cnt++;
            if (!o1) { l = lt(s1x, s1y, s1z); sk += l >> 4; bk += l & 15; cnt++; }
            if (!o2) { l = lt(s2x, s2y, s2z); sk += l >> 4; bk += l & 15; cnt++; }
            if (!oc && !(o1 && o2)) { l = lt(cx2, cy2, cz2); sk += l >> 4; bk += l & 15; cnt++; }
            const sh = F.s * AOV[a3]; ao.push(a3);
            const px = x + 0.5 + 0.5 * F.n[0] + 0.5 * a * F.t1[0] + 0.5 * b * F.t2[0];
            let py = y + 0.5 + 0.5 * F.n[1] + 0.5 * a * F.t1[1] + 0.5 * b * F.t2[1];
            const pz = z + 0.5 + 0.5 * F.n[2] + 0.5 * a * F.t1[2] + 0.5 * b * F.t2[2];
            if (lowerTop && py > y + 0.9) py -= 0.12;
            let u, v;
            if (F.t1[1]) { v = (a + 1) / 2; u = (b + 1) / 2; }
            else if (F.t2[1]) { v = (b + 1) / 2; u = (a + 1) / 2; }
            else { u = (a + 1) / 2; v = (b + 1) / 2; }
            idxs.push(mb.v(px, py, pz, uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v, tr * sh, tg * sh, tb * sh, sk / cnt / 15, bk / cnt / 15));
          }
          mb.quad(idxs[0], idxs[1], idxs[2], idxs[3], ao[0] + ao[2] < ao[1] + ao[3], false);
        }
      } else if (!lod || d.shape === 'flat') {
        const uv = uvt[d.tex.side], l = lt(x, y, z), sk = (l >> 4) / 15, bk = Math.max(l & 15, d.light) / 15;
        let tr = 0.95, tg = 0.95, tb = 0.95;
        if (d.tint) { tr = bio.grass[0]; tg = bio.grass[1]; tb = bio.grass[2]; }
        if (d.shape === 'cross') {
          const j = ((x * 7 + z * 13) % 5) * 0.03 - 0.06;
          for (const [x0, z0, x1, z1] of [[0.1, 0.1, 0.9, 0.9], [0.9, 0.1, 0.1, 0.9]]) {
            const a = mb.v(x + x0 + j, y, z + z0, uv[0], uv[1], tr, tg, tb, sk, bk);
            const b = mb.v(x + x1 + j, y, z + z1, uv[2], uv[1], tr, tg, tb, sk, bk);
            const cc = mb.v(x + x1 + j, y + 1, z + z1, uv[2], uv[3], tr, tg, tb, sk, bk);
            const dd = mb.v(x + x0 + j, y + 1, z + z0, uv[0], uv[3], tr, tg, tb, sk, bk);
            mb.quad(a, b, cc, dd, false, true);
          }
        } else {
          const yy = y + 0.04;
          const a = mb.v(x, yy, z, uv[0], uv[1], 1, 1, 1, sk, bk);
          const b = mb.v(x + 1, yy, z, uv[2], uv[1], 1, 1, 1, sk, bk);
          const cc = mb.v(x + 1, yy, z + 1, uv[2], uv[3], 1, 1, 1, sk, bk);
          const dd = mb.v(x, yy, z + 1, uv[0], uv[3], 1, 1, 1, sk, bk);
          mb.quad(a, b, cc, dd, false, true);
        }
      }
    }
    if (c.mesh) for (const m of c.mesh) { this.scene.remove(m); m.geometry.dispose(); }
    c.mesh = [];
    for (const [mbuf, mat] of [[O, this.matO], [T, this.matT]]) {
      const g = mbuf.geometry(); if (!g) continue;
      const m = new THREE.Mesh(g, mat); m.position.set(c.cx * 16, 0, c.cz * 16); m.matrixAutoUpdate = false; m.updateMatrix();
      if (mat === this.matT) m.renderOrder = 2;
      this.scene.add(m); c.mesh.push(m);
    }
    this.meshed.add(c);
  }
  setFog(near, far) { this.uniforms.uNear.value = near; this.uniforms.uFar.value = far; }
  statsNow() {
    let tris = 0;
    for (const c of this.meshed) if (c.mesh) for (const m of c.mesh) tris += m.geometry.index.count / 3;
    return { chunks: this.meshed.size, tris };
  }
}
