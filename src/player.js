// First-person player: movement, collision, survival stats
import { Inventory, xpForLevel } from './inventory.js';
import { B, ITEMS } from './blocks.js';

export const HW = 0.3, PH = 1.8, EYE = 1.62;

export class Player {
  constructor() {
    this.pos = { x: 0.5, y: 80, z: 0.5 }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.pitch = 0;
    this.onGround = false; this.hp = 20; this.maxHp = 20; this.food = 20; this.sat = 5; this.exh = 0;
    this.air = 15; this.xpPoints = 0; this.level = 0; this.xpFrac = 0;
    this.inv = new Inventory(); this.mode = 'survival'; this.flying = false; this.sprinting = false; this.sneaking = false;
    this.inWater = false; this.headWater = false; this.inLava = false; this.fallDist = 0; this.spawn = null;
    this.fx = { speed: 0, strength: 0, fire: 0, regen: 0 }; this.gliding = false; this.dead = false;
    this.invuln = 0; this.hurtT = 0; this.burn = 0;
    this.mount = null; this.healT = 0; this.starveT = 0; this.stepT = 0; this.eyeH = EYE; this.walked = 0;
    this.lastSpace = 0; this.spaceHeld = false; this.glideT = 0; this.sleeping = 0;
    this.events = [];
  }

  get eye() { return this.pos.y + this.eyeH; }

  look() {
    const cp = Math.cos(this.pitch);
    return [-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp];
  }

  armor() { return this.inv.armorPoints(); }

  hasElytra() {
    const c = this.inv.armor[1];
    return !!(c && ITEMS[c.k].elytra && c.d > 0);
  }

  addXp(n) {
    this.xpPoints += n;
    this.xpFrac += n;
    while (this.xpFrac >= xpForLevel(this.level)) {
      this.xpFrac -= xpForLevel(this.level);
      this.level++;
      this.events.push('levelup');
    }
  }

  spendLevels(n) {
    if (this.mode === 'creative') return true;
    if (this.level < n) return false;
    this.level -= n;
    this.xpFrac = 0;
    return true;
  }

  xpProgress() { return this.xpFrac / xpForLevel(this.level); }

  hurt(amount, src = 'generic', rules = {}) {
    if (this.dead || this.mode === 'creative' || (this.invuln > 0 && src !== 'void')) return false;
    if (src === 'fire' || src === 'lava') { if (this.fx.fire > 0) return false; }
    if (src !== 'void' && src !== 'starve' && src !== 'drown') {
      const a = this.armor();
      amount *= 1 - Math.min(0.8, a * 0.04);
      let prot = 0;
      for (const s of this.inv.armor) if (s?.e?.protection) prot += s.e.protection;
      amount *= 1 - Math.min(0.6, prot * 0.05);
    }
    if (rules.diffScale) amount *= rules.diffScale;
    this.hp -= amount;
    this.invuln = src === 'drown' || src === 'starve' ? 0.2 : 0.5;
    this.hurtT = 0.4;
    this.exh += 0.1;
    this.events.push('hurt');
    if (src !== 'drown' && src !== 'starve') {
      for (const s of this.inv.armor) {
        if (s) {
          s.d -= 1;
          if (s.d <= 0) {
            this.inv.armor[this.inv.armor.indexOf(s)] = null;
            this.events.push('break');
          }
        }
      }
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.deathCause = src;
      this.events.push('died');
    }
    return true;
  }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  eat(food) { this.food = Math.min(20, this.food + food.h); this.sat = Math.min(this.food, this.sat + food.s); }

  update(dt, inp, world, rules = {}) {
    const p = this.pos, v = this.vel;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    for (const k of ['speed', 'strength', 'fire', 'regen']) if (this.fx[k] > 0) this.fx[k] -= dt;
    const fl = Math.floor;
    this.inWater = world.liquidAt(fl(p.x), fl(p.y + 0.3), fl(p.z)) === 'water' || world.liquidAt(fl(p.x), fl(p.y + 0.9), fl(p.z)) === 'water';
    this.headWater = world.liquidAt(fl(p.x), fl(p.y + this.eyeH), fl(p.z)) === 'water';
    this.inLava = world.liquidAt(fl(p.x), fl(p.y + 0.2), fl(p.z)) === 'lava' || world.liquidAt(fl(p.x), fl(p.y + 1), fl(p.z)) === 'lava';
    const creative = this.mode === 'creative';
    this.sneaking = inp.sneak && !this.flying;
    const targetEye = this.sneaking ? 1.35 : EYE;
    this.eyeH += (targetEye - this.eyeH) * Math.min(1, dt * 14);
    if (this.mount) { this.sprinting = false; return; }
    if (this.sleeping > 0) { v.x = v.z = 0; return; }

    // double-tap space toggles creative flight
    if (inp.jump && !this.spaceHeld) {
      const now = performance.now();
      if (creative && now - this.lastSpace < 300) { this.flying = !this.flying; v.y = 0; }
      this.lastSpace = now;
    }
    const jumpPressed = inp.jump && !this.spaceHeld;
    this.spaceHeld = inp.jump;
    if (!creative) this.flying = false;

    // elytra
    if (jumpPressed && !this.onGround && !this.flying && !this.inWater && this.hasElytra() && !this.gliding && v.y < -2) {
      this.gliding = true;
      this.events.push('glide');
    }
    if (this.gliding && (this.onGround || this.inWater || !this.hasElytra())) this.gliding = false;

    const moveF = (inp.f ? 1 : 0) - (inp.b ? 1 : 0), moveS = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    this.sprinting = inp.sprint && moveF > 0 && (this.food > 6 || creative) && !this.sneaking;
    let speed = this.sneaking ? 1.4 : this.sprinting ? 5.8 : 4.4;
    if (this.fx.speed > 0) speed *= 1.35;
    if (this.flying) speed = this.sprinting ? 22 : 11;
    if (this.inWater && !this.flying) speed = 2.6 + (this.sprinting ? 1 : 0);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = (-sy * moveF + cy * moveS), wz = (-cy * moveF - sy * moveS);
    const wl = Math.hypot(wx, wz) || 1;
    if (moveF || moveS) { wx = (wx / wl) * speed; wz = (wz / wl) * speed; } else { wx = 0; wz = 0; }

    if (this.gliding) {
      const [lx, ly, lz] = this.look(), sp = inp.f ? 26 : 18;
      v.x += (lx * sp - v.x) * Math.min(1, 1.6 * dt);
      v.z += (lz * sp - v.z) * Math.min(1, 1.6 * dt);
      v.y += (ly * sp - 3 - v.y) * Math.min(1, 1.6 * dt);
      this.glideT += dt;
      if (this.glideT > 1) {
        this.glideT = 0;
        const c = this.inv.armor[1];
        c.d -= 1;
        if (c.d <= 0) { this.inv.armor[1] = null; this.gliding = false; }
      }
      this.fallDist = 0;
    } else {
      const k = this.onGround || this.inWater || this.flying ? 14 : 2.5;
      v.x += (wx - v.x) * Math.min(1, k * dt);
      v.z += (wz - v.z) * Math.min(1, k * dt);
      if (this.flying) {
        const ty = (inp.jump ? 1 : 0) - (inp.sneak ? 1 : 0);
        v.y += (ty * speed * 0.7 - v.y) * Math.min(1, 10 * dt);
      } else if (this.inWater) {
        v.y += (inp.jump ? 11 : -1.8 - v.y * 0.6) * dt;
        v.y = Math.max(-4, Math.min(4.2, v.y));
        if (inp.jump && !this.headWater) v.y = Math.max(v.y, 6.2);
      } else if (this.inLava) {
        v.y += (inp.jump ? 6 : -2 - v.y * 0.5) * dt;
        v.x *= 0.7;
        v.z *= 0.7;
      } else {
        v.y -= 30 * dt;
        if (v.y < -55) v.y = -55;
        if (inp.jump && this.onGround) {
          v.y = 8.7;
          this.exh += this.sprinting ? 0.2 : 0.05;
          this.events.push('jump');
        }
      }
    }

    const before = { x: p.x, z: p.z };
    const wasGround = this.onGround;
    const r = world.moveAABB(p, v, HW, this.sneaking ? 1.5 : PH, dt);

    // sneak edge protection
    if (this.sneaking && wasGround && !r.ground && v.y <= 0) {
      if (!world.collides(p.x, p.y - 0.6, p.z, HW, 0.5)) {
        p.x = before.x; p.z = before.z; v.x = 0; v.z = 0;
        this.onGround = true;
      }
    }
    this.onGround = r.ground || (this.onGround && this.sneaking && !r.ground && v.y === 0);
    if (this.gliding && (r.hitX || r.hitZ)) {
      const sp = Math.hypot(v.x, v.z);
      void sp;
      this.hurt(Math.max(0, 6), 'generic');
      this.gliding = false;
    }

    // fall damage
    if (!this.onGround && v.y < 0 && !this.inWater && !this.flying && !this.gliding) this.fallDist += -v.y * dt;
    else if (this.inWater || this.flying) this.fallDist = 0;
    if (r.ground) {
      if (this.fallDist > 3 && !this.flying) {
        const dmg = Math.floor(this.fallDist - 3);
        if (dmg > 0 && !creative) { this.hurt(dmg, 'fall', rules); this.events.push('fall'); }
      }
      this.fallDist = 0;
    }
    if (r.ground && !wasGround) this.events.push('land');

    // distance / hunger
    const dist = Math.hypot(p.x - before.x, p.z - before.z);
    this.walked += dist;
    if (!creative) {
      if (this.sprinting) this.exh += dist * 0.1;
      if (this.inWater) this.exh += dist * 0.01;
    }
    if (this.onGround && dist > 0.001) {
      this.stepT -= dist;
      if (this.stepT <= 0) {
        this.stepT = this.sprinting ? 1.6 : 2.1;
        this.events.push('step');
      }
    }
    if (!creative) this.survival(dt, rules);
    if (this.burn > 0) {
      this.burn -= dt;
      if (this.inWater) this.burn = 0;
      this.fireT = (this.fireT || 0) + dt;
      if (this.fireT >= 1) { this.fireT = 0; this.hurt(1, 'fire'); }
    } else this.fireT = 0;
    if (this.inLava && !creative) {
      this.lavaT = (this.lavaT || 0) + dt;
      this.burn = 8;
      if (this.lavaT > 0.4) { this.lavaT = 0; this.hurt(4, 'lava'); }
    }
    if (p.y < -20) this.hurt(4, 'void');
    if (p.y < -64) { this.hp = 0; this.dead = true; this.deathCause = 'void'; this.events.push('died'); }
  }

  survival(dt, rules) {
    if (this.exh >= 4) {
      this.exh -= 4;
      if (this.sat > 0) this.sat = Math.max(0, this.sat - 1);
      else this.food = Math.max(0, this.food - 1);
    }
    if (this.headWater) {
      this.air -= dt;
      if (this.air <= 0) {
        this.air = 0;
        this.drownT = (this.drownT || 0) + dt;
        if (this.drownT >= 1) { this.drownT = 0; this.hurt(2, 'drown'); }
      }
    } else this.air = Math.min(15, this.air + dt * 5);

    if (this.food >= 18 && this.hp < this.maxHp) {
      this.healT += dt;
      const need = this.food >= 20 && this.sat > 0 ? 0.5 : 4;
      if (this.healT >= need) {
        this.healT = 0;
        this.heal(1);
        this.exh += need === 0.5 ? 1.5 : 6;
      }
    } else if (this.fx.regen > 0 && this.hp < this.maxHp) {
      this.healT += dt;
      if (this.healT >= 2) { this.healT = 0; this.heal(1); }
    } else if (this.food <= 0) {
      this.starveT += dt;
      if (this.starveT >= 4) {
        this.starveT = 0;
        const min = rules.difficulty === 'hard' ? 0 : rules.difficulty === 'normal' ? 1 : 10;
        if (this.hp > min) this.hurt(1, 'starve');
      }
    } else this.healT = 0;
  }

  toJSON() {
    return { pos: this.pos, yaw: this.yaw, pitch: this.pitch, hp: this.hp, food: this.food, sat: this.sat, air: this.air, xpPoints: this.xpPoints, level: this.level, xpFrac: this.xpFrac, spawn: this.spawn, mode: this.mode, inv: this.inv.toJSON(), fx: this.fx };
  }

  fromJSON(o) {
    if (!o) return;
    Object.assign(this.pos, o.pos);
    this.yaw = o.yaw || 0; this.pitch = o.pitch || 0; this.hp = o.hp; this.food = o.food; this.sat = o.sat; this.air = o.air ?? 15;
    this.xpPoints = o.xpPoints || 0; this.level = o.level || 0; this.xpFrac = o.xpFrac || 0; this.spawn = o.spawn || null;
    this.mode = o.mode || 'survival'; this.inv.fromJSON(o.inv); Object.assign(this.fx, o.fx || {});
  }
}

export { B };
