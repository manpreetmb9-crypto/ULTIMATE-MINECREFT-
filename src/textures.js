// Procedural texture atlas + item icons (no external image files required)
import { TILE_SPECS, BLOCKS, ITEMS } from './blocks.js';
import { mulberry32 } from './noise.js';

const TS = 16, COLS = 16;
export const atlas = { canvas: null, uv: {}, names: [] };

function hex(c) {
  c = c.replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
    c.length >= 8 ? parseInt(c.slice(6, 8), 16) : 255
  ];
}

function paint(spec, seed) {
  const rnd = mulberry32(seed);
  const d = new Uint8ClampedArray(TS * TS * 4);
  const base = hex(spec.c), acc = hex(spec.a), pat = spec.p;
  const set = (x, y, col, a = 255, k = 1) => {
    if (x < 0 || y < 0 || x >= TS || y >= TS) return;
    const i = (y * TS + x) * 4;
    d[i] = col[0] * k; d[i + 1] = col[1] * k; d[i + 2] = col[2] * k; d[i + 3] = a;
  };
  const cross = pat === 'plant' || pat === 'flower' || pat === 'torch' || pat.startsWith('crop') || pat === 'cane2' || pat === 'dust' || pat === 'lever' || pat === 'rail' || pat === 'plate' || pat === 'door';
  if (!cross) for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) set(x, y, base, 255, 1 + (rnd() - 0.5) * 2 * (spec.n / 100));
  const rect = (x0, y0, x1, y1, col, a = 255) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, col, a, 1 + (rnd() - 0.5) * 0.1);
  };
  switch (pat) {
    case 'ore':
      for (let i = 0; i < 7; i++) {
        const x = 1 + Math.floor(rnd() * 13), y = 1 + Math.floor(rnd() * 13);
        set(x, y, acc); set(x + 1, y, acc); if (rnd() < 0.6) set(x, y + 1, acc);
      }
      break;
    case 'cobble': {
      const pts = Array.from({ length: 9 }, () => [rnd() * TS, rnd() * TS]);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        let a = 1e9, b = 1e9;
        for (const p of pts) for (const ox of [-TS, 0, TS]) for (const oy of [-TS, 0, TS]) {
          const dd = Math.hypot(x - p[0] - ox, y - p[1] - oy);
          if (dd < a) { b = a; a = dd; } else if (dd < b) b = dd;
        }
        if (b - a < 1.3) set(x, y, acc, 255, 1 + (rnd() - 0.5) * 0.2);
      }
      break;
    }
    case 'bricks':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const row = y >> 2;
        if (y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7) set(x, y, acc);
      }
      break;
    case 'planks':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        if (y % 4 === 3) set(x, y, acc);
        else if ((x + ((y >> 2) * 5)) % 16 === 0) set(x, y, acc);
      }
      break;
    case 'logside':
      for (let x = 0; x < TS; x++) if (x % 4 === 0 || (x * 7) % 5 === 0) for (let y = 0; y < TS; y++) set(x, y, base, 255, 0.72);
      break;
    case 'birchside':
      for (let i = 0; i < 9; i++) rect(Math.floor(rnd() * 12), Math.floor(rnd() * 15), 0, 0, [40, 40, 40]);
      for (let i = 0; i < 9; i++) {
        const x = Math.floor(rnd() * 12), y = Math.floor(rnd() * 15);
        rect(x, y, x + 2 + Math.floor(rnd() * 2), y, [30, 30, 30]);
      }
      break;
    case 'logtop':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (Math.floor(r) % 3 === 2 || r > 7) set(x, y, acc, 255, 1);
      }
      break;
    case 'fringe':
      for (let x = 0; x < TS; x++) {
        const h = 3 + (rnd() < 0.5 ? 1 : 0) + (rnd() < 0.2 ? 1 : 0);
        for (let y = 0; y < h; y++) set(x, y, acc, 255, 1 + (rnd() - 0.5) * 0.3);
      }
      break;
    case 'leaves':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        if (rnd() < 0.18) set(x, y, base, 0);
        else if (rnd() < 0.25) set(x, y, base, 255, 0.78);
      }
      break;
    case 'glass': {
      const sem = spec.a !== '#000000' && spec.a !== '#000';
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const edge = x === 0 || y === 0 || x === 15 || y === 15 || (!sem && ((x === y && x < 6) || (x === y + 1 && x < 6)));
        if (sem) set(x, y, base, 190, 1 + (rnd() - 0.5) * 0.1);
        else if (edge) set(x, y, base, 255);
        else set(x, y, base, 0);
        if (sem && edge) set(x, y, acc, 220);
      }
      break;
    }
    case 'plant':
      for (let i = 0; i < 7; i++) {
        const x = 1 + Math.floor(rnd() * 14), h = 5 + Math.floor(rnd() * 9);
        for (let y = 0; y < h; y++) set(x, 15 - y, acc, 255, 0.7 + y / 20);
      }
      break;
    case 'flower':
      rect(7, 7, 8, 15, [60, 140, 50]); rect(5, 9, 6, 10, [60, 140, 50]);
      rect(6, 3, 9, 6, acc); rect(7, 4, 8, 5, [250, 230, 80]);
      break;
    case 'torch':
      rect(7, 6, 8, 15, [120, 84, 40]); rect(7, 3, 8, 5, acc); rect(7, 4, 8, 4, [255, 240, 140]);
      break;
    case 'cane2':
      for (const cx of [3, 8, 12]) for (let y = 0; y < TS; y++) {
        set(cx, y, acc, 255, 0.8 + (y % 4 === 0 ? -0.2 : 0.1));
        set(cx + 1, y, acc, 255, 0.7);
      }
      break;
    case 'cane':
      for (let x = 0; x < TS; x++) if (x % 4 < 2) for (let y = 0; y < TS; y++) set(x, y, acc, 255, 1);
      break;
    case 'front':
      rect(3, 4, 12, 12, acc);
      rect(4, 5, 11, 11, [acc[0] * 0.7, acc[1] * 0.7, acc[2] * 0.7]);
      rect(5, 9, 10, 11, acc[0] > 150 ? [255, 190, 60] : [60, 60, 60]);
      break;
    case 'grid':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (x % 8 === 0 || y % 8 === 0) set(x, y, acc);
      break;
    case 'tableside':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (y % 4 === 3) set(x, y, acc);
      rect(3, 3, 6, 6, acc); rect(9, 7, 12, 11, [90, 90, 90]);
      break;
    case 'tnt':
      rect(0, 6, 15, 9, acc); rect(3, 7, 4, 8, [40, 40, 40]); rect(7, 7, 8, 8, [40, 40, 40]); rect(11, 7, 12, 8, [40, 40, 40]);
      break;
    case 'anvil':
      rect(0, 0, 15, 4, [acc[0] * 1.8, acc[1] * 1.8, acc[2] * 1.8]); rect(5, 5, 10, 11, acc);
      break;
    case 'dots':
      for (let i = 0; i < 14; i++) set(Math.floor(rnd() * 16), Math.floor(rnd() * 16), acc);
      break;
    case 'chest':
      for (let x = 0; x < TS; x++) { set(x, 0, acc); set(x, 15, acc); set(x, 5, acc); }
      for (let y = 0; y < TS; y++) { set(0, y, acc); set(15, y, acc); }
      rect(7, 4, 8, 8, [220, 200, 80]);
      break;
    case 'water':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        set(x, y, base, 175, 1 + Math.sin(x * 0.8 + y * 0.5) * 0.12 + (rnd() - 0.5) * 0.1);
      }
      break;
    case 'lava':
      for (let i = 0; i < 24; i++) rect(Math.floor(rnd() * 14), Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 3), acc);
      break;
    case 'portal':
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
        const s = (Math.sin(x * 0.7 + y * 0.9) + 1) / 2;
        set(x, y, [base[0] + (acc[0] - base[0]) * s, base[1] + (acc[1] - base[1]) * s, base[2] + (acc[2] - base[2]) * s], 150 + s * 80);
      }
      break;
    case 'frame':
      rect(2, 2, 13, 13, acc); rect(5, 5, 10, 10, [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5]);
      break;
    case 'eye':
      rect(2, 2, 13, 13, [20, 60, 50]); rect(5, 5, 10, 10, acc); rect(7, 7, 8, 8, [10, 30, 20]);
      break;
    case 'bed':
      rect(0, 0, 15, 4, acc);
      break;
    case 'door':
      rect(3, 0, 12, 15, base); rect(3, 0, 3, 15, acc); rect(12, 0, 12, 15, acc); rect(5, 2, 10, 6, [160, 220, 240]); rect(7, 9, 8, 9, [230, 200, 60]);
      break;
    case 'plate':
      rect(2, 2, 13, 13, base); rect(2, 2, 13, 2, acc); rect(2, 13, 13, 13, acc);
      break;
    case 'dust':
      rect(7, 0, 8, 15, acc); rect(0, 7, 15, 8, acc); rect(5, 5, 10, 10, acc);
      break;
    case 'lever':
      rect(6, 12, 9, 15, [110, 110, 110]);
      for (let i = 0; i < 8; i++) rect(7 + (i >> 1), 11 - i, 8 + (i >> 1), 11 - i, [120, 84, 40]);
      rect(10, 3, 12, 4, acc);
      break;
    case 'rail':
      rect(3, 0, 4, 15, acc); rect(11, 0, 12, 15, acc);
      for (let y = 1; y < 16; y += 4) rect(2, y, 13, y + 1, [120, 84, 40]);
      rect(3, 0, 4, 15, acc); rect(11, 0, 12, 15, acc);
      break;
    default:
      if (pat.startsWith('crop')) {
        const s = parseInt(pat.split(':')[1], 10), h = [4, 8, 11, 14][s] || 14;
        const col = s >= 3 ? acc : [70, 150, 50];
        for (const cx of [2, 5, 8, 11, 14]) for (let y = 0; y < h; y++) {
          set(cx, 15 - y, col, 255, 0.75 + y / 30);
          if (s >= 2 && y > h - 4) set(cx + 1, 15 - y, col);
        }
      }
  }
  return d;
}

export function buildAtlas() {
  if (atlas.canvas) return atlas;
  const names = Object.keys(TILE_SPECS);
  const rows = Math.ceil(names.length / COLS);
  const cv = document.createElement('canvas'); cv.width = COLS * TS; cv.height = rows * TS;
  const ctx = cv.getContext('2d');
  names.forEach((n, i) => {
    const x = i % COLS, y = Math.floor(i / COLS);
    const img = new ImageData(paint(TILE_SPECS[n], 977 + i * 31), TS, TS);
    ctx.putImageData(img, x * TS, y * TS);
    const e = 0.02 / (COLS * TS);
    atlas.uv[n] = [x / COLS + e, 1 - (y + 1) / rows + e, (x + 1) / COLS - e, 1 - y / rows - e];
  });
  atlas.canvas = cv; atlas.names = names; atlas.rows = rows;
  return atlas;
}

function tileCanvas(name, tint) {
  buildAtlas();
  const i = atlas.names.indexOf(name);
  const c = document.createElement('canvas'); c.width = c.height = TS;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(atlas.canvas, (i % COLS) * TS, Math.floor(i / COLS) * TS, TS, TS, 0, 0, TS, TS);
  if (tint) {
    g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, TS, TS);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(atlas.canvas, (i % COLS) * TS, Math.floor(i / COLS) * TS, TS, TS, 0, 0, TS, TS);
  }
  return c;
}

const cache = {};
export function iconURL(key) {
  if (cache[key]) return cache[key];
  const d = ITEMS[key]; if (!d) return '';
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (d.block) {
    const tint = d.tint ? '#7cbd4a' : null;
    if (d.shape === 'cube') {
      const top = tileCanvas(d.tex.top, tint), side = tileCanvas(d.tex.side, d.tintAll ? tint : null);
      g.setTransform(1, 0.5, -1, 0.5, 16, 0); g.drawImage(top, 0, 0);
      g.setTransform(1, 0.5, 0, 1, 0, 8); g.drawImage(side, 0, 0); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, 16, 16);
      g.setTransform(1, -0.5, 0, 1, 16, 16); g.drawImage(side, 0, 0); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, 16, 16);
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else g.drawImage(tileCanvas(d.tex.side, d.tint ? tint : null), 0, 0, 32, 32);
  } else drawItemIcon(g, d.icon[0], d.icon[1]);
  return (cache[key] = c.toDataURL());
}

function drawItemIcon(g, kind, col) {
  const P = (x, y, c = col, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x * 2, y * 2, w * 2, h * 2); };
  const dark = 'rgba(0,0,0,0.35)', light = 'rgba(255,255,255,0.45)';
  const line = (x0, y0, x1, y1, c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) P(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  };
  const disc = (cx, cy, r, c) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) P(cx + x, cy + y, c);
  };
  const [main, sub] = kind.split(':');
  switch (main) {
    case 'stick': line(3, 13, 12, 4, col); line(4, 13, 13, 4, dark); break;
    case 'ingot':
      for (let y = 6; y < 11; y++) for (let x = 3 + (10 - y); x < 12 + (10 - y) - 2; x++) P(x, y, col);
      line(5, 6, 11, 6, light); line(3, 10, 9, 10, dark);
      break;
    case 'gem':
      for (let y = 3; y <= 13; y++) for (let x = 3; x <= 13; x++) if (Math.abs(x - 8) + Math.abs(y - 8) <= 5) P(x, y, col);
      line(7, 5, 9, 5, light); line(8, 11, 10, 9, dark);
      break;
    case 'dust':
      for (let y = 7; y < 13; y++) for (let x = 3; x < 13; x++) if (((x - 8) ** 2) / 25 + ((y - 11) ** 2) / 12 < 1) P(x, y, (x * 7 + y * 3) % 4 === 0 ? dark : col);
      break;
    case 'blob': disc(8, 8, 4, col); P(6, 6, light); break;
    case 'orb': disc(8, 8, 4, col); P(6, 6, light); P(7, 7, '#fff', 1, 1); break;
    case 'food': disc(8, 9, 4, col); P(6, 7, light); P(8, 3, '#3a7a2a', 1, 2); break;
    case 'book':
      for (let y = 3; y < 14; y++) for (let x = 4; x < 13; x++) P(x, y, col);
      for (let y = 3; y < 14; y++) P(4, y, dark);
      line(6, 5, 11, 5, light);
      break;
    case 'tool': {
      const w = '#8a6a3a';
      if (sub === 'pickaxe') {
        line(4, 13, 11, 6, w); line(5, 5, 8, 3, col); line(8, 3, 12, 4, col);
        line(12, 4, 13, 7, col); line(4, 6, 6, 4, col); line(6, 4, 8, 3, col); P(12, 5, col);
      } else if (sub === 'axe') {
        line(4, 13, 11, 6, w);
        for (let y = 3; y < 8; y++) for (let x = 8; x < 13; x++) if (x - 8 + (y - 3) < 7 && x + y > 11) P(x, y, col);
      } else if (sub === 'shovel') {
        line(4, 13, 10, 7, w); disc(11, 5, 2, col);
      } else if (sub === 'sword') {
        line(3, 13, 5, 11, w); line(4, 10, 7, 13, '#6a4a2a'); line(5, 11, 13, 3, col);
        line(6, 11, 13, 4, col); line(6, 10, 12, 3, light);
      } else if (sub === 'hoe') {
        line(4, 13, 11, 4, w); line(9, 3, 13, 3, col); line(9, 3, 9, 5, col);
      } else if (sub === 'flint') {
        line(3, 13, 8, 8, '#555'); disc(10, 6, 2, '#333'); P(11, 5, '#e08030');
      } else {
        line(4, 4, 11, 11, col); line(11, 4, 4, 11, col); disc(4, 12, 1, '#c82828'); disc(11, 12, 1, '#c82828');
      }
      break;
    }
    case 'armor': {
      if (sub === 'helmet') {
        for (let y = 5; y < 11; y++) for (let x = 4; x < 12; x++) if (!(y > 8 && x > 6 && x < 9)) P(x, y, col);
        line(5, 6, 10, 6, light);
      } else if (sub === 'chestplate') {
        for (let y = 3; y < 14; y++) for (let x = 3; x < 13; x++) if (!(y < 6 && x > 5 && x < 10) && !(y > 8 && (x < 4 || x > 11))) P(x, y, col);
        line(5, 7, 10, 7, light);
      } else if (sub === 'leggings') {
        for (let y = 3; y < 14; y++) for (let x = 4; x < 12; x++) if (!(y > 8 && x > 6 && x < 9)) P(x, y, col);
        line(4, 4, 11, 4, light);
      } else {
        for (let y = 8; y < 13; y++) {
          for (let x = 3; x < 7; x++) P(x, y, col);
          for (let x = 9; x < 13; x++) P(x, y, col);
        }
        line(3, 12, 6, 12, dark); line(9, 12, 12, 12, dark);
      }
      break;
    }
    case 'bucket':
      for (let y = 5; y < 13; y++) for (let x = 4 + (y - 5) / 4; x < 12 - (y - 5) / 4; x++) P(Math.floor(x), y, y === 5 ? col : '#bdbdbd');
      line(5, 5, 10, 5, col); P(5, 4, '#999', 6, 1);
      break;
    case 'rod':
      line(3, 13, 12, 4, '#9a7a42'); line(12, 4, 13, 11, '#ddd'); disc(13, 12, 1, '#d82a2a');
      break;
    case 'wing':
      for (let y = 3; y < 14; y++) for (let x = 3; x < 13; x++) if (x + (13 - y) * 0.6 > 6 && (x - 3) < (13 - y) + 4) P(x, y, (x + y) % 3 === 0 ? dark : col);
      break;
    case 'bottle':
      for (let y = 6; y < 13; y++) for (let x = 5; x < 11; x++) P(x, y, col);
      P(7, 3, '#aaa', 2, 3); line(6, 7, 6, 11, light);
      break;
    case 'boat':
      for (let y = 8; y < 12; y++) for (let x = 2; x < 14; x++) P(x, y, col);
      line(3, 7, 12, 7, col); line(2, 12, 13, 12, dark);
      break;
    case 'cart':
      for (let y = 6; y < 12; y++) for (let x = 3; x < 13; x++) P(x, y, col);
      disc(5, 13, 1, '#333'); disc(11, 13, 1, '#333');
      break;
    default:
      disc(8, 8, 4, col);
  }
}

export function allItemKeys() { return Object.keys(ITEMS).filter((k) => !ITEMS[k].noItem && k !== 'air'); }
export { BLOCKS };
