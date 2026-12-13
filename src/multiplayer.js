// Multiplayer client (WebSocket) - talks to server/server.mjs started by START.BAT
import * as THREE from 'three';
import { placeOffline } from './bosses.js';

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(d)); } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

function avatar(name, color) {
  const g = new THREE.Group(), mat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.y = y; g.add(m); return m; };
  box(0.5, 0.75, 0.25, color, 1.1); box(0.5, 0.5, 0.5, '#d8a070', 1.75); box(0.25, 0.75, 0.25, '#2a2a6a', 0.38).position.x = -0.13; box(0.25, 0.75, 0.25, '#2a2a6a', 0.38).position.x = 0.13;
  const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d');
  x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#fff'; x.font = '26px monospace'; x.textAlign = 'center'; x.fillText(name, 128, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(1.6, 0.3, 1); s.position.y = 2.5; g.add(s);
  return g;
}

export class MP {
  constructor(game) {
    this.g = game; this.name = localStorage.getItem('umc_name') || 'Player' + Math.floor(100 + Math.random() * 900); this.ws = null; this.connected = false; this.status = { players: [] };
    this.msg = ''; this.remote = new Map(); this.applying = false; this.posT = 0; this.infos = {}; this.host = null;
  }
  servers() { return [{ name: 'This PC (START.BAT server)', host: location.host || 'localhost:8080', info: this.infos[location.host] }, ...load('umc_servers', []).map((s) => ({ ...s, info: this.infos[s.host] }))]; }
  addServer(host) { if (!host) return; const l = load('umc_servers', []); if (!l.some((s) => s.host === host)) l.push({ name: host, host }); save('umc_servers', l); }
  friends() { return load('umc_friends', []); }
  addFriend(n) { if (!n) return; const l = this.friends(); if (!l.includes(n)) l.push(n); save('umc_friends', l); }
  delFriend(n) { save('umc_friends', this.friends().filter((f) => f !== n)); }
  async pingAll() {
    const all = new Set();
    for (const s of this.servers()) {
      try {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 2000); const t0 = performance.now();
        const r = await fetch(`${location.protocol}//${s.host}/api/status`, { signal: ctl.signal, cache: 'no-store' }); clearTimeout(to); const j = await r.json();
        this.infos[s.host] = `${j.players.length}/${j.max} players · ${Math.round(performance.now() - t0)} ms · ${j.hosted ? 'world: ' + j.hosted : 'no world hosted yet'}`; j.players.forEach((p) => all.add(p));
      } catch { this.infos[s.host] = 'offline'; }
    }
    this.status.players = [...all];
  }
  connect(host) {
    return new Promise((resolve, reject) => {
      localStorage.setItem('umc_name', this.name);
      let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${host}/ws`); } catch (e) { reject(e); return; }
      const to = setTimeout(() => { reject(new Error('timeout')); try { ws.close(); } catch { /* ignore */ } }, 6000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: this.name }));
      ws.onerror = () => { clearTimeout(to); reject(new Error('cannot reach server – is START.BAT running?')); };
      ws.onclose = () => { if (this.connected) { this.connected = false; this.g.say('Disconnected from server'); this.clearRemote(); } };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'welcome') { clearTimeout(to); this.ws = ws; this.host = host; this.connected = true; resolve(m); } else this.onMsg(m); };
    });
  }
  async join(idx) {
    const s = this.servers()[idx] || this.servers()[0]; const w = await this.connect(s.host);
    if (!w.seed && w.seed !== 0) throw new Error('This server has no hosted world yet. Use "Host Saved World" first.');
    const meta = { id: 'mp-' + s.host, name: 'Online: ' + s.host, mode: 'survival', difficulty: w.difficulty || 'normal', seed: String(w.seed), biome: w.biome || 'auto', worldType: w.worldType || 'normal', cheats: false, rules: {}, created: Date.now() };
    await this.g.startWorld(meta, null, w);
  }
  async host(data) {
    const edits = []; const ed = data.dims?.overworld?.edits || {};
    for (const k of Object.keys(ed)) { const [cx, cz] = k.split(',').map(Number), a = ed[k]; for (let i = 0; i < a.length; i += 2) { const idx = a[i]; edits.push([cx * 16 + (idx & 15), idx >> 8, cz * 16 + ((idx >> 4) & 15), a[i + 1]]); } }
    const m = data.meta; const r = await fetch('/api/host', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seed: String(m.seed), name: m.name, difficulty: m.difficulty, biome: m.biome, worldType: m.worldType, edits }) });
    if (!r.ok) throw new Error('server refused (is START.BAT running?)'); await this.join(0);
  }
  async applyWelcome(w, world) {
    this.applying = true;
    for (const [x, y, z, id] of w.edits || []) placeOffline(world, x, y, z, id);
    this.applying = false; this.onMsg({ t: 'players', players: w.players || [] }); this.g.say(`Connected to ${this.host}. Chat with T.`);
  }
  onMsg(m) {
    const g = this.g;
    if (m.t === 'players') {
      const names = m.players.map((p) => p.name); this.status.players = names; const seen = new Set();
      for (const p of m.players) { if (p.name === this.name) continue; seen.add(p.id); let r = this.remote.get(p.id); if (!r) { r = { g: avatar(p.name, '#3a8a5a'), tx: p.x, ty: p.y, tz: p.z, name: p.name }; g.scene.add(r.g); r.g.position.set(p.x, p.y, p.z); this.remote.set(p.id, r); g.say(`${p.name} joined the game`); } r.tx = p.x; r.ty = p.y; r.tz = p.z; r.yaw = p.yaw; r.g.visible = p.dim === g.world.dim; }
      for (const [id, r] of [...this.remote]) if (!seen.has(id)) { g.scene.remove(r.g); this.remote.delete(id); g.say(`${r.name} left the game`); }
    } else if (m.t === 'block') { this.applying = true; try { placeOffline(g.world, m.x, m.y, m.z, m.id); } finally { this.applying = false; } }
    else if (m.t === 'chat') g.say(`<${m.name}> ${m.text}`);
  }
  clearRemote() { for (const r of this.remote.values()) this.g.scene.remove(r.g); this.remote.clear(); }
  disconnect() { if (this.ws) { try { this.ws.close(); } catch { /* ignore */ } } this.ws = null; this.connected = false; this.clearRemote(); }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  sendBlock(x, y, z, id) { this.send({ t: 'block', x, y, z, id }); }
  sendChat(text) { this.send({ t: 'chat', text }); }
  update(dt) {
    if (!this.connected) return; const P = this.g.player; this.posT -= dt;
    if (this.posT <= 0) { this.posT = 0.1; this.send({ t: 'pos', x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, dim: this.g.world.dim }); }
    for (const r of this.remote.values()) { r.g.position.x += (r.tx - r.g.position.x) * Math.min(1, dt * 10); r.g.position.y += (r.ty - r.g.position.y) * Math.min(1, dt * 10); r.g.position.z += (r.tz - r.g.position.z) * Math.min(1, dt * 10); r.g.rotation.y = r.yaw || 0; }
  }
}
