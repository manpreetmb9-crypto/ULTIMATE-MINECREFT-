// Inventory model: 36 slots (0-8 hotbar), 4 armor slots, stacking/splitting/durability
import { ITEMS } from './blocks.js';

export const mk = (k, n = 1, extra) => {
  const d = ITEMS[k];
  const s = { k, n };
  if (d && d.dur) s.d = d.dur;
  return extra ? Object.assign(s, extra) : s;
};
export const maxStack = (k) => (ITEMS[k] ? ITEMS[k].stack || 64 : 64);
export const canMerge = (a, b) => a && b && a.k === b.k && !ITEMS[a.k]?.dur && !a.e && !b.e;
export const clone = (s) => (s ? JSON.parse(JSON.stringify(s)) : null);

export class Inventory {
  constructor() {
    this.slots = new Array(36).fill(null);
    this.armor = new Array(4).fill(null);
    this.sel = 0;
  }
  held() { return this.slots[this.sel]; }
  add(k, n = 1, extra) {
    const ms = maxStack(k);
    if (!ITEMS[k]?.dur && !extra) {
      for (let i = 0; i < 36 && n > 0; i++) {
        const s = this.slots[i];
        if (s && s.k === k && !s.e && s.n < ms) {
          const t = Math.min(ms - s.n, n);
          s.n += t;
          n -= t;
        }
      }
    }
    for (let i = 0; i < 36 && n > 0; i++) {
      if (!this.slots[i]) {
        const t = Math.min(ms, n);
        this.slots[i] = mk(k, t, extra);
        n -= t;
      }
    }
    return n;
  }
  addStack(s) {
    if (!s) return 0;
    if (s.d !== undefined || s.e) {
      for (let i = 0; i < 36; i++) {
        if (!this.slots[i]) {
          this.slots[i] = s;
          return 0;
        }
      }
      return s.n;
    }
    return this.add(s.k, s.n);
  }
  count(k) {
    let c = 0;
    for (const s of this.slots) if (s && s.k === k) c += s.n;
    return c;
  }
  has(k, n = 1) { return this.count(k) >= n; }
  remove(k, n = 1) {
    if (!this.has(k, n)) return false;
    for (let i = 35; i >= 0 && n > 0; i--) {
      const s = this.slots[i];
      if (s && s.k === k) {
        const t = Math.min(s.n, n);
        s.n -= t;
        n -= t;
        if (s.n <= 0) this.slots[i] = null;
      }
    }
    return true;
  }
  takeHeld(n = 1) {
    const s = this.slots[this.sel];
    if (!s) return false;
    s.n -= n;
    if (s.n <= 0) this.slots[this.sel] = null;
    return true;
  }
  armorPoints() {
    let a = 0;
    for (const s of this.armor) if (s) a += ITEMS[s.k].armor?.pts || 0;
    return a;
  }
  clearAll() {
    const out = [];
    for (let i = 0; i < 36; i++) if (this.slots[i]) { out.push(this.slots[i]); this.slots[i] = null; }
    for (let i = 0; i < 4; i++) if (this.armor[i]) { out.push(this.armor[i]); this.armor[i] = null; }
    return out;
  }
  toJSON() { return { slots: this.slots, armor: this.armor, sel: this.sel }; }
  fromJSON(o) {
    if (!o) return;
    this.slots = o.slots.slice(0, 36);
    while (this.slots.length < 36) this.slots.push(null);
    this.armor = o.armor || [null, null, null, null];
    this.sel = o.sel || 0;
  }
}

// damage a durable stack; returns true if it broke
export function wear(s, amt = 1) {
  if (!s || s.d === undefined) return false;
  const ub = s.e?.unbreaking || 0;
  if (ub && Math.random() < ub / (ub + 1)) return false;
  s.d -= amt;
  return s.d <= 0;
}

export function xpForLevel(l) {
  return l < 16 ? 2 * l + 7 : l < 31 ? 5 * l - 38 : 9 * l - 158;
}
