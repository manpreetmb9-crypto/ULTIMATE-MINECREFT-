// Ultimate Minecraft local server: serves dist/, stores worlds in saves/, relays multiplayer (WebSocket)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { WebSocketServer } from 'ws';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SAVES = path.join(ROOT, 'saves');
const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_PLAYERS = 16;

fs.mkdirSync(SAVES, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
};

const safeId = (s) => String(s || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

// ---------- multiplayer state ----------
const MP_FILE = path.join(SAVES, '_multiplayer.json');
let mp = { seed: null, name: null, difficulty: 'normal', biome: 'auto', worldType: 'normal', edits: {} };
try {
  if (fs.existsSync(MP_FILE)) mp = { ...mp, ...JSON.parse(fs.readFileSync(MP_FILE, 'utf8')) };
} catch (e) {
  log('Could not read multiplayer world:', e.message);
}
let saveTimer = null;
const saveMp = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.writeFileSync(MP_FILE, JSON.stringify(mp));
    } catch (e) {
      log('MP save failed', e.message);
    }
  }, 1500);
};
const players = new Map();
let nextId = 1;

function readBody(req, limit = 300 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on('data', (c) => {
      n += c.length;
      if (n > limit) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const send = (res, code, obj, headers = {}) => {
  const b = typeof obj === 'string' ? obj : JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': typeof obj === 'string' ? 'text/plain; charset=utf-8' : 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(b);
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,PUT,POST,DELETE',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      return res.end();
    }
    if (p === '/api/ping') return send(res, 200, { ok: true, name: 'UltimateMinecraft', version: 2 });
    if (p === '/api/status') {
      return send(res, 200, {
        ok: true,
        players: [...players.values()].filter((x) => x.name).map((x) => x.name),
        max: MAX_PLAYERS,
        hosted: mp.seed !== null ? mp.name || 'hosted world' : null,
      });
    }
    if (p === '/api/worlds' && req.method === 'GET') {
      const out = [];
      for (const f of fs.readdirSync(SAVES)) {
        if (!f.endsWith('.json') || f.startsWith('_')) continue;
        try {
          const j = JSON.parse(fs.readFileSync(path.join(SAVES, f), 'utf8'));
          if (j.meta) out.push(j.meta);
        } catch {
          /* skip corrupt file */
        }
      }
      return send(res, 200, out);
    }
    if (p.startsWith('/api/world/')) {
      const id = safeId(p.slice(11));
      if (!id) return send(res, 400, 'bad id');
      const file = path.join(SAVES, id + '.json');
      if (req.method === 'GET') {
        if (!fs.existsSync(file)) return send(res, 404, 'not found');
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        return fs.createReadStream(file).pipe(res);
      }
      if (req.method === 'PUT') {
        const body = await readBody(req);
        if (!body.trimStart().startsWith('{')) return send(res, 400, 'not json');
        const tmp = file + '.tmp';
        fs.writeFileSync(tmp, body);
        fs.renameSync(tmp, file);
        return send(res, 200, { ok: true });
      }
      if (req.method === 'DELETE') {
        if (fs.existsSync(file)) fs.unlinkSync(file);
        return send(res, 200, { ok: true });
      }
    }
    if (p === '/api/host' && req.method === 'POST') {
      const j = JSON.parse(await readBody(req));
      const edits = {};
      for (const [x, y, z, id] of j.edits || []) edits[`${x},${y},${z}`] = id;
      mp = {
        seed: j.seed,
        name: j.name,
        difficulty: j.difficulty || 'normal',
        biome: j.biome || 'auto',
        worldType: j.worldType || 'normal',
        edits,
      };
      saveMp();
      log('Hosting world:', mp.name, 'seed', mp.seed, Object.keys(edits).length, 'edits');
      return send(res, 200, { ok: true });
    }
    if (p === '/api/shutdown' && req.method === 'POST') {
      const a = req.socket.remoteAddress || '';
      if (!/^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(a)) return send(res, 403, 'forbidden');
      send(res, 200, { ok: true });
      log('Shutdown requested from game menu.');
      setTimeout(() => process.exit(0), 300);
      return;
    }

    // ---- static files ----
    if (!fs.existsSync(path.join(DIST, 'index.html'))) {
      res.writeHead(503, { 'Content-Type': 'text/html' });
      return res.end('<h2>Game not built yet</h2><p>Run <b>SETUP.BAT</b> first (it builds the game into dist/).</p>');
    }
    let file = path.join(DIST, p === '/' ? 'index.html' : p);
    if (!file.startsWith(DIST)) return send(res, 403, 'forbidden');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const alt = path.join(ROOT, p);
      if (p.startsWith('/assets/') && alt.startsWith(path.join(ROOT, 'assets')) && fs.existsSync(alt) && fs.statSync(alt).isFile()) {
        file = alt;
      } else {
        file = path.join(DIST, 'index.html');
      }
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    log('Request error:', e.message);
    try {
      send(res, 500, 'server error: ' + e.message);
    } catch {
      /* ignore */
    }
  }
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 * 1024 });
wss.on('error', () => {
  /* server 'error' is handled below (e.g. EADDRINUSE) */
});

const broadcast = (o, except) => {
  const s = JSON.stringify(o);
  for (const [ws] of players) if (ws !== except && ws.readyState === 1) ws.send(s);
};
const roster = () =>
  [...players.values()]
    .filter((p) => p.name)
    .map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, z: p.z, yaw: p.yaw, dim: p.dim }));

wss.on('connection', (ws) => {
  players.set(ws, { id: nextId++, name: null, x: 0, y: 80, z: 0, yaw: 0, dim: 'overworld' });
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const me = players.get(ws);
    if (!me) return;
    if (m.t === 'join') {
      if (players.size > MAX_PLAYERS) {
        ws.close();
        return;
      }
      me.name = String(m.name || 'Player').slice(0, 16).replace(/[<>]/g, '');
      const edits = Object.entries(mp.edits).map(([k, id]) => [...k.split(',').map(Number), id]);
      ws.send(
        JSON.stringify({
          t: 'welcome',
          id: me.id,
          seed: mp.seed,
          difficulty: mp.difficulty,
          biome: mp.biome,
          worldType: mp.worldType,
          edits,
          players: roster(),
        })
      );
      log(`${me.name} joined (${players.size} online)`);
      broadcast({ t: 'chat', name: 'Server', text: `${me.name} joined the game` }, ws);
    } else if (!me.name) return;
    else if (m.t === 'pos') {
      me.x = +m.x || 0;
      me.y = +m.y || 0;
      me.z = +m.z || 0;
      me.yaw = +m.yaw || 0;
      me.dim = m.dim === 'nether' || m.dim === 'end' ? m.dim : 'overworld';
    } else if (m.t === 'block') {
      const k = `${m.x | 0},${m.y | 0},${m.z | 0}`;
      mp.edits[k] = m.id | 0;
      saveMp();
      broadcast({ t: 'block', x: m.x | 0, y: m.y | 0, z: m.z | 0, id: m.id | 0 }, ws);
    } else if (m.t === 'chat') {
      const text = String(m.text || '').slice(0, 120);
      log(`<${me.name}> ${text}`);
      broadcast({ t: 'chat', name: me.name, text }, ws);
    }
  });
  ws.on('close', () => {
    const me = players.get(ws);
    players.delete(ws);
    if (me?.name) {
      log(`${me.name} left`);
      broadcast({ t: 'chat', name: 'Server', text: `${me.name} left the game` });
    }
  });
  ws.on('error', () => {});
});

setInterval(() => {
  if (players.size) broadcast({ t: 'players', players: roster() });
}, 200);

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(
      `ERROR: port ${PORT} is already in use. Another game server may already be running (open http://localhost:${PORT}).`
    );
    process.exit(2);
  }
  console.error('Server error:', e.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  log(`Ultimate Minecraft server running on http://localhost:${PORT}`);
  log(`Saves folder: ${SAVES}`);
  const nets = Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal);
  for (const n of nets) log(`LAN address for friends: http://${n.address}:${PORT}`);
  log('Press CTRL+C or close this window to stop the server.');
});

process.on('SIGINT', () => process.exit(0));
