// DOM user interface: menus, HUD, inventory/crafting/stations, trading, settings, achievements
import { ITEMS } from './blocks.js';
import { iconURL, allItemKeys } from './textures.js';
import { t, setLang, LANGS, getLang } from './i18n.js';
import { QUESTS, STAGES } from './quests.js';
import { BIOMES } from './dimensions.js';
import { craftOutput, consumeCraft, anvilOutput, smithOutput, enchantOptions, brewOutput, canSmelt, FUEL } from './crafting.js';
import { canMerge, maxStack, clone } from './inventory.js';
import { Saves, saveSettings } from './save.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const A = (arr, i, o = {}) => ({ get: () => arr[i], set: (v) => { arr[i] = v; }, ...o });
const nameOf = (s) => {
  const d = ITEMS[s.k];
  let n = d.name;
  if (s.e) n += ' (' + Object.entries(s.e).map(([k, v]) => `${k} ${v}`).join(', ') + ')';
  if (s.d !== undefined) n += ` — durability ${s.d}/${d.dur}`;
  return n;
};

export class UI {
  constructor(game) {
    this.g = game; this.root = document.getElementById('ui'); this.cursor = null; this.cont = null; this.cur = null;
    this.bars = {}; this.sel = null; this.chatLines = []; this.lastHud = 0; this.itemNameT = 0;
    this.root.innerHTML = `<div id="hud" class="hidden">
      <div id="cross"></div><div id="bossbars"></div><div id="vig"></div><div id="water"></div>
      <div id="questbox"></div><div id="dbg"></div><div id="chatlog"></div><div id="toasts"></div><div id="dim"></div>
      <div id="bottom"><div id="itemname"></div><div id="rows"><div id="hearts"></div><div id="hunger"></div></div><div id="rows2"><div id="armor"></div><div id="air"></div></div>
      <div id="xpbar"><div id="xpfill"></div><span id="xplvl"></span></div><div id="hotbar"></div></div></div>
      <div id="screen" class="hidden"></div><div id="cursorItem"></div>`;
    this.$ = (id) => document.getElementById(id);
    this.hud = this.$('hud'); this.screenEl = this.$('screen'); this.curEl = this.$('cursorItem');
    window.addEventListener('mousemove', (e) => { this.curEl.style.transform = `translate(${e.clientX + 6}px,${e.clientY + 6}px)`; });
    this.screenEl.addEventListener('click', (e) => this.onClick(e));
    this.screenEl.addEventListener('contextmenu', (e) => { e.preventDefault(); this.onClick(e, 2); });
    this.screenEl.addEventListener('input', (e) => { if (e.target.dataset.live) this.onLive(e.target); else if (e.target.id === 'pal_q') this.fillPalette(); });
    this.screenEl.addEventListener('change', (e) => { if (e.target.dataset.live) this.onLive(e.target); });
  }
  // ---------- screens ----------
  show(html, cls = '') { this.screenEl.className = cls; this.screenEl.innerHTML = html; }
  hide() { this.screenEl.className = 'hidden'; this.screenEl.innerHTML = ''; this.cur = null; }
  setHud(v) { this.hud.classList.toggle('hidden', !v); }
  isOpen() { return this.cur !== null; }
  btn(act, label, extra = '') { return `<button class="mcbtn" data-act="${act}" ${extra}>${label}</button>`; }
  title() {
    this.cur = 'title'; this.setHud(false); this.cont = null;
    this.show(`<div class="title-wrap"><h1 class="logo">ULTIMATE<br><span>MINECRAFT</span></h1><div class="splash">${['Survive the night!', 'Defeat the Ender Dragon!', 'Now with 3 dimensions!', 'Also try mining!', 'Creepers beware!'][Math.floor(Date.now() / 5000) % 5]}</div>
      <div class="menu">${this.btn('single', t('singleplayer'))}${this.btn('multi', t('multiplayer'))}${this.btn('settings', t('settings'))}${this.btn('ach', t('achievements'))}${this.btn('lang', t('language'))}${this.btn('quit', t('quit'))}</div>
      <div class="foot">Ultimate Minecraft · Three.js voxel engine · saves: ${Saves.backend === 'server' ? 'saves/ folder' : 'browser storage'}</div></div>`, 'menu-bg');
  }
  async worlds() {
    this.cur = 'worlds'; const list = await Saves.list();
    this.show(`<div class="panel"><h2>${t('worlds')}</h2><div class="wlist">${list.map((w) => `<div class="witem ${this.sel === w.id ? 'sel' : ''}" data-act="pick" data-id="${esc(w.id)}"><b>${esc(w.name)}</b><span>${esc(w.mode)} · ${esc(w.difficulty)} · seed ${esc(w.seed)} · ${new Date(w.lastPlayed || 0).toLocaleString()}</span></div>`).join('') || '<p class="muted">No worlds yet — create one!</p>'}</div>
      <div class="row">${this.btn('playsel', t('play'))}${this.btn('create', t('create'))}</div><div class="row">${this.btn('exportsel', 'Export')}${this.btn('delsel', t('delete'))}${this.btn('title', t('back'))}</div></div>`, 'menu-bg');
  }
  create() {
    this.cur = 'create';
    this.show(`<div class="panel wide"><h2>${t('create')}</h2><div class="form">
      <label>${t('name')}<input id="f_name" value="New World" maxlength="24"></label>
      <label>${t('mode')}<select id="f_mode"><option value="survival">${t('survival')}</option><option value="creative">${t('creative')}</option><option value="hardcore">${t('hardcore')}</option></select></label>
      <label>${t('difficulty')}<select id="f_diff"><option value="peaceful">${t('peaceful')}</option><option value="easy">${t('easy')}</option><option value="normal" selected>${t('normal')}</option><option value="hard">${t('hard')}</option></select></label>
      <label>${t('seed')}<span class="inl"><input id="f_seed" placeholder="(random)"><button class="mcbtn sm" data-act="rndseed">${t('random')}</button></span></label>
      <label>${t('biome')}<select id="f_biome"><option value="auto">Auto (all biomes)</option>${BIOMES.filter((b) => !b.nether && !b.end).map((b) => `<option value="${b.k}">${b.n}</option>`).join('')}</select></label>
      <label>World Generation<select id="f_type"><option value="normal">Default</option><option value="amplified">Amplified (tall mountains)</option><option value="flat">Superflat</option></select></label>
      <label>Max players (online)<select id="f_max"><option>1</option><option>4</option><option selected>8</option><option>16</option></select></label>
      <label class="chk"><input type="checkbox" id="f_lan" checked> Allow friends to join (host from Multiplayer menu)</label>
      <label class="chk"><input type="checkbox" id="f_cheats"> ${t('cheats')} (/commands in chat)</label>
      <fieldset><legend>${t('rules')}</legend>
      ${[['keepInventory', 'Keep inventory on death', 0], ['mobGriefing', 'Mob griefing (creeper damage)', 1], ['doDaylightCycle', 'Daylight cycle', 1], ['doMobSpawning', 'Mob spawning', 1], ['doWeatherCycle', 'Weather cycle', 1], ['tntExplodes', 'TNT explodes blocks', 1]].map(([k, l, v]) => `<label class="chk"><input type="checkbox" data-rule="${k}" ${v ? 'checked' : ''}> ${l}</label>`).join('')}</fieldset>
      </div><div class="row">${this.btn('docreate', t('create'))}${this.btn('worlds', t('back'))}</div></div>`, 'menu-bg');
  }
  settingsScreen(from) {
    this.cur = 'settings'; this.from = from; const s = this.g.settings;
    const sl = (id, label, min, max, step, v) => `<label>${label}: <b id="v_${id}">${v}</b><input type="range" data-live="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
    this.show(`<div class="panel"><h2>${t('settings')}</h2><div class="form">${sl('renderDistance', 'Render Distance (chunks)', 2, 12, 1, s.renderDistance)}${sl('fov', 'FOV', 50, 110, 1, s.fov)}${sl('sensitivity', 'Mouse Sensitivity', 0.2, 3, 0.1, s.sensitivity)}${sl('music', 'Music', 0, 1, 0.05, s.music)}${sl('sfx', 'Sound Effects', 0, 1, 0.05, s.sfx)}
      <label class="chk"><input type="checkbox" data-live="invertY" ${s.invertY ? 'checked' : ''}> Invert Y</label><label class="chk"><input type="checkbox" data-live="showFps" ${s.showFps ? 'checked' : ''}> Show FPS / debug</label><label class="chk"><input type="checkbox" data-live="particles" ${s.particles ? 'checked' : ''}> Particles</label><label class="chk"><input type="checkbox" data-live="fancy" ${s.fancy ? 'checked' : ''}> Fancy graphics (sky, clouds)</label></div>
      <div class="row">${this.btn('lang', t('language'))}${this.btn('back_from', t('done'))}</div></div>`, 'menu-bg ' + (from === 'pause' ? 'dark' : ''));
  }
  onLive(el) {
    const k = el.dataset.live, s = this.g.settings;
    const v = el.type === 'checkbox' ? el.checked : parseFloat(el.value);
    s[k] = v; const lab = this.$('v_' + k); if (lab) lab.textContent = v; saveSettings(s); this.g.applySettings();
  }
  achievements(from) {
    this.cur = 'ach'; this.from = from; const q = this.g.quests, st = this.g.stats;
    const rows = [1, 2, 3, 4, 5].map((n) => {
      const [a, b] = q.stageProgress(n);
      return `<h3>Stage ${n} – ${STAGES[n - 1].name} <small>${a}/${b}</small></h3><p class="muted">${STAGES[n - 1].desc}</p>${QUESTS.filter((x) => x.stage === n).map((x) => `<div class="q ${q.done.has(x.id) ? 'done' : ''}"><i>${q.done.has(x.id) ? '✔' : '○'}</i><b>${esc(x.title)}</b><span>${esc(x.desc)}</span></div>`).join('')}`;
    }).join('');
    const ach = QUESTS.filter((x) => x.ach).map((x) => `<div class="q ${q.done.has(x.id) ? 'done' : ''}"><i>${q.done.has(x.id) ? '★' : '○'}</i><b>${esc(x.title)}</b><span>${esc(x.desc)}</span></div>`).join('');
    const stats = [['Blocks mined', st.mined], ['Blocks placed', st.placed], ['Mobs killed', st.kills], ['Distance walked', Math.floor(st.distance || 0)], ['Items crafted', st.crafted], ['Deaths', st.deaths], ['Biomes discovered', st.biomes_seen]].map(([k, v]) => `<span>${k}: <b>${v || 0}</b></span>`).join('');
    this.show(`<div class="panel wide scroll"><h2>${t('achievements')} <small>${q.total()[0]}/${q.total()[1]}</small></h2><div class="stats">${stats}</div>${rows}<h3>Extra Achievements</h3>${ach}<div class="row">${this.btn('back_from', t('back'))}</div></div>`, 'menu-bg ' + (from === 'pause' ? 'dark' : ''));
  }
  language(from) {
    this.cur = 'lang'; this.from = from;
    this.show(`<div class="panel"><h2>${t('language')}</h2><div class="menu">${Object.entries(LANGS).map(([k, n]) => `<button class="mcbtn ${getLang() === k ? 'on' : ''}" data-act="setlang" data-id="${k}">${n}</button>`).join('')}</div><div class="row">${this.btn('back_from', t('back'))}</div></div>`, 'menu-bg ' + (from === 'pause' ? 'dark' : ''));
  }
  multiplayer() {
    this.cur = 'multi'; const servers = this.g.mp.servers(), friends = this.g.mp.friends(), st = this.g.mp.status;
    this.show(`<div class="panel wide"><h2>${t('multiplayer')}</h2>
      <p class="muted">Real online play needs the included Node server (<code>server/server.mjs</code>) — START.BAT runs it. Friends join with your PC's LAN address, e.g. <code>192.168.x.x:8080</code>.</p>
      <div class="form"><label>Player name<input id="mp_name" value="${esc(this.g.mp.name)}" maxlength="16"></label></div>
      <h3>Server Browser</h3><div class="wlist">${servers.map((s, i) => `<div class="witem ${this.sel === 's' + i ? 'sel' : ''}" data-act="pickserver" data-id="${i}"><b>${esc(s.name)}</b><span>${esc(s.host)} · ${esc(s.info || 'unknown (click Ping)')}</span></div>`).join('')}</div>
      <div class="row inl"><input id="mp_host" placeholder="host:port (e.g. 192.168.1.5:8080)"><button class="mcbtn sm" data-act="addserver">Add</button></div>
      <div class="row">${this.btn('ping', 'Ping All')}${this.btn('joinsrv', t('join'))}${this.btn('hostworld', 'Host Saved World')}</div>
      <h3>Friends</h3><div class="friends">${friends.map((f) => `<span class="fr ${st.players?.includes(f) ? 'on' : ''}">${esc(f)} ${st.players?.includes(f) ? '● online' : '○'} <a data-act="delfriend" data-id="${esc(f)}">✕</a></span>`).join('') || '<span class="muted">No friends added</span>'}</div>
      <div class="row inl"><input id="mp_friend" placeholder="Friend's name"><button class="mcbtn sm" data-act="addfriend">Add Friend</button></div>
      <p id="mp_msg" class="muted">${esc(this.g.mp.msg || '')}</p><div class="row">${this.btn('title', t('back'))}</div></div>`, 'menu-bg');
  }
  loading(text, frac = 0) {
    this.cur = 'loading'; this.setHud(false);
    this.show(`<div class="loading"><h2>${esc(text || t('loading'))}</h2><div class="lbar"><div style="width:${Math.floor(frac * 100)}%"></div></div></div>`, 'menu-bg dark');
  }
  pause() {
    this.cur = 'pause'; const q = this.g.quests, [n, m] = q.stageProgress(q.stage());
    this.show(`<div class="panel"><h2>Game Menu</h2><p class="muted">Stage ${q.stage()} – ${STAGES[q.stage() - 1].name} (${n}/${m})</p><div class="menu">${this.btn('resume', t('resume'))}${this.btn('ach', t('achievements'))}${this.btn('settings', t('settings'))}${this.btn('save', t('save'))}${this.btn('savequit', t('savequit'))}</div>${this.g.mp.connected ? '<p class="muted">Online: ' + esc(this.g.mp.status.players?.join(', ') || '') + '</p>' : ''}</div>`, 'dark');
  }
  death(cause) {
    this.cur = 'death'; this.setHud(true);
    this.show(`<div class="panel death"><h1>${t('dead')}</h1><p>${esc(cause || '')}</p><p>Score: ${this.g.player.level} (level) · Stage ${this.g.quests.stage()}</p>${this.g.hardcore ? '<p>Hardcore world — it will be deleted.</p>' : ''}<div class="menu">${this.g.hardcore ? '' : this.btn('respawn', t('respawn'))}${this.btn('savequit', 'Title Screen')}</div></div>`, 'deathbg');
  }
  // ---------- HUD ----------
  setBossBar(id, d) {
    const box = this.$('bossbars'); let el = this.bars[id];
    if (!d) { if (el) { el.remove(); delete this.bars[id]; } return; }
    if (!el) { el = document.createElement('div'); el.className = 'bossbar'; el.innerHTML = '<span></span><div><i></i></div>'; box.appendChild(el); this.bars[id] = el; }
    el.firstChild.textContent = d.name; const f = el.querySelector('i'); f.style.width = Math.floor(d.frac * 100) + '%'; f.style.background = d.color;
  }
  toast(title, desc, icon = '★') {
    const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `<i>${icon}</i><div><b>${esc(title)}</b><span>${esc(desc || '')}</span></div>`;
    this.$('toasts').appendChild(el); setTimeout(() => el.classList.add('out'), 4200); setTimeout(() => el.remove(), 5000);
  }
  chat(msg) {
    const log = this.$('chatlog'), el = document.createElement('div'); el.textContent = msg;
    log.appendChild(el); while (log.children.length > 9) log.firstChild.remove(); setTimeout(() => el.classList.add('fade'), 9000); setTimeout(() => el.remove(), 11000);
  }
  chatInput(open, onSend) {
    if (!open) { this.cur = null; this.hide(); return; }
    this.cur = 'chat'; this.show('<div class="chatbox"><input id="chat_in" maxlength="120" placeholder="Type a message or /command (cheats)"></div>', 'chatscr');
    const inp = this.$('chat_in'); inp.focus();
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const v = inp.value.trim(); onSend(v); } else if (e.key === 'Escape') onSend(null); e.stopPropagation(); });
  }
  itemName(s) { const el = this.$('itemname'); el.textContent = s ? ITEMS[s.k].name : ''; el.style.opacity = 1; this.itemNameT = 2; }
  updateHud(dt) {
    this.itemNameT -= dt; if (this.itemNameT < 0) this.$('itemname').style.opacity = 0;
    this.lastHud -= dt; if (this.lastHud > 0) return; this.lastHud = 0.08;
    const g = this.g, P = g.player, creative = P.mode === 'creative';
    const row = (n, v, cls) => { let h = ''; for (let i = 0; i < 10; i++) { const x = v - i * 2; h += `<span class="${cls} ${x >= 2 ? 'full' : x >= 1 ? 'half' : 'empty'}"></span>`; } return h; };
    this.$('hearts').innerHTML = creative ? '' : row(10, Math.ceil(P.hp), 'heart');
    this.$('hunger').innerHTML = creative ? '' : row(10, P.food, 'food');
    const ar = P.armor(); this.$('armor').innerHTML = ar > 0 && !creative ? row(10, ar, 'arm') : '';
    this.$('air').innerHTML = P.headWater && !creative ? Array.from({ length: 10 }, (_, i) => `<span class="bub ${P.air / 15 * 10 > i ? 'full' : 'empty'}"></span>`).join('') : '';
    this.$('xpfill').style.width = Math.floor(P.xpProgress() * 100) + '%'; this.$('xplvl').textContent = P.level > 0 ? P.level : '';
    const hb = this.$('hotbar'); let h = '';
    for (let i = 0; i < 9; i++) { const s = P.inv.slots[i]; h += `<div class="slot ${i === P.inv.sel ? 'sel' : ''}">${s ? `<img src="${iconURL(s.k)}">${s.n > 1 ? `<b>${s.n}</b>` : ''}${s.d !== undefined && s.d < ITEMS[s.k].dur ? `<u><i style="width:${(s.d / ITEMS[s.k].dur) * 100}%"></i></u>` : ''}` : ''}</div>`; }
    if (hb.dataset.h !== h) { hb.innerHTML = h; hb.dataset.h = h; }
    this.$('vig').style.opacity = Math.min(0.85, Math.max(P.hurtT * 1.6, P.hp <= 6 && !creative ? 0.25 : 0, P.burn > 0 ? 0.2 : 0)); this.$('water').style.opacity = g.camUnderwater ? 0.4 : 0;
    this.$('water').style.background = g.camLava ? 'rgba(255,100,0,0.7)' : 'rgba(30,80,200,0.5)'; if (g.camLava) this.$('water').style.opacity = 0.8;
    const q = g.quests.active(4), st = g.quests.stage();
    this.$('questbox').innerHTML = `<b>Stage ${st}: ${STAGES[st - 1].name}</b>${q.map((x) => `<div>• ${esc(x.title)}<small>${esc(x.desc)}</small></div>`).join('') || '<div>★ All stage quests complete!</div>'}`;
    const dbg = this.$('dbg'); dbg.style.display = g.settings.showFps ? 'block' : 'none';
    if (g.settings.showFps) dbg.textContent = g.debugText();
    this.$('dim').textContent = g.world.dim === 'overworld' ? '' : g.world.dim === 'nether' ? 'THE NETHER' : 'THE END';
  }
  // ---------- containers ----------
  slotHtml(s, id) {
    const st = s.get(); const i = st ? ITEMS[st.k] : null;
    return `<div class="slot ${s.out ? 'outslot' : ''} ${s.disabled ? 'dis' : ''}" data-act="slot" data-sid="${id}" ${st ? `title="${esc(nameOf(st))}"` : ''}>${st ? `<img src="${iconURL(st.k)}">${st.n > 1 ? `<b>${st.n}</b>` : ''}${st.d !== undefined && st.d < i.dur ? `<u><i style="width:${(st.d / i.dur) * 100}%;background:${st.d / i.dur > 0.5 ? '#4f4' : st.d / i.dur > 0.2 ? '#fd4' : '#f44'}"></i></u>` : ''}${st.e ? '<em></em>' : ''}` : ''}</div>`;
  }
  renderCont() {
    const c = this.cont; if (!c) return; this.slotsById = [];
    const sec = (sc) => `<div class="sec ${sc.cls || ''}">${sc.label ? `<div class="lbl">${sc.label}</div>` : ''}<div class="grid" style="grid-template-columns:repeat(${sc.cols || 9},38px)">${sc.slots.map((s) => { this.slotsById.push(s); return this.slotHtml(s, this.slotsById.length - 1); }).join('')}</div></div>`;
    const html = `<div class="cont ${c.kind}">${c.head ? `<div class="chead">${c.head}</div>` : ''}<h3>${esc(c.title)}</h3><div class="top">${c.sections.map(sec).join('')}</div>${c.extra ? `<div class="extra">${c.extra()}</div>` : ''}<div class="invs">${sec(c.invMain)}${sec(c.invHot)}</div></div>`;
    this.show(html, 'contscr'); this.updateCursor();
  }
  updateCursor() { const s = this.cursor; this.curEl.innerHTML = s ? `<img src="${iconURL(s.k)}">${s.n > 1 ? `<b>${s.n}</b>` : ''}` : ''; }
  openContainer(kind, d = {}) {
    const g = this.g, P = g.player, inv = P.inv; this.cursor = null; this.cur = 'container';
    const cont = { kind, d, sections: [], title: '', tick: null };
    const invMain = { slots: Array.from({ length: 27 }, (_, i) => A(inv.slots, i + 9)), cols: 9, label: 'Inventory' }, invHot = { slots: Array.from({ length: 9 }, (_, i) => A(inv.slots, i)), cols: 9, cls: 'hot' };
    cont.invMain = invMain; cont.invHot = invHot;
    const craftSec = (n) => {
      const cg = d.grid || (d.grid = new Array(n * n).fill(null)); const co = [null];
      cont.cg = cg; cont.co = co; cont.recalc = () => { co[0] = craftOutput(cg, n); }; cont.recalc();
      const out = A(co, 0, { out: true, take: () => { const o = co[0]; if (!o) return null; consumeCraft(cg); g.stat('crafted', o.n); g.stat('crafted_' + o.k, o.n); cont.recalc(); g.sound('pop', 0.5); return clone(o); } });
      return [{ label: 'Crafting', cols: n, slots: cg.map((_, i) => A(cg, i)), cls: 'craft' }, { label: '', cols: 1, slots: [out], cls: 'outsec' }];
    };
    switch (kind) {
      case 'inventory': {
        cont.title = t('inventory');
        const armor = { label: 'Armor', cols: 1, cls: 'armorsec', slots: inv.armor.map((_, i) => A(inv.armor, i, { filter: (s) => ITEMS[s.k].armor && ITEMS[s.k].armor.slot === i })) };
        cont.sections = [armor, ...craftSec(2)];
        if (P.mode === 'creative') cont.head = `<div class="pal"><input id="pal_q" placeholder="Search items..." data-pal="1"><div id="pal_grid" class="palgrid"></div></div>`;
        break;
      }
      case 'crafting': cont.title = t('crafting'); cont.sections = craftSec(3); break;
      case 'furnace': case 'blast': case 'smoker': {
        const e = d.ent; cont.title = { furnace: 'Furnace', blast: 'Blast Furnace', smoker: 'Smoker' }[kind];
        cont.sections = [{ label: 'Input', cols: 1, slots: [A({ get 0() { return e.in; }, set 0(v) { e.in = v; } }, 0, { filter: (s) => canSmelt(e.kind, s.k) })] }, { label: 'Fuel', cols: 1, slots: [A({ get 0() { return e.fuel; }, set 0(v) { e.fuel = v; } }, 0, { filter: (s) => !!FUEL[s.k] })] }, { label: 'Output', cols: 1, cls: 'outsec', slots: [A({ get 0() { return e.out; }, set 0(v) { e.out = v; } }, 0, { out: true, outPlain: true })] }];
        cont.extra = () => `<div class="prog"><div style="width:${Math.min(100, (e.prog / 10) * 100)}%"></div></div><div class="flame ${e.burn > 0 ? 'on' : ''}">🔥 ${e.burn > 0 ? Math.ceil(e.burn) + 's' : ''}</div>`;
        cont.tick = () => { const ex = this.screenEl.querySelector('.extra'); if (ex) ex.innerHTML = cont.extra(); const o = this.screenEl.querySelectorAll('.top .slot'); void o; if (e.__dirty) { e.__dirty = false; this.renderCont(); } };
        cont.live = true; break;
      }
      case 'chest': case 'shulker': case 'dispenser': case 'hopper': {
        const e = d.ent; cont.title = { chest: 'Chest', shulker: 'Shulker Box', dispenser: ITEMS.dispenser.name, hopper: 'Hopper' }[kind];
        const cols = kind === 'dispenser' ? 3 : kind === 'hopper' ? 5 : 9; cont.sections = [{ cols, slots: e.items.map((_, i) => A(e.items, i)) }]; break;
      }
      case 'anvil': {
        const st = d.st || (d.st = [null, null]); const o = [null]; cont.title = 'Anvil';
        cont.recalc = () => { const r = anvilOutput(st[0], st[1]); o[0] = r ? r.out : null; cont.cost = r ? r.cost : 0; };
        cont.recalc();
        cont.sections = [{ label: 'Item', cols: 2, slots: [A(st, 0), A(st, 1)] }, { label: '', cols: 1, cls: 'outsec', slots: [A(o, 0, { out: true, take: () => { if (!o[0]) return null; if (!P.spendLevels(cont.cost)) { g.say('Not enough XP levels (need ' + cont.cost + ')'); return null; } const r = clone(o[0]); if (st[1] && st[1].k === st[0].k) st[1] = null; else if (st[1]) { st[1].n--; if (st[1].n <= 0) st[1] = null; } st[0] = null; cont.recalc(); g.sound('hit', 0.6); return r; } })] }];
        cont.extra = () => `<p class="muted">Repair: combine two identical tools, or add the repair material. Cost: ${cont.cost || 0} level(s)</p>`; break;
      }
      case 'smithing': {
        const st = d.st || (d.st = [null, null]); const o = [null]; cont.title = 'Smithing Table'; cont.recalc = () => { o[0] = smithOutput(st[0], st[1]); }; cont.recalc();
        cont.sections = [{ label: 'Diamond gear + Netherite Ingot', cols: 2, slots: [A(st, 0), A(st, 1)] }, { cols: 1, cls: 'outsec', slots: [A(o, 0, { out: true, take: () => { if (!o[0]) return null; const r = clone(o[0]); st[0] = null; st[1].n--; if (st[1].n <= 0) st[1] = null; cont.recalc(); g.sound('hit', 0.6); return r; } })] }]; break;
      }
      case 'enchant': {
        const st = d.st || (d.st = [null, null]); cont.title = 'Enchanting Table';
        cont.sections = [{ label: 'Item', cols: 2, slots: [A(st, 0), A(st, 1, { filter: (s) => s.k === 'lapis' })] }];
        cont.extra = () => { const op = enchantOptions(st[0]); const lap = st[1] ? st[1].n : 0; return `<div class="enc">${op.map((o, i) => `<button class="mcbtn sm" data-act="enchant" data-id="${i}" ${(P.level >= o.cost || P.mode === 'creative') && (lap >= o.lapis || P.mode === 'creative') ? '' : 'disabled'}>${o.name} — ${o.cost} lvl + ${o.lapis} lapis</button>`).join('') || '<p class="muted">Place a tool, weapon or armor + lapis lazuli.</p>'}</div><p class="muted">XP levels: ${P.level}</p>`; };
        cont.enchantOpts = () => enchantOptions(st[0]); cont.st = st; break;
      }
      case 'brewing': {
        const e = d.ent; cont.title = 'Brewing Stand';
        cont.sections = [{ label: 'Potions', cols: 3, slots: e.bottles.map((_, i) => A(e.bottles, i, { filter: (s) => !!ITEMS[s.k].potion })) }, { label: 'Ingredient', cols: 1, slots: [A(e.ing, 0)] }];
        cont.extra = () => `<div class="prog"><div style="width:${Math.min(100, (e.prog / 6) * 100)}%"></div></div><p class="muted">Water Bottle + Nether Wart → Awkward. Awkward + Sugar/Blaze Powder/Gold Ingot/Blaze Rod → Swiftness/Strength/Healing/Fire Resistance.</p>`;
        cont.tick = (dt) => {
          const ing = e.ing[0]; const ok = ing && e.bottles.some((b) => b && brewOutput(b, ing));
          if (ok) {
            e.prog += dt;
            if (e.prog >= 6) {
              e.prog = 0; for (let i = 0; i < 3; i++) { const o = brewOutput(e.bottles[i], ing); if (o) e.bottles[i] = o; }
              ing.n--; if (ing.n <= 0) e.ing[0] = null; g.stat('brewed'); g.sound('pop'); this.renderCont();
            } else { const ex = this.screenEl.querySelector('.extra'); if (ex) ex.innerHTML = cont.extra(); }
          } else if (e.prog) { e.prog = 0; }
        }; break;
      }
      default: break;
    }
    this.cont = cont; this.renderCont(); this.fillPalette();
  }
  fillPalette() {
    const grid = this.$('pal_grid'); if (!grid) return; const q = (this.$('pal_q')?.value || '').toLowerCase();
    const keys = allItemKeys().filter((k) => !q || ITEMS[k].name.toLowerCase().includes(q));
    grid.innerHTML = keys.map((k) => `<div class="slot" data-act="pal" data-id="${k}" title="${esc(ITEMS[k].name)}"><img src="${iconURL(k)}"></div>`).join('');
  }
  closeContainer() {
    const c = this.cont; if (!c) return; const g = this.g, P = g.player;
    if (this.cursor) { const left = P.inv.addStack(this.cursor); if (left > 0) g.dropFromPlayer(this.cursor); this.cursor = null; this.updateCursor(); }
    const ret = (arr) => { for (let i = 0; i < arr.length; i++) if (arr[i]) { const left = P.inv.addStack(arr[i]); if (left > 0) g.dropFromPlayer(arr[i]); arr[i] = null; } };
    if (c.cg) ret(c.cg); if (c.d.st) ret(c.d.st);
    this.cont = null; this.hide(); this.curEl.innerHTML = '';
  }
  tickCont(dt) { if (this.cont && this.cont.tick) this.cont.tick(dt); }
  slotClick(s, button, shift) {
    const g = this.g, P = g.player; let cur = this.cursor; const st = s.get();
    if (s.out) {
      if (!st) return; const taker = s.take ? s.take : () => { const r = st; s.set(null); return r; };
      if (shift) { const tmp = s.take ? taker() : null; const r = s.take ? tmp : (s.set(null), st); if (r) { const left = P.inv.addStack(r); if (left > 0) g.dropFromPlayer(r); } return; }
      if (!cur) { const r = taker(); if (r) this.cursor = r; }
      else if (canMerge(cur, st) && cur.n + st.n <= maxStack(cur.k)) { const r = taker(); if (r) cur.n += r.n; }
      return;
    }
    if (shift && st) { const dest = this.destFor(s, st); if (dest) { this.moveStack(s, dest); return; } }
    if (button === 2) {
      if (!cur && st) { const half = Math.ceil(st.n / 2); const take = { ...clone(st), n: half }; if (st.d !== undefined) take.d = st.d; st.n -= half; if (st.n <= 0) s.set(null); this.cursor = take; }
      else if (cur && (!s.filter || s.filter(cur))) { if (!st) { const one = clone(cur); one.n = 1; s.set(one); cur.n--; } else if (canMerge(cur, st) && st.n < maxStack(st.k)) { st.n++; cur.n--; } if (cur.n <= 0) this.cursor = null; }
      return;
    }
    if (!cur) { if (st) { this.cursor = st; s.set(null); } }
    else if (!s.filter || s.filter(cur)) {
      if (!st) { s.set(cur); this.cursor = null; }
      else if (canMerge(cur, st)) { const t2 = Math.min(maxStack(st.k) - st.n, cur.n); st.n += t2; cur.n -= t2; if (cur.n <= 0) this.cursor = null; }
      else { s.set(cur); this.cursor = st; }
    }
  }
  destFor(s, st) {
    const slots = this.slotsById, c = this.cont; const inInv = c.invMain.slots.includes(s) || c.invHot.slots.includes(s);
    const pool = inInv ? c.sections.flatMap((x) => x.slots).filter((x) => !x.out) : [...c.invHot.slots, ...c.invMain.slots].reverse().reverse();
    void slots; const order = inInv ? pool : (c.invMain.slots.concat(c.invHot.slots));
    for (const d of order) { if (d === s) continue; const ds = d.get(); if (ds && canMerge(ds, st) && ds.n < maxStack(ds.k) && (!d.filter || d.filter(st))) return d; }
    for (const d of order) { if (d === s) continue; if (!d.get() && (!d.filter || d.filter(st))) return d; }
    if (inInv && (c.invHot.slots.includes(s) || c.invMain.slots.includes(s))) { const other = c.invHot.slots.includes(s) ? c.invMain.slots : c.invHot.slots; for (const d of other) { const ds = d.get(); if (ds && canMerge(ds, st) && ds.n < maxStack(ds.k)) return d; } for (const d of other) if (!d.get()) return d; }
    return null;
  }
  moveStack(from, to) { const st = from.get(), ds = to.get(); if (!ds) { to.set(st); from.set(null); } else { const t2 = Math.min(maxStack(st.k) - ds.n, st.n); ds.n += t2; st.n -= t2; if (st.n <= 0) from.set(null); } }
  // ---------- click dispatch ----------
  onClick(e, button = 0) {
    const el = e.target.closest('[data-act]'); const g = this.g;
    if (!el) { if (this.cur === 'container' && this.cursor && e.target.classList.contains('contscr')) { g.dropFromPlayer(this.cursor); this.cursor = null; this.updateCursor(); } return; }
    const act = el.dataset.act, id = el.dataset.id; if (button === 2 && act !== 'slot') return;
    g.sound('click', 0.6);
    switch (act) {
      case 'slot': { const s = this.slotsById[+el.dataset.sid]; this.slotClick(s, button, e.shiftKey); if (this.cont.recalc) this.cont.recalc(); this.renderCont(); this.fillPalette(); g.onInventoryChanged(); break; }
      case 'pal': { const k = id; this.cursor = { k, n: button === 2 ? 1 : maxStack(k) }; if (ITEMS[k].dur) this.cursor.d = ITEMS[k].dur; this.updateCursor(); break; }
      case 'single': case 'worlds': this.worlds(); break;
      case 'title': this.title(); break;
      case 'pick': this.sel = id; this.worlds(); break;
      case 'create': this.create(); break;
      case 'rndseed': this.$('f_seed').value = Math.floor(Math.random() * 1e9); break;
      case 'docreate': g.createWorld({ name: this.$('f_name').value.trim() || 'New World', mode: this.$('f_mode').value, difficulty: this.$('f_diff').value, seed: this.$('f_seed').value.trim() || String(Math.floor(Math.random() * 1e9)), biome: this.$('f_biome').value, worldType: this.$('f_type').value, maxPlayers: +this.$('f_max').value, lan: this.$('f_lan').checked, cheats: this.$('f_cheats').checked, rules: Object.fromEntries([...this.screenEl.querySelectorAll('[data-rule]')].map((x) => [x.dataset.rule, x.checked])) }); break;
      case 'playsel': if (this.sel) g.loadWorld(this.sel); break;
      case 'delsel': if (this.sel && confirm('Delete this world permanently?')) Saves.remove(this.sel).then(() => { this.sel = null; this.worlds(); }); break;
      case 'exportsel': if (this.sel) g.exportWorld(this.sel); break;
      case 'multi': this.multiplayer(); break;
      case 'settings': this.settingsScreen(this.cur === 'pause' ? 'pause' : 'title'); break;
      case 'ach': this.achievements(this.cur === 'pause' ? 'pause' : 'title'); break;
      case 'lang': this.language(this.from || (this.cur === 'pause' ? 'pause' : 'title')); break;
      case 'setlang': setLang(id); g.settings.language = id; saveSettings(g.settings); this.language(this.from); break;
      case 'back_from': if (this.from === 'pause') this.pause(); else this.title(); break;
      case 'quit': g.quitApp(); break;
      case 'resume': g.resume(); break;
      case 'save': g.saveGame(true); break;
      case 'savequit': g.saveAndQuit(); break;
      case 'respawn': g.respawn(); break;
      case 'addserver': g.mp.addServer(this.$('mp_host').value.trim()); this.multiplayer(); break;
      case 'pickserver': this.sel = 's' + id; this.selServer = +id; this.multiplayer(); break;
      case 'ping': g.mp.pingAll().then(() => this.multiplayer()); break;
      case 'joinsrv': g.mp.name = this.$('mp_name').value.trim() || 'Player'; g.joinServer(this.selServer ?? 0); break;
      case 'hostworld': g.hostWorldPrompt(); break;
      case 'addfriend': g.mp.addFriend(this.$('mp_friend').value.trim()); this.multiplayer(); break;
      case 'delfriend': g.mp.delFriend(id); this.multiplayer(); break;
      case 'enchant': {
        const op = this.cont.enchantOpts()[+id], st = this.cont.st; if (!op) break;
        if (P_ok(g, op, st)) {
          st[0].e = { [op.key]: op.lv };
          if (g.player.mode !== 'creative') { g.player.level -= op.cost; g.player.xpFrac = 0; st[1].n -= op.lapis; if (st[1].n <= 0) st[1] = null; }
          g.stat('enchanted'); g.sound('levelup', 0.5);
        }
        this.renderCont(); break;
      }
      case 'trade': g.doTrade(+id); break;
      case 'closetrade': g.closeScreen(); break;
      default: break;
    }
  }
  trade(mob) {
    this.cur = 'trade'; const g = this.g;
    const rows = mob.trades.map((tr, i) => `<div class="trade ${tr.used >= tr.uses ? 'out' : ''}"><span><img src="${iconURL(tr.give[0])}"> ${tr.give[1]} ${esc(ITEMS[tr.give[0]].name)}</span><i>→</i><span><img src="${iconURL(tr.get[0])}"> ${tr.get[1]} ${esc(ITEMS[tr.get[0]].name)}</span><button class="mcbtn sm" data-act="trade" data-id="${i}" ${tr.used >= tr.uses || !g.player.inv.has(tr.give[0], tr.give[1]) && g.player.mode !== 'creative' ? 'disabled' : ''}>Trade (${tr.uses - tr.used})</button></div>`).join('');
    this.show(`<div class="panel"><h2>${esc(mob.prof[0].toUpperCase() + mob.prof.slice(1))}</h2><p class="muted">Emeralds in inventory: ${g.player.inv.count('emerald')}</p>${rows}<div class="row">${this.btn('closetrade', t('done'))}</div></div>`, 'dark');
  }
}

function P_ok(g, op, st) {
  if (!st[0] || st[0].e) return false;
  if (g.player.mode === 'creative') return true;
  return g.player.level >= op.cost && st[1] && st[1].n >= op.lapis;
}
