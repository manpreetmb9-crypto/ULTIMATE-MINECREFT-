// Ultimate Minecraft – game orchestration
import './style.css';
import * as THREE from 'three';
import GenWorker from './genWorker.js?worker&inline';
import { B, BLOCKS, ITEMS, TILE_SPECS, breakTime, dropsFor, CROPS } from './blocks.js';
import { World, ck } from './world.js';
import { ChunkRenderer } from './chunks.js';
import { Player, HW, PH } from './player.js';
import { MobManager, ItemEntities, Projectiles, MOB_TYPES } from './mobs.js';
import { Bosses, placeOffline } from './bosses.js';
import { Redstone, dirFromLook } from './redstone.js';
import { Quests, QUESTS } from './quests.js';
import { UI } from './ui.js';
import { Sky, Weather, FX } from './env.js';
import { Sound } from './audio.js';
import { Saves, exportJSON, newId, loadSettings, saveSettings } from './save.js';
import { setLang } from './i18n.js';
import { seedToInt, mulberry32, hash3 } from './noise.js';
import { findStructures, villageLayout, strongholds, rollLoot } from './villages.js';
import { treeBlocks, BIOMES } from './dimensions.js';
import { newFurnace, tickFurnace, POTION_EFFECTS } from './crafting.js';
import { mk, wear } from './inventory.js';
import { iconURL } from './textures.js';
import { MP } from './multiplayer.js';

THREE.ColorManagement.enabled = false;
const DAY_LEN = 1200;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const XP_ORE = { coal_ore: [0, 2], redstone_ore: [1, 5], lapis_ore: [2, 5], diamond_ore: [3, 7], emerald_ore: [3, 7], spawner: [15, 40], nether_quartz: [2, 5] };
const texCache = {};
const iconTex = (k) => { if (!texCache[k]) { const t = new THREE.TextureLoader().load(iconURL(k)); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; texCache[k] = t; } return texCache[k]; };

class Game {
  constructor() {
    this.settings = loadSettings(); setLang(this.settings.language);
    this.canvas = document.getElementById('game');
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ui?.toast('Graphics paused', 'WebGL context lost — restoring...', '⚠');
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.resize();
      this.chunkRenderer?.clear();
      this.ui?.toast('Graphics restored', 'WebGL context recovered', '✦');
    });
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(75, 1, 0.08, 700);
    this.scene.add(this.camera);
    this.chunkRenderer = new ChunkRenderer(this.scene);
    this.audio = Sound; this.sky = new Sky(this.scene, this.renderer); this.weather = new Weather(this.scene); this.fx = new FX(this.scene, this.settings);
    this.player = new Player(); this.drops = new ItemEntities(this.scene); this.mobs = new MobManager(this.scene, this); this.projectiles = new Projectiles(this.scene, this);
    this.bosses = new Bosses(this.scene, this); this.rs = new Redstone(this); this.quests = new Quests();
    this.stats = {}; this.flags = new Set(); this.biomesSeen = new Set();
    this.mp = new MP(this); this.ui = new UI(this);
    this.state = 'menu'; this.world = null; this.dims = {}; this.meta = null; this.time = 96; this.dayFrac = 0.08; this.mobStore = {}; this.endState = null;
    this.rules = { difficulty: 'normal', keepInventory: false, mobGriefing: true, doDaylightCycle: true, doMobSpawning: true, mobSpawning: true, doWeatherCycle: true, tntExplodes: true, cheats: false, diffScale: 1 };
    this.keys = new Set(); this.mouse = { left: false, right: false, click: false, rclick: false, x: 0, y: 0 }; this.input = { f: 0, b: 0, l: 0, r: 0, jump: 0, sneak: 0, sprint: 0 };
    this.tnts = []; this.falls = []; this.eyes = []; this.fish = null; this.mine = null; this.target = null;
    this.attackCD = 0; this.useT = 0; this.rcd = 0; this.mineCD = 0; this.fps = 60; this.frames = 0; this.fpsT = 0;
    this.lastSave = 0; this.qT = 0; this.sT = 0; this.rT = 0; this.portalT = 0; this.portalCD = 0; this.sleepT = 0; this.noLock = false; this.menuAngle = 0; this.hand = null; this.playTime = 0; this.bobT = 0; this.spawnerT = 0; this.crop = 0;
    const nw = Math.min(3, Math.max(1, ((navigator.hardwareConcurrency || 4) - 2)));
    try { this.workers = Array.from({ length: nw }, () => new GenWorker()); } catch { this.workers = null; }
    this.buildHelpers(); this.bindInput(); this.resize(); window.addEventListener('resize', () => this.resize());
    this.applySettings();
    Saves.init().then(() => { this.startMenu(); });
    this.last = performance.now(); requestAnimationFrame((t) => this.frame(t));
  }
  get mode() { return this.player.mode; }
  get hardcore() { return this.meta?.mode === 'hardcore'; }
  buildHelpers() {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.sel = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x000000 }));
    this.sel.visible = false; this.scene.add(this.sel);
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.008, 1.008, 1.008), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); this.crack.visible = false; this.scene.add(this.crack);
    this.handMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.1, depthTest: false });
    this.handMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), this.handMat);
    this.handMesh.position.set(0.5, -0.42, -0.8); this.handMesh.renderOrder = 999; this.handMesh.visible = false; this.camera.add(this.handMesh); this.handKey = null; this.swing = 0;
    this.bobber = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); this.bobber.visible = false; this.scene.add(this.bobber);
  }
  applySettings() {
    const s = this.settings; this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
    Sound.setVolumes(s.music, s.sfx); this.camera.far = 800;
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight; this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%'; this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  // ---------- helpers exposed to subsystems ----------
  say(t) { this.ui.chat(t); }
  stat(n, v = 1) { this.stats[n] = (this.stats[n] || 0) + v; }
  flag(n) { if (!this.flags.has(n)) this.flags.add(n); }
  isDay() { return Math.sin(this.dayFrac * Math.PI * 2) > -0.05; }
  isNight() { return Math.sin(this.dayFrac * Math.PI * 2) < -0.12; }
  audioBoss(on) { Sound.boss(!!on); }
  sound(name, vol = 1, pitch = 1, x, y, z) {
    if (x !== undefined) { const d = Math.hypot(x - this.player.pos.x, (y ?? 0) - this.player.pos.y, z - this.player.pos.z); vol *= clamp(1 - d / 36, 0, 1); if (vol < 0.03) return; }
    Sound.play(name, vol, pitch);
  }
  hurtPlayer(amount, src = 'generic', mob) {
    const P = this.player; if (P.dead || this.state !== 'playing') return;
    const scale = (src === 'mob' || src === 'arrow' || src === 'magic') ? { peaceful: 0, easy: 0.5, normal: 1, hard: 1.5 }[this.rules.difficulty] : 1;
    if (src === 'mob' && mob && mob.pillagerCaptain) amount *= 1;
    const was = P.hp; if (P.hurt(amount, src, { diffScale: scale ?? 1 })) { this.deathBy = mob ? (mob.def?.n || 'a monster') : src; }
    void was;
  }
  dropFromPlayer(s) {
    const P = this.player, [lx, ly, lz] = P.look(); const { k, n, ...extra } = s;
    this.drops.spawn(k, n, P.pos.x + lx * 0.4, P.eye - 0.3, P.pos.z + lz * 0.4, { x: lx * 5, y: ly * 5 + 2, z: lz * 5 }, Object.keys(extra).length ? extra : undefined);
  }
  onInventoryChanged() { this.refreshHand(); }
  teleportPlayer(x, y, z) { const P = this.player; P.pos.x = x; P.pos.y = y; P.pos.z = z; P.vel.x = P.vel.y = P.vel.z = 0; this.fx.burst(x, y + 1, z, 0xb040ff, 14); this.sound('enderman', 0.6); }
  // ---------- app flow ----------
  async startMenu() {
    this.state = 'menu'; this.ui.setHud(false); this.bosses.clear(); this.mobs.clear(); this.drops.clear();
    this.projectiles.clear(); this.mp.disconnect();
    const seed = seedToInt('menu-panorama'); const w = new World({ dim: 'overworld', seed, opts: {} });
    this.menuWorld = w; this.setWorld(w);
    const sp = w.gen.findSpawn(); this.menuPos = { x: sp.x, z: sp.z, y: sp.y + 14 };
    this.ui.title();
  }
  setWorld(w) {
    const old = this.world; this.world = w; w.pending.clear(); w.ready.length = 0; w.lastKey = ''; w.workers = this.workers;
    if (this.workers) this.workers.forEach((k) => { k.onmessage = (e) => { const cw = this.world; if (cw && e.data.dim === cw.dim && e.data.seed === cw.seed) cw.ready.push(e.data); }; k.onerror = () => { if (this.world) this.world.workers = null; }; });
    w.onBlock = (x, y, z, id, oldId) => this.onBlock(x, y, z, id, oldId); w.onLoad = (c) => this.onChunkLoad(c);
    this.chunkRenderer.setWorld(w); this.rs.reset();
    if (old && old !== w) { old.chunks.clear(); old.ready.length = 0; old.pending.clear(); }
  }
  makeDims(seed, opts) { const o = {}; for (const d of ['overworld', 'nether', 'end']) o[d] = new World({ dim: d, seed, opts }); return o; }
  async createWorld(o) {
    const id = newId(o.name); const hard = o.mode === 'hardcore';
    const meta = { id, name: o.name, mode: o.mode, difficulty: hard ? 'hard' : o.difficulty, seed: o.seed, biome: o.biome, worldType: o.worldType, cheats: o.cheats, rules: o.rules, lan: o.lan, maxPlayers: o.maxPlayers, created: Date.now() };
    await this.startWorld(meta, null);
  }
  async loadWorld(id) {
    this.ui.loading('Reading world...', 0.05);
    try { const data = await Saves.load(id); if (!data) throw new Error('missing'); await this.startWorld(data.meta, data); }
    catch (e) { this.ui.title(); this.ui.toast('Could not load world', String(e.message || e), '⚠'); }
  }
  async exportWorld(id) { const d = await Saves.load(id); if (d) exportJSON(d.meta.name, d); }
  async startWorld(meta, data, mp) {
    this.state = 'loading'; this.ui.loading('Generating terrain...', 0.1);
    this.mobs.clear(); this.drops.clear(); this.projectiles.clear(); this.bosses.clear(); this.tnts.length = 0; this.falls.length = 0; this.eyes.length = 0; this.mobStore = {}; this.endState = null; this.endGate = null;
    this.meta = meta; Object.assign(this.rules, { keepInventory: false, mobGriefing: true, doDaylightCycle: true, doMobSpawning: true, doWeatherCycle: true, tntExplodes: true }, meta.rules || {});
    this.rules.difficulty = meta.difficulty; this.rules.cheats = !!meta.cheats; this.rules.mobSpawning = this.rules.doMobSpawning; this.rules.diffScale = 1;
    const seed = seedToInt(meta.seed), opts = { worldType: meta.worldType || 'normal', biome: meta.biome || 'auto' };
    this.dims = this.makeDims(seed, opts); this.seed = seed; this.opts = opts;
    this.player = new Player(); this.quests = new Quests(); this.stats = {}; this.flags = new Set();
    this.biomesSeen = new Set(); this.weather.set('clear'); this.weather.rain = 0; this.weather.timer = 600 + Math.random() * 600; this.playTime = 0;
    let dimKey = 'overworld';
    if (data) {
      for (const d of Object.keys(this.dims)) this.dims[d].deserialize(data.dims?.[d]);
      this.player.fromJSON(data.player); this.time = data.time ?? 96; this.stats = data.stats || {}; this.flags = new Set(data.flags || []); this.quests.fromJSON(data.quests); this.biomesSeen = new Set(data.biomes || []); this.mobStore = data.mobStore || {}; this.endState = data.endState || null; this.endGate = data.endGate || null; this.playTime = data.playTime || 0;
      dimKey = data.dim || 'overworld'; if (data.weather) { this.weather.rain = data.weather.rain || 0; this.weather.target = data.weather.target || 0; }
    } else { this.time = 96; this.player.mode = meta.mode === 'creative' ? 'creative' : 'survival'; if (this.player.mode === 'survival') { /* start with nothing */ } }
    this.dayFrac = (this.time / DAY_LEN) % 1;
    this.setWorld(this.dims[dimKey]); const w = this.world;
    let px = data ? this.player.pos.x : 0, pz = data ? this.player.pos.z : 0;
    if (!data) { const sp = w.gen.findSpawn(); px = sp.x; pz = sp.z; }
    const cx = Math.floor(px / 16), cz = Math.floor(pz / 16); let n = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { if (!w.chunks.has(ck(cx + dx, cz + dz))) w.generateSync(cx + dx, cz + dz); n++; if (n % 5 === 0) { this.ui.loading('Generating terrain...', 0.1 + (n / 25) * 0.7); await new Promise((r) => setTimeout(r, 0)); } }
    if (!data) { const gy = w.groundY(Math.floor(px), Math.floor(pz)); this.player.pos = { x: px, y: gy + 1.01, z: pz }; this.player.spawn = { x: px, y: gy + 1.01, z: pz }; if (this.player.mode === 'survival') this.say('Welcome! Punch a tree to get wood, then press Q to craft.'); }
    else { const gy = w.groundY(Math.floor(this.player.pos.x), Math.floor(this.player.pos.z), Math.floor(this.player.pos.y) + 2); if (gy >= 0 && this.player.pos.y < gy) this.player.pos.y = gy + 1.01; }
    this.mobs.deserialize(this.mobStore[dimKey] || data?.mobs); this.bosses.deserialize(data?.bosses, dimKey); if (dimKey === 'end' && !this.bosses.dragon) this.bosses.enterEnd();
    if (mp) await this.mp.applyWelcome(mp, w);
    this.ui.loading('Preparing world...', 0.9); await new Promise((r) => setTimeout(r, 30));
    this.ui.hide(); this.ui.setHud(true); this.state = 'playing'; this.lastSave = performance.now();
    this.refreshHand();
    if (!mp) this.saveGame(false);
    this.requestLock();
  }
  lockFailed() { this.lockErrors = (this.lockErrors || 0) + 1; if (this.lockErrors >= 4 && !this.everLocked) this.noLock = true; }
  requestLock() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => this.lockFailed()); } catch { this.noLock = true; } }
  async saveGame(manual) {
    if (this.state !== 'playing' || !this.meta || this.mp.connected) { if (manual && this.mp.connected) this.ui.toast('Saving disabled', 'Online worlds are stored on the server'); return; }
    const data = this.buildSave();
    try { await Saves.save(this.meta.id, this.meta, data); if (manual) this.ui.toast('Game saved', Saves.backend === 'server' ? 'Written to saves/ folder' : 'Stored in browser'); }
    catch (e) { this.ui.toast('Save failed', String(e.message || e), '⚠'); }
  }
  buildSave() {
    this.mobStore[this.world.dim] = this.mobs.serialize(); const dims = {}; for (const [k, w] of Object.entries(this.dims)) dims[k] = w.serialize();
    return { version: 2, meta: this.meta, player: { ...this.player.toJSON(), mount: undefined }, dim: this.world.dim, time: this.time, weather: { rain: this.weather.rain, target: this.weather.target }, stats: this.stats, flags: [...this.flags], quests: this.quests.toJSON(), biomes: [...this.biomesSeen], dims, mobStore: this.mobStore, bosses: this.bosses.serialize(), endState: this.endState, endGate: this.endGate, playTime: this.playTime };
  }
  async saveAndQuit() {
    if (this.hardcore && this.player.dead) { await Saves.remove(this.meta.id); } else if (this.state === 'playing') await this.saveGame(false);
    try { document.exitPointerLock(); } catch { /* ignore */ }
    this.ui.closeContainer(); this.startMenu();
  }
  quitApp() {
    fetch('/api/shutdown', { method: 'POST' }).catch(() => {});
    this.ui.show('<div class="panel"><h2>Game closed</h2><p class="muted">The local server has been stopped. You can close this tab.<br>Run START.BAT to play again.</p></div>', 'menu-bg dark');
    setTimeout(() => window.close(), 400);
  }
  pause() { if (this.state !== 'playing' || this.ui.isOpen()) return; this.saveGame(false); this.ui.pause(); try { document.exitPointerLock(); } catch { /* ignore */ } }
  resume() { this.ui.hide(); this.requestLock(); }
  closeScreen() { if (this.ui.cur === 'container') this.ui.closeContainer(); else this.ui.hide(); this.refreshHand(); this.requestLock(); }
  get paused() { return this.state === 'playing' && ['pause', 'settings', 'ach', 'lang'].includes(this.ui.cur); }
  // ---------- input ----------
  bindInput() {
    const k = this.keys;
    window.addEventListener('keydown', (e) => {
      if (this.ui.cur === 'chat') return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.repeat) { return; } k.add(e.code);
      if (this.state !== 'playing') return;
      const open = this.ui.cur;
      if (e.code === 'Escape') { if (open === 'container' || open === 'trade') this.closeScreen(); else if (!open && this.noLock) this.pause(); else if (open === 'pause') this.resume(); return; }
      if (open === 'container') { if (e.code === 'KeyE' || e.code === 'KeyQ') this.closeScreen(); return; }
      if (open === 'trade') { if (e.code === 'KeyE') this.closeScreen(); return; }
      if (open) return;
      if (e.code === 'KeyE') this.openContainer('inventory');
      else if (e.code === 'KeyQ') this.openContainer('crafting');
      else if (e.code === 'KeyT' || e.code === 'Enter') { e.preventDefault(); this.openChat(e.code === 'Enter' ? '' : ''); }
      else if (e.code === 'Slash') { e.preventDefault(); this.openChat('/'); }
      else if (e.code === 'F3') { e.preventDefault(); this.settings.showFps = !this.settings.showFps; }
      else if (e.code === 'KeyG') { const s = this.player.inv.held(); if (s) { const one = { ...s, n: e.shiftKey ? s.n : 1 }; if (e.shiftKey) this.player.inv.slots[this.player.inv.sel] = null; else this.player.inv.takeHeld(1); this.dropFromPlayer(one); this.refreshHand(); } }
      else if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) { this.player.inv.sel = n - 1; this.refreshHand(); this.ui.itemName(this.player.inv.held()); } }
    });
    window.addEventListener('keyup', (e) => k.delete(e.code));
    window.addEventListener('blur', () => k.clear());
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (document.pointerLockElement === this.canvas && this.state === 'playing' && !this.ui.isOpen()) {
        const s = 0.0022 * this.settings.sensitivity, P = this.player;
        P.yaw -= e.movementX * s; P.pitch -= e.movementY * s * (this.settings.invertY ? -1 : 1); P.pitch = clamp(P.pitch, -1.55, 1.55);
      }
    });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing' || this.ui.isOpen()) return;
      if (document.pointerLockElement !== this.canvas) { this.requestLock(); if (!this.noLock) return; }
      Sound.resume(); if (e.button === 0) { this.mouse.left = true; this.mouse.click = true; } if (e.button === 2) { this.mouse.right = true; this.mouse.rclick = true; }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (this.state !== 'playing' || this.ui.isOpen()) return;
      const i = this.player.inv; i.sel = (i.sel + (e.deltaY > 0 ? 1 : 8)) % 9; this.refreshHand(); this.ui.itemName(i.held());
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) { this.everLocked = true; this.noLock = false; this.lockErrors = 0; }
      if (document.pointerLockElement !== this.canvas && this.state === 'playing' && !this.ui.isOpen() && !this.player.dead) this.pause();
    });
    document.addEventListener('pointerlockerror', () => this.lockFailed());
    window.addEventListener('click', () => Sound.resume());
    window.addEventListener('beforeunload', () => { if (this.state === 'playing') { try { navigator.sendBeacon && this.meta && !this.mp.connected && this.saveGame(false); } catch { /* ignore */ } } });
  }
  readInput() {
    const k = this.keys, i = this.input; const blocked = this.ui.isOpen() && this.ui.cur !== 'x';
    i.f = !blocked && k.has('KeyW') ? 1 : 0; i.b = !blocked && k.has('KeyS') ? 1 : 0; i.l = !blocked && k.has('KeyA') ? 1 : 0; i.r = !blocked && k.has('KeyD') ? 1 : 0;
    i.jump = !blocked && k.has('Space') ? 1 : 0; i.sprint = !blocked && (k.has('ShiftLeft') || k.has('ShiftRight')) ? 1 : 0; i.sneak = !blocked && (k.has('KeyC') || k.has('ControlLeft')) ? 1 : 0;
    if (!blocked) {
      const P = this.player, dt = this.dt;
      if (k.has('ArrowLeft')) P.yaw += 2.2 * dt; if (k.has('ArrowRight')) P.yaw -= 2.2 * dt;
      if (k.has('ArrowUp')) P.pitch = clamp(P.pitch + 1.6 * dt, -1.55, 1.55); if (k.has('ArrowDown')) P.pitch = clamp(P.pitch - 1.6 * dt, -1.55, 1.55);
      if (this.noLock) {
        const w = window.innerWidth, h = window.innerHeight, dx = (this.mouse.x - w / 2) / (w / 2), dy = (this.mouse.y - h / 2) / (h / 2);
        if (Math.abs(dx) > 0.3) P.yaw -= (dx - Math.sign(dx) * 0.3) * 2.5 * dt;
        if (Math.abs(dy) > 0.3) P.pitch = clamp(P.pitch - (dy - Math.sign(dy) * 0.3) * 1.8 * dt, -1.55, 1.55);
      }
    }
    return i;
  }
  openContainer(kind, d) {
    this.mouse.left = this.mouse.right = false; try { document.exitPointerLock(); } catch { /* ignore */ }
    this.ui.openContainer(kind, d || {}); this.sound('click');
  }
  openChat() {
    try { document.exitPointerLock(); } catch { /* ignore */ }
    this.ui.chatInput(true, (v) => { this.ui.chatInput(false); if (v) this.handleChat(v); this.requestLock(); });
  }
  // ---------- hand item ----------
  refreshHand() {
    const s = this.player.inv.held(); const k = s ? s.k : null;
    if (k !== this.handKey) { this.handKey = k; if (k) { this.handMat.map = iconTex(k); this.handMat.needsUpdate = true; this.handMesh.visible = true; } else this.handMesh.visible = false; }
  }
  // ---------- block events ----------
  onChunkLoad(c) {
    const d = c.data; for (const id of [B.beacon, B.hopper]) {
      let i = d.indexOf(id); while (i >= 0) { const x = c.cx * 16 + (i & 15), z = c.cz * 16 + ((i >> 4) & 15), y = i >> 8; if (id === B.beacon) this.bosses.registerBeacon(x, y, z); else this.rs.hoppers.add(`${x},${y},${z}`); i = d.indexOf(id, i + 1); }
    }
  }
  onBlock(x, y, z, id, old) {
    this.rs.onBlockChange(x, y, z, id, old);
    if (this.mp.connected && !this.mp.applying && this.world.dim === 'overworld') this.mp.sendBlock(x, y, z, id);
    if (id === B.beacon) this.bosses.registerBeacon(x, y, z);
    const w = this.world, above = w.getBlock(x, y + 1, z), ad = BLOCKS[above];
    if (above !== 0 && above !== 255 && ad && (ad.shape === 'cross' || ad.shape === 'flat') && !ad.rs && above !== B.torch && !w.isSolid(x, y, z) && id !== B.water) this.breakBlock(x, y + 1, z, { natural: true });
    if (BLOCKS[above]?.gravity) this.falls.push({ x, y: y + 1, z, t: 0.12 });
    if (BLOCKS[id]?.gravity) this.falls.push({ x, y, z, t: 0.12 });
  }
  breakBlock(x, y, z, o = {}) {
    const w = this.world, id = w.getBlock(x, y, z); if (id === 0 || id === 255) return false; const d = BLOCKS[id], P = this.player, key = `${x},${y},${z}`;
    if (d.hard === Infinity && !o.force) return false;
    const held = P.inv.held(), tool = held && ITEMS[held.k].tool ? ITEMS[held.k] : null;
    w.setBlock(x, y, z, 0);
    const ent = w.ents.get(key);
    if (ent) {
      const spill = (s) => { if (s) this.drops.spawn(s.k, s.n, x + 0.5, y + 0.5, z + 0.5, undefined, s.d !== undefined || s.e ? { d: s.d, e: s.e } : undefined); };
      if (d.keepContents) { const extra = ent.items.some(Boolean) ? { c: ent.items } : undefined; if (P.mode !== 'creative' || o.natural) this.drops.spawn(d.key, 1, x + 0.5, y + 0.5, z + 0.5, undefined, extra); }
      else { for (const s of ent.items || []) spill(s); spill(ent.in); spill(ent.fuel); spill(ent.out); for (const s of ent.bottles || []) spill(s); for (const s of ent.ing || []) spill(s); }
      w.ents.delete(key);
    }
    w.meta.delete(key); w.loot.delete(key); if (w.spawners.has(key)) { w.spawners.delete(key); }
    const survival = P.mode !== 'creative' || o.natural, drops = survival && !o.noDrops ? (d.keepContents && ent ? [] : dropsFor(d, Math.random, tool)) : [];
    for (const [k, n] of drops) { if (ITEMS[k]) { this.drops.spawn(k, n, x + 0.5, y + 0.4, z + 0.5); this.stat(k, n); if (k.endsWith('log') || k === 'log') this.stat('logs', n); } }
    if (!o.explosion && o.natural !== true && P.mode !== 'creative') { const xr = XP_ORE[d.key]; if (xr && drops.length) P.addXp(xr[0] + Math.floor(Math.random() * (xr[1] - xr[0] + 1))); }
    if (d.crop && d.stage === d.maxStage) this.stat('harvest'); this.stat('mined'); this.stat('mined_' + d.key); if (d.key === 'ancient_debris') this.stat('ancient_debris');
    let col = TILE_SPECS[d.tex.side]?.c || '#888'; if (col.length > 7) col = col.slice(0, 7);
    this.fx.burst(x + 0.5, y + 0.5, z + 0.5, col, 10); this.sound('dig', 0.8, 0.8 + Math.random() * 0.4);
    return true;
  }
  // ---------- explosions & tnt ----------
  primeTnt(x, y, z, fuse = 3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.98), new THREE.MeshBasicMaterial({ color: 0xc8382f })); m.position.set(x, y + 0.5, z); this.scene.add(m);
    this.tnts.push({ x, y, z, t: fuse, mesh: m, vy: 3 }); this.sound('fire', 0.7);
  }
  explode(x, y, z, r, o = {}) {
    const w = this.world, P = this.player, grief = o.fromMob ? this.rules.mobGriefing : this.rules.tntExplodes;
    this.sound('explode', 1, 1, x, y, z); this.fx.burst(x, y, z, 0xffa040, 40, 7); this.fx.burst(x, y, z, 0x555555, 30, 5);
    if (!o.noBlocks && grief !== false) {
      const R = Math.ceil(r);
      for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) {
        const d = Math.hypot(dx, dy, dz); if (d > r || Math.random() > 1.15 - d / r) continue;
        const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz, id = w.getBlock(bx, by, bz); if (id === 0 || id === 255) continue; const bd = BLOCKS[id];
        if (bd.hard === Infinity || id === B.obsidian || bd.liquid || id === B.end_portal || id === B.nether_portal) continue;
        if (id === B.tnt) { w.setBlock(bx, by, bz, 0); this.primeTnt(bx + 0.5, by, bz + 0.5, 0.4 + Math.random() * 0.8); continue; }
        this.breakBlock(bx, by, bz, { explosion: true, natural: true, noDrops: Math.random() > 0.3 });
      }
    }
    if (o.glass) for (const [a, b, c] of [[0, 0, 0]]) void a, b, c;
    if (o.glass) { const R = Math.ceil(r) + 1; for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) { const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz; if (w.getBlock(bx, by, bz) === B.glass) w.setBlock(bx, by, bz, 0); } }
    if (o.fire) for (let i = 0; i < 6; i++) this.fx.burst(x + (Math.random() - 0.5) * r, y, z + (Math.random() - 0.5) * r, 0xff7020, 4);
    const dp = Math.hypot(P.pos.x - x, P.pos.y + 0.9 - y, P.pos.z - z);
    if (dp < r * 2 && !P.dead) { const dmg = (1 - dp / (r * 2)) * r * 6; this.hurtPlayer(dmg, 'explosion'); const l = dp || 1; P.vel.x += ((P.pos.x - x) / l) * (r * 2 - dp) * 1.2; P.vel.y += 6 * (1 - dp / (r * 2)); P.vel.z += ((P.pos.z - z) / l) * (r * 2 - dp) * 1.2; }
    for (const m of this.mobs.list) { if (m.dead) continue; const d = Math.hypot(m.pos.x - x, m.pos.y + 0.8 - y, m.pos.z - z); if (d < r * 2) this.mobs.hurt(m, (1 - d / (r * 2)) * r * 6, { from: o.fromMob && m.def.cat === 'hostile' ? 'force' : 'force', dir: [m.pos.x - x, m.pos.z - z], kb: 1.5 }); }
    if (o.crystal) { /* handled by bosses */ }
    this.stat('tnt');
  }
  // ---------- main frame ----------
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = clamp((now - this.last) / 1000, 0.0005, 0.05); this.last = now; this.dt = dt;
    this.frames++; this.fpsT += dt; if (this.fpsT >= 0.5) { this.fps = Math.round(this.frames / this.fpsT); this.frames = 0; this.fpsT = 0; }
    try {
      if (this.state === 'menu') this.menuFrame(dt); else if (this.state === 'playing') this.playFrame(dt);
    } catch (err) {
      console.error(err);
      if (!this.errShown) { this.errShown = true; this.ui.toast('Runtime error', String(err && err.message || err), '⚠'); setTimeout(() => { this.errShown = false; }, 4000); }
    }
    this.renderer.render(this.scene, this.camera);
  }
  menuFrame(dt) {
    const w = this.menuWorld; if (!w) return; this.menuAngle += dt * 0.05; const c = this.menuPos;
    w.update(c.x, c.z, 5, 6); this.chunkRenderer.update({ x: c.x, z: c.z }, 5, 8);
    const gy = w.topY(Math.floor(c.x), Math.floor(c.z)); const y = (gy > 0 ? gy : 40) + 22;
    this.camera.position.set(c.x, y, c.z); this.camera.rotation.set(-0.28, this.menuAngle, 0, 'YXZ');
    this.camera.fov = 70; this.camera.updateProjectionMatrix();
    this.dayFrac = 0.18; this.weather.rain = 0; this.weather.thunder = 0; this.weather.flash = 0;
    this.player.pos = { x: c.x, y, z: c.z }; this.world = w;
    this.sky.update(dt, this, this.camera); this.handMesh.visible = false; this.sel.visible = false; this.crack.visible = false;
  }
  playFrame(dt) {
    const P = this.player, w = this.world, paused = this.paused;
    if (paused) { this.sky.update(0, this, this.camera); return; }
    this.time += this.rules.doDaylightCycle ? dt : 0; this.dayFrac = (this.time / DAY_LEN) % 1; this.playTime += dt;
    const inp = this.readInput();
    if (!P.dead) P.update(dt, P.mount && !P.mount.def.rideable ? { ...inp, f: 0, b: 0, l: 0, r: 0, jump: 0 } : inp, w, this.rules);
    for (const ev of P.events) this.onPlayerEvent(ev); P.events.length = 0;
    const rd = this.settings.renderDistance; w.update(P.pos.x, P.pos.z, rd, 7);
    this.chunkRenderer.update({ x: P.pos.x, z: P.pos.z }, rd, 7);
    this.updateTarget(); if (!P.dead && !this.ui.isOpen()) this.interact(dt);
    this.mobs.update(dt); this.drops.update(dt, P, w, (e) => this.pickup(e)); this.projectiles.update(dt);
    this.bosses.update(dt); this.rs.tick(dt);
    this.updateSystems(dt); this.weather.update(dt, this); this.fx.update(dt); this.mp.update(dt);
    this.ui.tickCont(dt);
    // camera
    const bob = this.settings.bobbing !== false && P.onGround && !P.mount ? Math.sin(P.walked * 3.2) * 0.04 * Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 4) : 0;
    const cam = this.camera; cam.position.set(P.pos.x, P.eye + bob, P.pos.z); cam.rotation.set(P.pitch, P.yaw, P.hurtT > 0 ? Math.sin(P.hurtT * 20) * 0.08 : 0, 'YXZ');
    if (P.sleeping > 0) cam.rotation.set(-0.2, P.yaw, 0.5, 'YXZ');
    cam.fov += ((this.settings.fov + (P.sprinting ? 8 : 0) + (P.fx.speed > 0 ? 4 : 0) + (P.gliding ? 14 : 0)) - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix();
    const bx = Math.floor(cam.position.x), by = Math.floor(cam.position.y), bz = Math.floor(cam.position.z);
    this.camUnderwater = w.getBlock(bx, by, bz) === B.water; this.camLava = w.getBlock(bx, by, bz) === B.lava;
    this.sky.update(dt, this, cam); this.updateHand(dt);
    this.ui.updateHud(dt);
    // sleeping fade
    if (this.sleepT > 0) { this.sleepT -= dt; if (this.sleepT <= 0) { this.time = Math.ceil(this.time / DAY_LEN) * DAY_LEN + 20; P.sleeping = 0; this.flag('slept'); this.say('Good morning!'); this.weather.set('clear'); } }
    Sound.tick(dt, { dim: w.dim, night: this.isNight() });
    // autosave
    if (performance.now() - this.lastSave > 60000) { this.lastSave = performance.now(); this.saveGame(false); }
  }
  onPlayerEvent(ev) {
    const P = this.player;
    switch (ev) {
      case 'step': { const id = this.world.getBlock(Math.floor(P.pos.x), Math.floor(P.pos.y - 0.2), Math.floor(P.pos.z)); this.sound('step', 0.7, id === B.sand || id === B.gravel ? 0.7 : id === B.stone || id === B.cobble ? 1.3 : 1); break; }
      case 'hurt': this.sound('hurt', 0.8); break;
      case 'levelup': this.sound('levelup', 0.7); this.ui.toast('Level up!', 'XP level ' + P.level, '✦'); break;
      case 'land': this.sound('step', 1, 0.6); break;
      case 'glide': this.flag('elytra_flown'); this.say('Gliding with elytra'); break;
      case 'break': this.say('Your armor broke!'); break;
      case 'died': this.onDeath(); break;
      default: break;
    }
  }
  onDeath() {
    const P = this.player; this.stat('deaths'); this.mouse.left = this.mouse.right = false; try { document.exitPointerLock(); } catch { /* ignore */ }
    if (!this.rules.keepInventory) { for (const s of P.inv.clearAll()) this.dropFromPlayer(s); if (P.xpPoints) { for (let i = 0; i < Math.min(8, P.level); i++) this.fx.burst(P.pos.x, P.pos.y + 1, P.pos.z, 0x80ff40, 3); P.level = 0; P.xpFrac = 0; P.xpPoints = 0; } }
    if (P.mount) this.mobs.dismount(P); P.mount = null; this.ui.closeContainer();
    const names = { fall: 'fell from a high place', lava: 'tried to swim in lava', fire: 'burned to death', drown: 'drowned', starve: 'starved to death', explosion: 'blew up', void: 'fell out of the world', arrow: 'was shot', magic: 'was killed by magic', mob: 'was slain by ' + (this.deathBy || 'a mob') };
    this.say(`You ${names[P.deathCause] || 'died'}`); this.ui.death(`You ${names[P.deathCause] || 'died'}`);
    this.sound('hurt', 1, 0.5);
    if (this.hardcore) Saves.remove(this.meta.id).catch(() => {});
  }
  respawn() {
    const P = this.player; if (this.world.dim !== 'overworld') this.setDimension('overworld');
    const w = this.world; const sp = P.spawn || w.gen.findSpawn(); const cx = Math.floor(sp.x / 16), cz = Math.floor(sp.z / 16);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.chunks.has(ck(cx + dx, cz + dz))) w.generateSync(cx + dx, cz + dz);
    let gy = w.groundY(Math.floor(sp.x), Math.floor(sp.z)); if (w.getBlock(Math.floor(sp.x), Math.floor(sp.y), Math.floor(sp.z)) === B.bed || gy < 0) gy = Math.floor(sp.y) - 1;
    P.pos = { x: sp.x, y: gy + 1.2, z: sp.z }; P.vel = { x: 0, y: 0, z: 0 }; P.hp = P.maxHp; P.food = 20; P.sat = 5; P.air = 15; P.dead = false; P.burn = 0; P.fx = { speed: 0, strength: 0, fire: 0, regen: 0 }; P.invuln = 2; P.fallDist = 0; P.gliding = false;
    this.ui.hide(); this.ui.setHud(true); this.requestLock(); this.refreshHand();
  }
  // ---------- targeting & interaction ----------
  updateTarget() {
    const P = this.player, w = this.world; this.target = null; this.sel.visible = false;
    if (this.ui.isOpen() || P.dead) { this.crack.visible = false; return; }
    const [dx, dy, dz] = P.look(), reach = P.mode === 'creative' ? 6 : 4.8, ox = P.pos.x, oy = P.eye, oz = P.pos.z;
    const bh = w.raycast(ox, oy, oz, dx, dy, dz, reach), lim = bh ? bh.dist : reach;
    const mh = this.mobs.ray(ox, oy, oz, dx, dy, dz, lim), bs = this.bosses.rayHit(ox, oy, oz, dx, dy, dz, Math.min(lim, 7));
    if (bs && (!mh || bs.dist < mh.dist)) this.target = { type: 'boss', boss: bs.boss, dist: bs.dist };
    else if (mh) this.target = { type: 'mob', mob: mh.mob, dist: mh.dist };
    else if (bh) { this.target = { type: 'block', ...bh }; this.sel.visible = true; this.sel.position.set(bh.x + 0.5, bh.y + 0.5, bh.z + 0.5); }
    if (!this.target || this.target.type !== 'block') { this.crack.visible = false; }
  }
  interact(dt) {
    const P = this.player, m = this.mouse, t = this.target, held = P.inv.held(), hd = held ? ITEMS[held.k] : null, creative = P.mode === 'creative';
    this.attackCD -= dt; this.rcd -= dt; this.mineCD -= dt; if (this.swing > 0) this.swing -= dt * 5;
    // attack / mine
    if (m.click) { m.click = false; if (t && (t.type === 'mob' || t.type === 'boss') && this.attackCD <= 0) { this.attack(t, held, hd); this.attackCD = 0.45; this.swing = 1; } else if (!t || t.type === 'block') this.swing = 1; }
    if (m.left && t && t.type === 'block') this.mining(dt, t, held, hd, creative); else { this.mine = null; this.crack.visible = false; }
    // use
    if (this.useT > 0 && !m.right) { this.useT = 0; }
    if (m.rclick) { m.rclick = false; this.rcd = 0; this.useAction(true); }
    else if (m.right && this.rcd <= 0) { if (this.useT > 0) { this.useT += dt; if (this.useT > 1.5) { this.finishUse(); this.useT = 0; this.rcd = 0.5; } } else { this.rcd = 0.22; this.useAction(false); } }
    if (this.fish) this.updateFishing(dt);
    if (P.mount && P.mount.def.rideable && !this.input.sneak) { /* ride handled in mobs */ }
  }
  mining(dt, t, held, hd, creative) {
    const P = this.player, d = BLOCKS[t.id];
    if (creative) { if (this.mineCD <= 0) { this.mineCD = 0.22; if (this.breakBlock(t.x, t.y, t.z)) this.swing = 1; } return; }
    if (d.hard === Infinity) return;
    if (!this.mine || this.mine.x !== t.x || this.mine.y !== t.y || this.mine.z !== t.z) this.mine = { x: t.x, y: t.y, z: t.z, p: 0, snd: 0 };
    const tool = hd && hd.tool ? hd : null; let bt = breakTime(d, tool, held?.e?.efficiency || 0); if (!P.onGround && !P.inWater) bt *= 5; if (P.headWater) bt *= 5;
    this.mine.p += dt / Math.max(0.04, bt); this.mine.snd -= dt; if (this.mine.snd <= 0) { this.mine.snd = 0.25; this.sound('dig', 0.45, 0.6 + Math.random() * 0.3); this.fx.burst(t.x + 0.5 + t.face[0] * 0.5, t.y + 0.5 + t.face[1] * 0.5, t.z + 0.5 + t.face[2] * 0.5, (TILE_SPECS[d.tex.side]?.c || '#888').slice(0, 7), 2, 1.5); }
    this.crack.visible = true; this.crack.position.set(t.x + 0.5, t.y + 0.5, t.z + 0.5);
    this.crack.material.opacity = this.mine.p * 0.6; this.swing = Math.max(this.swing, 0.5);
    if (this.mine.p >= 1) { if (this.breakBlock(t.x, t.y, t.z) && held && hd.dur && hd.tool && d.hard > 0) { if (wear(held, hd.tool === 'sword' ? 2 : 1)) { P.inv.slots[P.inv.sel] = null; this.sound('hit'); this.say(hd.name + ' broke'); this.refreshHand(); } } P.exh += 0.005; this.mine = null; this.crack.visible = false; }
  }
  attack(t, held, hd) {
    const P = this.player; let dmg = hd && hd.dmg ? hd.dmg : 1; if (P.fx.strength > 0) dmg += 3; if (held?.e?.sharpness) dmg += held.e.sharpness * 1.25;
    const crit = !P.onGround && P.vel.y < -1 && !P.inWater; if (crit) dmg *= 1.5; P.exh += 0.1;
    const [lx, , lz] = P.look();
    if (t.type === 'boss') { this.bosses.hurt(t.boss, dmg); }
    else if (t.mob.def.cat === 'vehicle') { this.mobs.kill(t.mob, { from: 'player' }); }
    else {
      if (crit) this.fx.burst(t.mob.pos.x, t.mob.pos.y + 1.2, t.mob.pos.z, 0xffffff, 8);
      this.mobs.hurt(t.mob, dmg, { from: 'player', dir: [lx, lz], kb: held?.e?.knockback ? 2 : 1 });
      this.sound('hit', 0.8, 1);
    }
    if (held && hd.dur && (hd.tool || hd.armor === undefined) && hd.tool) { if (wear(held, hd.tool === 'sword' ? 1 : 2)) { P.inv.slots[P.inv.sel] = null; this.say(hd.name + ' broke'); this.refreshHand(); } }
  }
  pickup(e) {
    const P = this.player; const left = P.inv.add(e.k, e.n, e.extra); if (left < e.n) { this.sound('pop', 0.5, 1 + Math.random() * 0.4); this.stat('got_' + e.k, e.n - left); if (e.k === 'elytra') this.flag('elytra_got'); this.refreshHand(); } return left;
  }
  // ---- right click ----
  useAction(edge) {
    const P = this.player, t = this.target, held = P.inv.held(), hd = held ? ITEMS[held.k] : null; this.swing = 1;
    if (t && t.type === 'mob') { if (edge && this.mobs.interact(t.mob, held, P)) { this.refreshHand(); return; } }
    if (t && t.type === 'block') { if (!P.sneaking || !held) { if (this.useBlock(t, held)) return; } }
    if (!held) return;
    if (hd.armor && !hd.armor.pts && !hd.elytra) return;
    if (hd.armor) { const slot = hd.armor.slot, cur = P.inv.armor[slot]; P.inv.armor[slot] = held; P.inv.slots[P.inv.sel] = cur; this.sound('click'); this.refreshHand(); return; }
    if (hd.food && (P.food < 20 || hd.heal) && !P.dead) { if (edge || this.useT === 0) this.useT = 0.001; return; }
    if (hd.potion) { this.useT = 0.001; return; }
    if (!edge && !(hd.block || hd.plants)) return;
    this.useItem(held, hd, t, edge);
  }
  finishUse() {
    const P = this.player, held = P.inv.held(); if (!held) return; const hd = ITEMS[held.k];
    if (hd.potion) {
      const fx = POTION_EFFECTS[hd.potion] || {}; if (fx.heal) P.heal(fx.heal); if (fx.speed) P.fx.speed = fx.speed; if (fx.strength) P.fx.strength = fx.strength; if (fx.fire) { P.fx.fire = fx.fire; P.burn = 0; }
      if (P.mode !== 'creative') { P.inv.slots[P.inv.sel] = mk('glass_bottle', 1); } this.sound('eat', 0.6); this.say('You drank ' + hd.name);
    }
    else if (hd.food) { P.eat(hd.food); if (hd.heal) P.heal(hd.heal); if (held.k === 'rotten_flesh' && Math.random() < 0.8) { P.food = Math.max(0, P.food - 2); } if (P.mode !== 'creative') P.inv.takeHeld(1); this.stat('ate'); this.sound('eat', 0.7); }
    this.refreshHand();
  }
  openStation(kind, x, y, z) {
    const w = this.world, key = `${x},${y},${z}`; let ent = w.ents.get(key);
    const mkEnt = (type, n) => { const e = { type, items: new Array(n).fill(null) }; w.ents.set(key, e); return e; };
    switch (kind) {
      case 'crafting': this.openContainer('crafting'); break;
      case 'furnace': case 'blast': case 'smoker': { if (!ent) { ent = newFurnace(kind); w.ents.set(key, ent); } this.openContainer(kind, { ent }); break; }
      case 'chest': case 'shulker': case 'dispenser': case 'hopper': {
        const n = { chest: 27, shulker: 27, dispenser: 9, hopper: 5 }[kind];
        if (!ent) {
          ent = mkEnt(kind, n); const lt = w.loot.get(key);
          if (lt) { const rnd = mulberry32(hash3(this.seed, x, y, z)); const stacks = rollLoot(lt, rnd), slots = [...Array(n).keys()].sort(() => rnd() - 0.5); stacks.forEach(([k, c], i) => { if (ITEMS[k]) ent.items[slots[i]] = mk(k, c); }); w.loot.delete(key); }
        }
        this.openContainer(kind, { ent }); break;
      }
      case 'anvil': case 'smithing': case 'enchant': this.openContainer(kind); break;
      case 'brewing': { if (!ent) { ent = { type: 'brewing', bottles: [null, null, null], ing: [null], prog: 0, items: [] }; w.ents.set(key, ent); } this.openContainer('brewing', { ent }); break; }
      default: break;
    }
  }
  useBlock(t, held) {
    const w = this.world, d = BLOCKS[t.id], P = this.player;
    if (d.station) { if (d.station === 'bed') { this.useBed(t); return true; } let kind = d.station; if (d.key === 'dropper') kind = 'dispenser'; this.openStation(kind, t.x, t.y, t.z); return true; }
    if (d.rs === 'lever' || d.rs === 'button' || d.rs === 'door') { if (this.rs.interact(t.x, t.y, t.z)) return true; }
    if (t.id === B.end_portal_frame && held && held.k === 'eye_of_ender') { w.setBlock(t.x, t.y, t.z, B.end_portal_frame_eye); if (P.mode !== 'creative') P.inv.takeHeld(1); this.sound('portal', 0.6); this.tryEndPortal(t.x, t.y, t.z); this.refreshHand(); return true; }
    if (held && held.k === 'bone_meal' && (BLOCKS[t.id].crop || t.id === B.sapling || t.id === B.grass)) { if (this.boneMeal(t)) { if (P.mode !== 'creative') P.inv.takeHeld(1); this.refreshHand(); return true; } }
    return false;
  }
  boneMeal(t) {
    const w = this.world, d = BLOCKS[t.id];
    if (d.crop && d.stage < d.maxStage) { w.setBlock(t.x, t.y, t.z, B[`${d.crop}_${Math.min(d.maxStage, d.stage + 1 + Math.floor(Math.random() * 2))}`]); this.fx.burst(t.x + 0.5, t.y + 0.5, t.z + 0.5, 0x40ff60, 8); return true; }
    if (t.id === B.sapling) { this.growTree(t.x, t.y, t.z); return true; }
    if (t.id === B.grass) { for (let i = 0; i < 8; i++) { const x = t.x + Math.floor(Math.random() * 5) - 2, z = t.z + Math.floor(Math.random() * 5) - 2; for (let y = t.y + 1; y >= t.y - 1; y--) if (w.getBlock(x, y, z) === 0 && w.getBlock(x, y - 1, z) === B.grass) { w.setBlock(x, y, z, Math.random() < 0.15 ? B.flower_red : B.tall_grass); break; } } return true; }
    return false;
  }
  growTree(x, y, z) {
    const w = this.world, rnd = Math.random; w.setBlock(x, y, z, 0);
    for (const [dx, dy, dz, id] of treeBlocks('oak', rnd)) { const g = w.getBlock(x + dx, y + dy, z + dz); if (g === 0 || g === B.leaves || g === B.tall_grass) w.setBlock(x + dx, y + dy, z + dz, id); }
  }
  useBed(t) {
    const P = this.player; if (this.world.dim !== 'overworld') { this.explode(t.x + 0.5, t.y + 0.5, t.z + 0.5, 4, { fromMob: false }); this.world.setBlock(t.x, t.y, t.z, 0); return; }
    P.spawn = { x: t.x + 0.5, y: t.y + 1, z: t.z + 0.5 };
    if (this.isNight() || this.weather.thunder > 0.5) { if (this.mobs.nearby(P.pos.x, P.pos.y, P.pos.z, 12, (m) => m.def.cat === 'hostile').length) { this.say('You may not rest now, monsters are nearby'); return; } this.sleepT = 2.2; P.sleeping = 2.2; this.say('Sleeping...'); this.sound('click'); P.heal(20); } else this.say('Respawn point set. You can only sleep at night.');
  }
  useItem(held, hd, t, edge) {
    const P = this.player, w = this.world, creative = P.mode === 'creative', eye = [P.pos.x, P.eye, P.pos.z], [dx, dy, dz] = P.look();
    const consume = () => { if (!creative) { P.inv.takeHeld(1); } this.refreshHand(); };
    const liq = () => w.raycast(eye[0], eye[1], eye[2], dx, dy, dz, 5, true);
    const k = held.k;
    if (k === 'bucket') { const h = liq(); if (h && (h.id === B.water || h.id === B.lava)) { w.setBlock(h.x, h.y, h.z, 0); const fk = h.id === B.water ? 'water_bucket' : 'lava_bucket'; if (!creative) { if (held.n > 1) { held.n--; if (P.inv.add(fk, 1)) this.dropFromPlayer(mk(fk, 1)); } else P.inv.slots[P.inv.sel] = mk(fk, 1); } this.sound('splash', 0.7); this.refreshHand(); } return; }
    if (hd.places) { const h = liq(); const tgt = h && !(h.id === B.water && false) ? [h.x + (h.id === B.water || h.id === B.lava ? 0 : h.face[0]), h.y + (h.id === B.water || h.id === B.lava ? 0 : h.face[1]), h.z + (h.id === B.water || h.id === B.lava ? 0 : h.face[2])] : null; if (tgt) { if (w.dim === 'nether' && hd.places === 'water') { this.fx.burst(tgt[0] + 0.5, tgt[1] + 0.5, tgt[2] + 0.5, 0xcccccc, 10); this.sound('fire', 0.5); } else w.setBlock(tgt[0], tgt[1], tgt[2], B[hd.places]); if (!creative) P.inv.slots[P.inv.sel] = mk('bucket', 1); this.sound('splash', 0.7); this.refreshHand(); } return; }
    if (k === 'glass_bottle') { const h = liq(); if (h && h.id === B.water) { consume(); const left = P.inv.add('potion_water', 1); if (left) this.dropFromPlayer(mk('potion_water', 1)); this.sound('splash', 0.5); } return; }
    if (k === 'flint_and_steel') { if (!t || t.type !== 'block') return; if (t.id === B.tnt) { w.setBlock(t.x, t.y, t.z, 0); this.primeTnt(t.x + 0.5, t.y, t.z + 0.5, 3); } else if (!this.lightPortal(t.x + t.face[0], t.y + t.face[1], t.z + t.face[2])) { this.sound('fire', 0.4); return; } this.sound('fire', 0.8); if (!creative && wear(held, 1)) P.inv.slots[P.inv.sel] = null; this.refreshHand(); return; }
    if (hd.tool === 'hoe') { if (t && t.type === 'block' && (t.id === B.grass || t.id === B.dirt) && w.getBlock(t.x, t.y + 1, t.z) === 0) { w.setBlock(t.x, t.y, t.z, B.farmland); this.sound('dig', 0.6); if (!creative && wear(held, 1)) P.inv.slots[P.inv.sel] = null; this.refreshHand(); } return; }
    if (hd.plants) { if (t && t.type === 'block' && t.face[1] === 1 && w.getBlock(t.x, t.y + 1, t.z) === 0) { const pb = BLOCKS[B[hd.plants]], ok = pb.crop === 'nether_wart' ? t.id === B.soul_sand : t.id === B.farmland; if (ok) { w.setBlock(t.x, t.y + 1, t.z, B[hd.plants]); consume(); this.sound('place', 0.6); this.stat('placed'); return; } } if (!hd.block && !hd.food) return; }
    if (k === 'fishing_rod') { this.castOrReel(held); return; }
    if (k === 'boat') { const h = liq(); if (h) { const m = this.mobs.spawn('boat', h.x + 0.5 + (h.id === B.water ? 0 : h.face[0]), h.y + (h.id === B.water ? 0.4 : h.face[1] + 0.1), h.z + 0.5 + (h.id === B.water ? 0 : h.face[2])); if (m) { m.yaw = P.yaw; consume(); } } return; }
    if (k === 'minecart') { if (t && t.type === 'block' && (t.id === B.rail || t.id === B.powered_rail)) { const m = this.mobs.spawn('minecart', t.x + 0.5, t.y + 0.06, t.z + 0.5); if (m) consume(); } return; }
    if (k === 'ender_pearl') { this.projectiles.shoot('pearl', { x: P.pos.x, y: P.eye - 0.1, z: P.pos.z }, { x: P.pos.x + dx * 10, y: P.eye + dy * 10, z: P.pos.z + dz * 10 }, 'player', 24, 0); consume(); this.sound('bow', 0.6); this.stat('pearl_thrown'); return; }
    if (k === 'eye_of_ender') { this.throwEye(); consume(); return; }
    if (hd.block && t && t.type === 'block') this.placeBlock(t, held, hd);
    void edge;
  }
  placeBlock(t, held, hd) {
    const P = this.player, w = this.world, nx = t.x + t.face[0], ny = t.y + t.face[1], nz = t.z + t.face[2];
    if (ny < 0 || ny >= 128) return; const tid = w.getBlock(nx, ny, nz), td = BLOCKS[tid];
    if (!(tid === 0 || td.liquid || tid === B.tall_grass || tid === B.dead_bush)) return;
    const id = B[held.k]; const d = BLOCKS[id]; if (id === undefined || d.liquid) return;
    if (d.solid && P.pos.x + HW > nx && P.pos.x - HW < nx + 1 && P.pos.z + HW > nz && P.pos.z - HW < nz + 1 && P.pos.y + PH > ny && P.pos.y < ny + 1) return;
    if ((d.shape === 'cross' || d.shape === 'flat') && !d.rs && id !== B.torch && !w.isSolid(nx, ny - 1, nz)) return;
    if (id === B.sugarcane && ![B.sand, B.dirt, B.grass, B.sugarcane, B.red_sand].includes(w.getBlock(nx, ny - 1, nz))) return;
    if ((id === B.sapling || id === B.flower_red || id === B.flower_yellow) && ![B.grass, B.dirt, B.podzol, B.farmland].includes(w.getBlock(nx, ny - 1, nz))) return;
    w.setBlock(nx, ny, nz, id);
    if (d.directional) { const m = this.rs.meta(nx, ny, nz); m.dir = dirFromLook(P.look(), d.rs !== 'repeater'); }
    if (held.k === 'shulker_box' && held.c) w.ents.set(`${nx},${ny},${nz}`, { type: 'shulker', items: held.c });
    if (id === B.wither_skull) this.bosses.checkWitherBuild(nx, ny, nz);
    if (P.mode !== 'creative') P.inv.takeHeld(1); this.refreshHand();
    this.stat('placed'); this.stat('placed_' + held.k); this.sound('place', 0.8, 0.9 + Math.random() * 0.2); this.swing = 1;
    this.rs.queue.set(`${nx},${ny},${nz}`, [nx, ny, nz]);
    void hd;
  }
  // ---- fishing ----
  castOrReel(held) {
    const P = this.player, w = this.world;
    if (this.fish) {
      const f = this.fish;
      if (f.bite) {
        const r = Math.random(); const loot = r < 0.72 ? ['fish', 1] : r < 0.88 ? [['stick', 'string', 'bone', 'leather', 'rotten_flesh'][Math.floor(Math.random() * 5)], 1] : r < 0.97 ? ['gold_ingot', 1] : ['saddle', 1];
        this.drops.spawn(loot[0], loot[1], f.x, f.y + 0.5, f.z, { x: (P.pos.x - f.x) * 1.5, y: 5, z: (P.pos.z - f.z) * 1.5 });
        this.stat('fished'); P.addXp(1 + Math.floor(Math.random() * 3));
        this.sound('splash', 0.6); if (P.mode !== 'creative' && wear(held, 1)) { P.inv.slots[P.inv.sel] = null; this.refreshHand(); }
      }
      this.fish = null; this.bobber.visible = false; return;
    }
    const [dx, dy, dz] = P.look(), h = w.raycast(P.pos.x, P.eye, P.pos.z, dx, dy, dz, 14, true);
    if (h && h.id === B.water) { this.fish = { x: h.x + 0.5, y: h.y + 0.9, z: h.z + 0.5, t: 3 + Math.random() * 7, bite: false, life: 0 }; this.bobber.visible = true; this.sound('splash', 0.5); }
    else this.say('Cast the line into water');
  }
  updateFishing(dt) {
    const f = this.fish, P = this.player; f.life += dt; if (Math.hypot(P.pos.x - f.x, P.pos.z - f.z) > 16 || f.life > 40 || P.inv.held()?.k !== 'fishing_rod') { this.fish = null; this.bobber.visible = false; return; }
    f.t -= dt; if (f.t <= 0 && !f.bite) { f.bite = true; f.t = 1.6; this.sound('splash', 0.8); this.say('Something is biting! Right-click to reel in.'); }
    else if (f.t <= 0 && f.bite) { f.bite = false; f.t = 3 + Math.random() * 7; }
    this.bobber.position.set(f.x, f.y - (f.bite ? 0.25 : 0) + Math.sin(f.life * 3) * 0.03, f.z);
  }
  // ---- portals ----
  lightPortal(x, y, z) {
    const w = this.world;
    for (const axis of [0, 1]) {
      const ax = axis === 0 ? [1, 0] : [0, 1]; let by = y; while (by > 0 && w.getBlock(x, by - 1, z) === 0) by--; if (w.getBlock(x, by - 1, z) !== B.obsidian) continue;
      let lx = x, lz = z; while (w.getBlock(lx - ax[0], by, lz - ax[1]) === 0 && Math.abs(lx - x) + Math.abs(lz - z) < 22) { lx -= ax[0]; lz -= ax[1]; } if (w.getBlock(lx - ax[0], by, lz - ax[1]) !== B.obsidian) continue;
      let wd = 0; while (w.getBlock(lx + ax[0] * wd, by, lz + ax[1] * wd) === 0 && wd < 22) wd++; if (wd < 2 || w.getBlock(lx + ax[0] * wd, by, lz + ax[1] * wd) !== B.obsidian) continue;
      let ht = 0; while (ht < 22 && w.getBlock(lx, by + ht, lz) === 0) ht++; if (ht < 3) continue;
      let ok = true; for (let i = 0; i < wd && ok; i++) { if (w.getBlock(lx + ax[0] * i, by - 1, lz + ax[1] * i) !== B.obsidian || w.getBlock(lx + ax[0] * i, by + ht, lz + ax[1] * i) !== B.obsidian) ok = false; for (let j = 0; j < ht && ok; j++) if (w.getBlock(lx + ax[0] * i, by + j, lz + ax[1] * i) !== 0) ok = false; }
      for (let j = 0; j < ht && ok; j++) if (w.getBlock(lx - ax[0], by + j, lz - ax[1]) !== B.obsidian || w.getBlock(lx + ax[0] * wd, by + j, lz + ax[1] * wd) !== B.obsidian) ok = false;
      if (!ok) continue;
      for (let i = 0; i < wd; i++) for (let j = 0; j < ht; j++) w.setBlock(lx + ax[0] * i, by + j, lz + ax[1] * i, B.nether_portal);
      this.flag('portal_lit'); this.sound('portal', 0.8); return true;
    }
    return false;
  }
  tryEndPortal(x, y, z) {
    const w = this.world;
    for (let cx = x - 4; cx <= x + 4; cx++) for (let cz = z - 4; cz <= z + 4; cz++) {
      let ok = true;
      for (let i = -1; i <= 1 && ok; i++) for (const [a, b] of [[i, -2], [i, 2], [-2, i], [2, i]]) if (w.getBlock(cx + a, y, cz + b) !== B.end_portal_frame_eye) { ok = false; break; }
      if (ok) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) w.setBlock(cx + a, y, cz + b, B.end_portal); this.flag('portal_end'); this.say('The End Portal has been activated!'); this.sound('portal', 1, 0.6); return; }
    }
  }
  throwEye() {
    const P = this.player, st = strongholds(this.seed); if (this.world.dim !== 'overworld') { this.say('The eye fizzles...'); return; }
    let best = null, bd = 1e9; for (const s of st) { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < bd) { bd = d; best = s; } }
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex('eye_of_ender'), transparent: true })); spr.scale.set(0.5, 0.5, 1); spr.position.set(P.pos.x, P.eye, P.pos.z); this.scene.add(spr);
    const dx = best.x - P.pos.x, dz = best.z - P.pos.z, l = Math.hypot(dx, dz) || 1; this.eyes.push({ spr, x: P.pos.x, y: P.eye, z: P.pos.z, dx: dx / l, dz: dz / l, t: 0, dist: bd });
    this.say(bd < 40 ? 'The eye sinks — the stronghold is right below you!' : `Stronghold is ${Math.round(bd)} blocks away`); this.sound('bow', 0.5);
  }
  // ---------- per-frame world systems ----------
  updateSystems(dt) {
    const P = this.player, w = this.world;
    // falling blocks
    for (let i = this.falls.length - 1; i >= 0; i--) { const f = this.falls[i]; f.t -= dt; if (f.t > 0) continue; this.falls.splice(i, 1); const id = w.getBlock(f.x, f.y, f.z); if (!BLOCKS[id]?.gravity) continue; const b = w.getBlock(f.x, f.y - 1, f.z); if (b === 0 || BLOCKS[b]?.liquid || (BLOCKS[b]?.shape === 'cross')) { let y = f.y; while (y > 0 && (w.getBlock(f.x, y - 1, f.z) === 0 || BLOCKS[w.getBlock(f.x, y - 1, f.z)]?.liquid)) y--; w.setBlock(f.x, f.y, f.z, 0); w.setBlock(f.x, y, f.z, id); } }
    // tnt entities
    for (let i = this.tnts.length - 1; i >= 0; i--) { const t = this.tnts[i]; t.t -= dt; t.vy -= 20 * dt; const below = w.isSolid(Math.floor(t.x), Math.floor(t.y + t.vy * dt - 0.05), Math.floor(t.z)); if (!below) t.y += t.vy * dt; else t.vy = 0; t.mesh.position.set(t.x, t.y + 0.5, t.z); t.mesh.material.color.setHex(Math.floor(t.t * 6) % 2 ? 0xffffff : 0xc8382f); t.mesh.scale.setScalar(1 + (t.t < 1 ? (1 - t.t) * 0.15 : 0)); if (t.t <= 0) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); this.tnts.splice(i, 1); this.explode(t.x, t.y + 0.5, t.z, 3.6, {}); } }
    // eyes of ender
    for (let i = this.eyes.length - 1; i >= 0; i--) { const e = this.eyes[i]; e.t += dt; if (e.t < 2.5) { e.x += e.dx * 9 * dt; e.z += e.dz * 9 * dt; e.y += (e.t < 1.2 ? 4 : -0.5) * dt; this.fx.burst(e.x, e.y, e.z, 0x60ffc0, 1, 0.5); } else { e.y -= 8 * dt; if (e.t > 3.2) { this.scene.remove(e.spr); if (Math.random() < 0.8) this.drops.spawn('eye_of_ender', 1, e.x, e.y + 1, e.z); else this.fx.burst(e.x, e.y, e.z, 0x60ffc0, 14); this.eyes.splice(i, 1); continue; } } e.spr.position.set(e.x, e.y, e.z); }
    // furnaces
    for (const e of w.ents.values()) if (e.type === 'furnace') { if (tickFurnace(e, dt)) e.__dirty = true; }
    // portal / gateway contact
    this.portalCD -= dt; const px = Math.floor(P.pos.x), pz = Math.floor(P.pos.z), feet = w.getBlock(px, Math.floor(P.pos.y + 0.2), pz), body = w.getBlock(px, Math.floor(P.pos.y + 1), pz);
    const inNP = feet === B.nether_portal || body === B.nether_portal, inEP = feet === B.end_portal || body === B.end_portal, inGW = feet === B.end_gateway || body === B.end_gateway;
    if (inNP && this.portalCD <= 0 && !P.dead) { this.portalT += dt; if (this.portalT > (P.mode === 'creative' ? 0.2 : 3)) { this.portalT = 0; this.travelNether(); } } else if (!inNP) this.portalT = 0;
    if (inEP && this.portalCD <= 0 && !P.dead) this.travelEnd();
    if (inGW && this.portalCD <= 0 && this.flags.has('dragon_killed')) this.useGateway();
    // lava / cactus / wither effect
    const cx = w.getBlock(px, Math.floor(P.pos.y + 0.3), pz); if (BLOCKS[cx]?.hurt || BLOCKS[w.getBlock(Math.floor(P.pos.x + 0.4), Math.floor(P.pos.y + 0.3), pz)]?.hurt || BLOCKS[w.getBlock(Math.floor(P.pos.x - 0.4), Math.floor(P.pos.y + 0.3), pz)]?.hurt) { this.cactusT = (this.cactusT || 0) + dt; if (this.cactusT > 0.5) { this.cactusT = 0; P.hurt(1, 'generic'); } }
    if (P.fx.wither > 0) { P.fx.wither -= dt; this.witherT = (this.witherT || 0) + dt; if (this.witherT > 1) { this.witherT = 0; if (P.hp > 1 || true) P.hurt(1, 'magic'); } }
    if (P.fx.fire > 0) P.burn = 0;
    // random ticks (crops, saplings, sugar cane)
    this.crop -= dt; if (this.crop <= 0) { this.crop = 0.5; this.randomTicks(); }
    // quests & structures
    this.qT -= dt; if (this.qT <= 0) { this.qT = 1; this.updateQuests(); }
    this.sT -= dt; if (this.sT <= 0) { this.sT = 2; this.updateStructures(); }
    this.spawnerT -= dt; if (this.spawnerT <= 0) { this.spawnerT = 4; this.tickSpawners(); }
    this.stats.distance = (this.stats.distance || 0) + 0; this.stats.distance = Math.floor(P.walked);
    if (this.rT > 0) this.rT -= dt;
    // villager trades restock at dawn
    const day = Math.floor(this.time / DAY_LEN); if (day !== this.lastDay) { this.lastDay = day; for (const m of this.mobs.list) if (m.trades) for (const t of m.trades) t.used = 0; }
  }
  randomTicks() {
    const P = this.player, w = this.world;
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(P.pos.x + (Math.random() - 0.5) * 56), z = Math.floor(P.pos.z + (Math.random() - 0.5) * 56), y = Math.floor(P.pos.y + (Math.random() - 0.5) * 24); if (y < 1 || y > 126) continue;
      const id = w.getBlock(x, y, z); if (id === 0 || id === 255) continue; const d = BLOCKS[id];
      if (d.crop) {
        const below = w.getBlock(x, y - 1, z), ok = d.crop === 'nether_wart' ? below === B.soul_sand : below === B.farmland; if (!ok) continue;
        if (d.stage < d.maxStage) { if (Math.random() < 0.3) w.setBlock(x, y, z, B[`${d.crop}_${d.stage + 1}`]); }
        else if (CROPS[d.crop].fruit && Math.random() < 0.2) { const [ax, az] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)]; const fb = w.getBlock(x + ax, y - 1, z + az); if (w.getBlock(x + ax, y, z + az) === 0 && (fb === B.dirt || fb === B.grass || fb === B.farmland)) w.setBlock(x + ax, y, z + az, B[CROPS[d.crop].fruit]); }
      } else if (id === B.sugarcane) { if (w.getBlock(x, y + 1, z) === 0 && w.getBlock(x, y - 1, z) !== B.sugarcane && Math.random() < 0.15 || (w.getBlock(x, y + 1, z) === 0 && w.getBlock(x, y - 1, z) === B.sugarcane && w.getBlock(x, y - 2, z) !== B.sugarcane && Math.random() < 0.2)) w.setBlock(x, y + 1, z, B.sugarcane); }
      else if (id === B.sapling && Math.random() < 0.08) this.growTree(x, y, z);
      else if (id === B.farmland && w.getBlock(x, y + 1, z) !== 0 && w.isSolid(x, y + 1, z)) w.setBlock(x, y, z, B.dirt);
    }
  }
  tickSpawners() {
    const w = this.world, P = this.player; if (this.rules.difficulty === 'peaceful' || !this.rules.mobSpawning) return;
    for (const [k, mob] of w.spawners) { const [x, y, z] = k.split(',').map(Number); if (Math.hypot(P.pos.x - x, P.pos.y - y, P.pos.z - z) > 16 || w.getBlock(x, y, z) !== B.spawner) continue; if (this.mobs.nearby(x, y, z, 10, (m) => m.type === mob).length >= 4) continue; for (let i = 0; i < 3; i++) { const sx = x + Math.floor(Math.random() * 7) - 3, sz = z + Math.floor(Math.random() * 7) - 3; if (!w.isSolid(sx, y, sz) && !w.isSolid(sx, y + 1, sz) && w.isSolid(sx, y - 1, sz)) { const m = this.mobs.spawn(mob, sx + 0.5, y, sz + 0.5); if (m) { m.keep = true; this.fx.burst(sx + 0.5, y + 1, sz + 0.5, 0xff6020, 8); } break; } } }
  }
  updateQuests() {
    const P = this.player, w = this.world, bio = BIOMES[w.biomeAt(Math.floor(P.pos.x), Math.floor(P.pos.z))];
    if (bio && !bio.nether && !bio.end) this.biomesSeen.add(bio.k); this.stats.biomes_seen = this.biomesSeen.size;
    const ctx = { has: (k, n = 1) => P.inv.has(k, n), count: (k) => P.inv.count(k), s: this.statsProxy(), f: this.flags, dim: w.dim, level: P.level };
    if (w.dim === 'nether') this.flag('in_nether'); if (w.dim === 'end') this.flag('in_end');
    for (const q of this.quests.update(ctx)) {
      this.ui.toast(q.ach ? 'Achievement Unlocked' : 'Quest Complete: ' + q.title, q.desc, q.ach ? '★' : '✔');
      this.sound('levelup', 0.6); P.addXp(q.xp);
      for (const [k, n] of q.items) if (ITEMS[k] && n > 0) { const left = P.inv.add(k, n); if (left) this.dropFromPlayer(mk(k, left)); }
      this.say(`${q.ach ? 'Achievement' : 'Quest'} complete: ${q.title} (+${q.xp} XP)`);
    }
    void QUESTS;
  }
  statsProxy() { return new Proxy(this.stats, { get: (t, k) => t[k] || 0 }); }
  updateStructures() {
    const P = this.player, w = this.world, R = 56; if (this.mp.connected && false) return;
    for (const s of findStructures(w.dim, this.seed, w.gen.col, P.pos.x - R, P.pos.z - R, P.pos.x + R, P.pos.z + R)) {
      const d = Math.hypot(P.pos.x - s.x, P.pos.z - s.z), near = s.type === 'village' ? 48 : s.type === 'endcity' ? 36 : 28;
      if (d < near) this.flag('found_' + s.type);
      if (d < 44 && !w.populated.has(s.key) && w.loadedAround(s.x, s.z, 1)) this.populate(s);
    }
  }
  populate(s) {
    const w = this.world; w.populated.add(s.key); if (this.rules.difficulty === 'peaceful' && s.type !== 'village') return;
    const spawn = (type, x, y, z, o) => { const m = this.mobs.spawn(type, x + 0.5, y, z + 0.5, o); if (m && type !== 'villager' && type !== 'iron_golem' && type !== 'cat') m.keep = true; return m; };
    if (s.type === 'village') {
      const y0 = Math.max(32 + 1, w.gen.col(s.x, s.z).h), houses = villageLayout(this.seed, s.x, s.z).filter((h) => h.type === 'house'); let n = 0;
      for (const h of houses) { if (n >= 7) break; spawn('villager', h.x + 1, y0 + 1.1, h.z + 1, { home: { x: h.x + 0.5, y: y0 + 1, z: h.z + 0.5, cx: s.x + 0.5, cz: s.z + 3.5 } }).bed = { x: h.x - 1.5, z: h.z - 1.5 }; n++; }
      if (!n) spawn('villager', s.x + 2, y0 + 1.1, s.z + 2, { home: { x: s.x + 2, y: y0 + 1, z: s.z + 2, cx: s.x + 0.5, cz: s.z + 0.5 } });
      spawn('iron_golem', s.x + 4, y0 + 1.1, s.z + 4); if (Math.random() < 0.6) spawn('cat', s.x - 3, y0 + 1.1, s.z + 3);
      for (let i = 0; i < 2; i++) spawn('chicken', s.x + 8 + i, y0 + 1.1, s.z - 6);
      return;
    }
    const pos = { mansion: () => [s.x + (Math.random() - 0.5) * 10, s.y + 1.1, s.z + (Math.random() - 0.5) * 10], monument: () => [s.x + (Math.random() - 0.5) * 8, s.y + 4, s.z + (Math.random() - 0.5) * 8], ancient: () => [s.x + 3, s.y + 1.1, s.z + 3], fortress: () => [s.x + 8 - Math.random() * 16, s.y + 1.1, s.z + (Math.random() - 0.5) * 3], bastion: () => [s.x + (Math.random() - 0.5) * 16, s.y + 1.1, s.z + (Math.random() - 0.5) * 16], endcity: () => [s.x + (Math.random() - 0.5) * 4, s.y + 2 + Math.floor(Math.random() * 3) * 6, s.z + (Math.random() - 0.5) * 4] }[s.type];
    if (!pos) return;
    for (const [type, cnt] of s.mobs) for (let i = 0; i < cnt; i++) { const [x, y, z] = pos(); const gy = w.groundY(Math.floor(x), Math.floor(z), Math.floor(y) + 1); const m = spawn(type, Math.floor(x), type === 'shulker' || s.type === 'monument' ? y : gy > 0 ? Math.max(gy + 1.05, y) : y, Math.floor(z)); if (m && type === 'pillager' && i === 0) m.pillagerCaptain = true; if (m && type === 'warden') this.stat('warden_seen'); }
  }
  // ---------- dimensions ----------
  setDimension(dim) {
    const old = this.world; this.mobStore[old.dim] = this.mobs.serialize(); if (old.dim === 'end') this.endState = this.bosses.serialize();
    this.mobs.clear(); this.drops.clear(); this.projectiles.clear(); this.bosses.clear(); this.tnts.length = 0; this.eyes.length = 0; this.falls.length = 0; this.fish = null; this.bobber.visible = false;
    this.setWorld(this.dims[dim]); this.mobs.deserialize(this.mobStore[dim]); this.portalCD = 6; this.portalT = 0;
    if (dim === 'end') { if (this.endState) this.bosses.deserialize(this.endState, 'end'); if (!this.bosses.dragon) this.bosses.enterEnd(); } else if (this.endState && dim === 'overworld') this.bosses.deserialize({ beacons: this.endState.beacons }, dim);
    this.chunkRenderer.uniforms.uDay.value = 1;
  }
  loadAround(w, x, z, r = 2) { const cx = Math.floor(x / 16), cz = Math.floor(z / 16); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (!w.chunks.has(ck(cx + dx, cz + dz))) w.generateSync(cx + dx, cz + dz); }
  travelNether() {
    const P = this.player, from = this.world.dim, to = from === 'nether' ? 'overworld' : 'nether', k = from === 'overworld' ? 1 / 8 : 8;
    const tx = Math.floor(P.pos.x * k), tz = Math.floor(P.pos.z * k); const pets = this.mobs.list.filter((m) => m.tame && Math.hypot(m.pos.x - P.pos.x, m.pos.z - P.pos.z) < 12).map((m) => ({ type: m.type, tame: true, owner: m.owner, hp: m.hp }));
    this.ui.toast(to === 'nether' ? 'The Nether' : 'Overworld', to === 'nether' ? 'Beware of ghasts and lava!' : 'Welcome back', '✦'); this.sound('portal', 1);
    this.setDimension(to); const w = this.world; this.loadAround(w, tx, tz, 2);
    const spot = this.findOrBuildPortal(w, tx, tz); P.pos = { x: spot.x, y: spot.y, z: spot.z }; P.vel = { x: 0, y: 0, z: 0 }; P.fallDist = 0;
    for (const p of pets) this.mobs.spawn(p.type, spot.x + 1, spot.y, spot.z + 1, p);
    if (to === 'nether') this.flag('in_nether'); this.saveGame(false);
  }
  findOrBuildPortal(w, tx, tz) {
    let best = null, bd = 1e9;
    for (const c of w.chunks.values()) { const i0 = c.data.indexOf(B.nether_portal); if (i0 < 0) continue; let i = i0; while (i >= 0) { const x = c.cx * 16 + (i & 15), z = c.cz * 16 + ((i >> 4) & 15), y = i >> 8, d = Math.hypot(x - tx, z - tz); if (d < 40 && d < bd) { bd = d; best = { x, y, z }; } i = c.data.indexOf(B.nether_portal, i + 1); } }
    if (best) { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const x = best.x + dx, z = best.z + dz; if (!w.isSolid(x, best.y, z) && !w.isSolid(x, best.y + 1, z) && w.isSolid(x, best.y - 1, z) && w.getBlock(x, best.y, z) !== B.nether_portal) return { x: x + 0.5, y: best.y + 0.01, z: z + 0.5 }; } return { x: best.x + 0.5, y: best.y + 0.01, z: best.z + 0.5 }; }
    let y = -1;
    if (w.dim === 'nether') { for (let yy = 100; yy > 34; yy--) if (w.isSolid(tx, yy - 1, tz) && !w.isSolid(tx, yy, tz) && !w.isSolid(tx, yy + 1, tz) && !w.isSolid(tx, yy + 2, tz) && !w.liquidAt(tx, yy, tz)) { y = yy; break; } if (y < 0) y = 64; }
    else { y = w.groundY(tx, tz) + 1; if (y < 1) y = 70; if (y <= 33) y = 34; }
    const set = (x, yy, z, id) => w.setBlock(x, yy, z, id);
    for (let x = tx - 2; x <= tx + 3; x++) for (let z = tz - 2; z <= tz + 2; z++) for (let yy = y; yy <= y + 5; yy++) set(x, yy, z, 0);
    for (let x = tx - 1; x <= tx + 2; x++) for (let z = tz - 1; z <= tz + 1; z++) set(x, y - 1, z, B.obsidian);
    for (let yy = y - 1; yy <= y + 3; yy++) for (const x of [tx - 1, tx + 2]) set(x, yy, tz, B.obsidian);
    for (const x of [tx, tx + 1]) { set(x, y - 1, tz, B.obsidian); set(x, y + 3, tz, B.obsidian); for (let yy = y; yy <= y + 2; yy++) set(x, yy, tz, B.nether_portal); }
    return { x: tx + 0.5, y: y + 0.01, z: tz + 1.5 };
  }
  travelEnd() {
    const P = this.player, from = this.world.dim; this.portalCD = 6;
    if (from === 'end') {
      this.ui.toast('The Overworld', 'You return home', '✦');
      this.setDimension('overworld'); const w = this.world, sp = P.spawn || w.gen.findSpawn();
      this.loadAround(w, sp.x, sp.z, 2); const gy = w.groundY(Math.floor(sp.x), Math.floor(sp.z)); P.pos = { x: sp.x, y: Math.max(gy + 1.1, 2), z: sp.z }; P.vel = { x: 0, y: 0, z: 0 }; this.saveGame(false);
      return;
    }
    if (from !== 'overworld') return;
    this.ui.toast('The End', 'Destroy the End Crystals and defeat the Ender Dragon!', '✦');
    this.sound('portal', 1, 0.7);
    this.setDimension('end'); const w = this.world; this.loadAround(w, 0, 24, 2); P.pos = { x: 0.5, y: 65.1, z: 24.5 }; P.vel = { x: 0, y: 0, z: 0 }; P.fallDist = 0; this.flag('in_end'); this.saveGame(false);
  }
  useGateway() {
    const P = this.player, w = this.world; this.portalCD = 6; const g = this.endGate || { x: 70, z: 0 }, a = Math.atan2(g.z, g.x);
    for (let r = 0; r < 140; r += 6) for (let k = 0; k < 8; k++) { const ang = a + k * 0.7 - 2, x = Math.round(Math.cos(ang) * (210 + r)), z = Math.round(Math.sin(ang) * (210 + r)), c = w.gen.col(x, z); if (c.h > 0) { this.loadAround(w, x, z, 1); const gy = w.groundY(x, z); if (gy > 0) { P.pos = { x: x + 0.5, y: gy + 1.1, z: z + 0.5 }; P.vel = { x: 0, y: 0, z: 0 }; this.flag('gateway'); this.ui.toast('End Gateway', 'You arrive at the outer End islands', '✦'); this.sound('portal', 1, 1.3); return; } } }
    const x = Math.round(Math.cos(a) * 210), z = Math.round(Math.sin(a) * 210); this.loadAround(w, x, z, 1);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.setBlock(x + dx, 70, z + dz, B.obsidian); P.pos = { x: x + 0.5, y: 71.1, z: z + 0.5 }; this.flag('gateway');
  }
  // ---------- trading ----------
  openTrade(mob) { this.tradeMob = mob; this.mouse.left = this.mouse.right = false; try { document.exitPointerLock(); } catch { /* ignore */ } this.ui.trade(mob); }
  doTrade(i) {
    const m = this.tradeMob, P = this.player; if (!m) return; const tr = m.trades[i]; if (!tr || tr.used >= tr.uses) return;
    if (P.mode !== 'creative' && !P.inv.has(tr.give[0], tr.give[1])) return; if (P.mode !== 'creative') P.inv.remove(tr.give[0], tr.give[1]);
    const left = P.inv.add(tr.get[0], tr.get[1]); if (left) this.dropFromPlayer(mk(tr.get[0], left));
    tr.used++; this.stat('traded'); P.addXp(2); this.sound('villager', 0.8); this.ui.trade(m);
    this.refreshHand();
  }
  // ---------- hand ----------
  updateHand(dt) {
    const h = this.handMesh; if (!h.visible) return; const s = Math.max(0, this.swing), P = this.player;
    const bob = Math.sin(P.walked * 3.2) * 0.012 * (P.onGround ? 1 : 0);
    h.position.set(0.5 + bob, -0.42 - Math.sin(s * Math.PI) * 0.12 + Math.abs(bob), -0.8 - Math.sin(s * Math.PI) * 0.12); h.rotation.set(0, 0, -0.1 - Math.sin(s * Math.PI) * 0.7 + (this.useT > 0 ? Math.sin(this.useT * 20) * 0.12 : 0));
    void dt;
  }
  // ---------- chat & commands ----------
  handleChat(v) {
    if (!v.startsWith('/')) { this.say(`<${this.mp.name}> ${v}`); if (this.mp.connected) this.mp.sendChat(v); return; }
    const P = this.player, [cmd, ...a] = v.slice(1).trim().split(/\s+/); const allowed = this.rules.cheats || P.mode === 'creative' && false;
    if (cmd === 'help') { this.say('Commands (need cheats): /gamemode, /time, /tp, /give, /weather, /kill, /difficulty, /dimension, /raid, /summon, /xp, /heal, /locate, /seed'); return; }
    if (cmd === 'seed') { this.say('Seed: ' + this.meta.seed); return; }
    if (!allowed) { this.say('Cheats are disabled in this world (enable when creating it).'); return; }
    switch (cmd) {
      case 'gamemode': P.mode = a[0] && a[0][0] === 'c' ? 'creative' : 'survival'; if (P.mode === 'survival') P.flying = false; this.say('Game mode: ' + P.mode); break;
      case 'time': { const v2 = a[1] ?? a[0]; if (v2 === 'day') this.time = Math.floor(this.time / DAY_LEN) * DAY_LEN + 60; else if (v2 === 'night') this.time = Math.floor(this.time / DAY_LEN) * DAY_LEN + 660; else if (!isNaN(+v2)) this.time = +v2; this.say('Time set'); break; }
      case 'tp': if (a.length >= 3) { const [x, y, z] = a.map(Number); P.pos = { x, y, z }; this.loadAround(this.world, x, z, 1); this.say('Teleported'); } break;
      case 'give': { const k = a[0], n = +(a[1] || 1); if (ITEMS[k]) { const left = P.inv.add(k, n); if (left) this.dropFromPlayer(mk(k, left)); this.say(`Gave ${n} ${ITEMS[k].name}`); } else this.say('Unknown item (use the key, e.g. diamond_pickaxe)'); this.refreshHand(); break; }
      case 'weather': this.weather.set(a[0] === 'rain' || a[0] === 'thunder' ? a[0] : 'clear'); this.say('Weather: ' + (a[0] || 'clear')); break;
      case 'kill': P.hp = 0; P.dead = true; P.deathCause = 'generic'; P.events.push('died'); break;
      case 'difficulty': if (['peaceful', 'easy', 'normal', 'hard'].includes(a[0])) { this.rules.difficulty = a[0]; this.meta.difficulty = a[0]; this.say('Difficulty: ' + a[0]); } break;
      case 'dimension': if (this.dims[a[0]] && a[0] !== this.world.dim) { this.setDimension(a[0]); const w = this.world, sp = w.gen.findSpawn(); this.loadAround(w, sp.x, sp.z, 2); const gy = a[0] === 'nether' ? this.findOrBuildPortal(w, 0, 0) : { x: sp.x, y: w.groundY(Math.floor(sp.x), Math.floor(sp.z)) + 1.1, z: sp.z }; P.pos = { x: gy.x, y: gy.y, z: gy.z }; if (a[0] === 'end') { P.pos = { x: 0.5, y: 65.1, z: 24.5 }; this.loadAround(w, 0, 24, 2); } } break;
      case 'raid': this.say(this.bosses.startRaid() ? 'Raid started' : 'Cannot start a raid here'); break;
      case 'summon': { const t = a[0]; if (MOB_TYPES[t]) { const [lx, , lz] = P.look(); this.mobs.spawn(t, P.pos.x + lx * 3, P.pos.y + 1, P.pos.z + lz * 3); } else this.say('Mobs: ' + Object.keys(MOB_TYPES).join(', ')); break; }
      case 'xp': P.addXp(+(a[0] || 100)); break;
      case 'heal': P.hp = P.maxHp; P.food = 20; break;
      case 'locate': { const type = a[0]; const w = this.world; let best = null, bd = 1e9; for (const s of findStructures(w.dim, this.seed, w.gen.col, P.pos.x - 1800, P.pos.z - 1800, P.pos.x + 1800, P.pos.z + 1800)) if (s.type === type) { const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < bd) { bd = d; best = s; } } this.say(best ? `${type} at x=${best.x} z=${best.z} (${Math.round(bd)} blocks)` : `No ${type} found nearby (types: village temple dungeon mineshaft mansion monument ancient stronghold fortress bastion endcity)`); break; }
      default: this.say('Unknown command. /help');
    }
  }
  // ---------- multiplayer ----------
  async joinServer(idx) { this.ui.loading('Connecting...', 0.1); try { await this.mp.join(idx); } catch (e) { this.mp.msg = 'Connection failed: ' + (e.message || e); this.ui.multiplayer(); } }
  async hostWorldPrompt() {
    const id = this.ui.sel; if (!id || String(id).startsWith('s')) { this.mp.msg = 'Select a saved world in Singleplayer first (click it), then come back here.'; this.ui.multiplayer(); return; }
    try { const data = await Saves.load(id); await this.mp.host(data); } catch (e) { this.mp.msg = 'Host failed: ' + (e.message || e); this.ui.multiplayer(); }
  }
  debugText() {
    const P = this.player, w = this.world, st = this.chunkRenderer.statsNow();
    const bio = BIOMES[w.biomeAt(Math.floor(P.pos.x), Math.floor(P.pos.z))]?.n || '';
    return `FPS ${this.fps} | XYZ ${P.pos.x.toFixed(1)} ${P.pos.y.toFixed(1)} ${P.pos.z.toFixed(1)} | ${bio} | ${w.dim} | chunks ${w.chunks.size} meshed ${st.chunks} tris ${(st.tris / 1000) | 0}k | mobs ${this.mobs.list.length} | day ${Math.floor(this.time / DAY_LEN)} t=${this.dayFrac.toFixed(2)} | stage ${this.quests.stage()}`;
  }
}

window.game = new Game();
