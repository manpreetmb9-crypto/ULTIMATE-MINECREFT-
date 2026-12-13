// Environment: sky/day-night cycle, sun & moon phases, stars, clouds, weather (rain/snow/thunder), particles
import * as THREE from 'three';
import { BIOMES } from './dimensions.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function moonTexture(phase) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#e8ecff'; g.fillRect(8, 8, 48, 48); g.fillStyle = '#c4c8e0';
  for (const [x, y] of [[16, 14], [34, 20], [22, 38], [40, 40], [12, 30]]) g.fillRect(x, y, 8, 8);
  const shade = [0, 0.35, 0.65, 0.9, 1, 0.9, 0.65, 0.35][phase]; void shade;
  const cover = [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25][(phase + 4) % 8];
  g.fillStyle = 'rgba(8,10,30,0.92)';
  if (phase !== 0) {
    const w = Math.floor(48 * cover);
    if (phase < 4 || phase === 0) g.fillRect(8, 8, w, 48);
    else g.fillRect(56 - w, 8, w, 48);
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}

function sunTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff6b0'; g.fillRect(10, 10, 44, 44);
  g.fillStyle = '#ffe060'; g.fillRect(16, 16, 32, 32);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}

function cloudTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128); g.fillStyle = '#fff';
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(Math.random() * 14) * 8, y = Math.floor(Math.random() * 14) * 8;
    const w = (2 + Math.floor(Math.random() * 5)) * 8, h = (1 + Math.floor(Math.random() * 3)) * 8;
    g.fillRect(x, y, w, h); g.fillRect((x + 128) % 128, (y + 8) % 128, w - 8, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.magFilter = THREE.NearestFilter;
  return t;
}

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer;
    scene.background = new THREE.Color(0.5, 0.7, 1); scene.fog = null;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x556655, 1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d0, 0.8); scene.add(this.sun); scene.add(this.sun.target);
    this.sunMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshBasicMaterial({ map: sunTexture(), transparent: true, fog: false, depthWrite: false })
    );
    this.sunMesh.renderOrder = -2; scene.add(this.sunMesh);
    this.moonMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ map: moonTexture(4), transparent: true, fog: false, depthWrite: false })
    );
    this.moonMesh.renderOrder = -2; scene.add(this.moonMesh);
    this.moonPhase = 4; this.moonTex = Array.from({ length: 8 }, (_, i) => moonTexture(i));
    const sp = [];
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * 6.283, b = Math.acos(Math.random() * 2 - 1);
      sp.push(Math.sin(b) * Math.cos(a) * 450, Math.abs(Math.cos(b)) * 450 * (Math.random() < 0.9 ? 1 : 0.2), Math.sin(b) * Math.sin(a) * 450);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.stars.renderOrder = -3; scene.add(this.stars);
    this.cloudTex = cloudTexture();
    this.clouds = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshBasicMaterial({ map: this.cloudTex, transparent: true, opacity: 0.8, fog: false, depthWrite: false, side: THREE.DoubleSide })
    );
    this.clouds.rotation.x = -Math.PI / 2; scene.add(this.clouds);
    this.color = [0.5, 0.7, 1]; this.dayLight = 1;
  }
  update(dt, g, cam) {
    const dim = g.world.dim, f = g.dayFrac, sh = Math.sin(f * Math.PI * 2), w = g.weather;
    const day = clamp((sh + 0.14) / 0.34, 0, 1);
    const dusk = clamp(1 - Math.abs(sh) / 0.22, 0, 1) * (1 - Math.min(1, w.rain * 0.8));
    let col = mix([0.01, 0.015, 0.05], [0.47, 0.67, 1], day);
    col = mix(col, [0.95, 0.5, 0.28], dusk * 0.7);
    const gray = [0.42, 0.45, 0.5];
    col = mix(col, [gray[0] * (0.15 + day * 0.85), gray[1] * (0.15 + day * 0.85), gray[2] * (0.15 + day * 0.85)], clamp(w.rain * 0.75 + w.thunder * 0.15, 0, 0.9));
    let uDay = day * (1 - 0.3 * w.rain - 0.2 * w.thunder) + w.flash * 0.8;
    let uMin = 0.04 + day * 0.025;
    let uSky = [1 - dusk * 0.1, 1 - dusk * 0.25 - (1 - day) * 0.35, 1 - dusk * 0.5 + (1 - day) * 0.0];
    uDay = Math.max(0.085, uDay);
    const rd = g.settings.renderDistance, far0 = rd * 16 * 0.98, near0 = rd * 16 * 0.55;
    let near = near0, far = far0;
    if (dim === 'nether') { col = [0.2, 0.04, 0.03]; uDay = 0.5; uMin = 0.3; uSky = [1, 0.7, 0.6]; near = 8; far = Math.min(far0, 110); }
    else if (dim === 'end') { col = [0.07, 0.04, 0.1]; uDay = 0.62; uMin = 0.28; uSky = [0.9, 0.85, 1]; near = far0 * 0.7; far = far0 * 1.5; }
    else { far = far0 * (1 - w.rain * 0.3); near = near0 * (1 - w.rain * 0.5); }
    if (g.camUnderwater) { col = mix([0.05, 0.2, 0.45], col, 0.1); near = 0; far = 18; }
    if (g.camLava) { col = [0.85, 0.25, 0.04]; near = 0; far = 3.5; }
    const flash = w.flash; if (flash > 0) col = mix(col, [1, 1, 1], flash * 0.7);
    this.color = col; this.dayLight = uDay;
    this.r.setClearColor(new THREE.Color(col[0], col[1], col[2]));
    this.scene.background.setRGB(col[0], col[1], col[2]);
    const U = g.chunkRenderer.uniforms;
    U.uDay.value = uDay; U.uMin.value = uMin;
    U.uSky.value.setRGB(uSky[0], uSky[1], uSky[2]); U.uFog.value.setRGB(col[0], col[1], col[2]);
    U.uNear.value = near; U.uFar.value = far;
    this.near = near; this.far = far;

    const ang = f * Math.PI * 2, c = cam.position, vis = dim === 'overworld';
    this.sunMesh.visible = this.moonMesh.visible = vis && g.settings.fancy;
    this.stars.visible = (vis && g.settings.fancy && day < 0.8) || dim === 'end';
    this.clouds.visible = vis && g.settings.fancy;
    if (vis) {
      this.sunMesh.position.set(c.x + Math.cos(ang) * 380, c.y + Math.sin(ang) * 380, c.z + 80);
      this.sunMesh.lookAt(c);
      this.moonMesh.position.set(c.x - Math.cos(ang) * 380, c.y - Math.sin(ang) * 380, c.z - 80);
      this.moonMesh.lookAt(c);
      const ph = Math.floor(g.time / 1200) % 8;
      if (ph !== this.moonPhase) { this.moonPhase = ph; this.moonMesh.material.map = this.moonTex[ph]; }
      this.stars.position.copy(c); this.stars.rotation.z = ang * 0.5;
      this.stars.material.opacity = dim === 'end' ? 1 : clamp(-sh * 3, 0, 1) * (1 - w.rain * 0.7);
      this.clouds.position.set(c.x, 128, c.z); this.cloudTex.offset.x += dt * 0.0006;
      this.clouds.material.color.setRGB(0.4 + day * 0.6, 0.4 + day * 0.6, 0.45 + day * 0.55);
      this.clouds.material.opacity = (0.35 + w.rain * 0.5) * (0.3 + day * 0.7);
      this.sunMesh.material.opacity = 1 - w.rain * 0.8;
    } else if (dim === 'end') this.stars.position.copy(c);

    const k = dim === 'overworld' ? 0.25 + uDay * 0.75 : 0.85;
    this.hemi.intensity = k * 0.95;
    this.hemi.color.setRGB(uSky[0], uSky[1], uSky[2]);
    this.hemi.groundColor.setRGB(0.35 * k, 0.33 * k, 0.3 * k);
    this.sun.intensity = dim === 'overworld' ? uDay * 0.6 : 0.2;
    this.sun.position.set(c.x + Math.cos(ang) * 50, c.y + Math.max(8, Math.sin(ang) * 60), c.z + 20);
    this.sun.target.position.copy(c);
  }
}

export class Weather {
  constructor(scene) {
    this.scene = scene; this.rain = 0; this.thunder = 0; this.target = 0; this.thunderTarget = 0;
    this.timer = 600 + Math.random() * 600; this.flash = 0; this.boltT = 8; this.bolt = null;
    this.pendingThunder = []; this.snow = false;
    const N = 800; this.N = N; this.pos = new Float32Array(N * 3); this.geo = new THREE.BufferGeometry();
    this.line = new Float32Array(N * 6);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.line, 3));
    this.rainMesh = new THREE.LineSegments(this.geo, new THREE.LineBasicMaterial({ color: 0x9ab8ff, transparent: true, opacity: 0.55, fog: false }));
    this.rainMesh.frustumCulled = false; scene.add(this.rainMesh);
    const sg = new THREE.BufferGeometry(); this.snowArr = new Float32Array(N * 3);
    sg.setAttribute('position', new THREE.BufferAttribute(this.snowArr, 3));
    this.snowMesh = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, fog: false }));
    this.snowMesh.frustumCulled = false; scene.add(this.snowMesh);
    for (let i = 0; i < N; i++) {
      this.pos[i * 3] = (Math.random() - 0.5) * 30;
      this.pos[i * 3 + 1] = Math.random() * 20;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
  }
  set(type) {
    if (type === 'clear') { this.target = 0; this.thunderTarget = 0; }
    else { this.target = 1; this.thunderTarget = type === 'thunder' ? 1 : 0; }
    this.timer = 300 + Math.random() * 300;
  }
  update(dt, g) {
    const w = g.world, P = g.player;
    if (w.dim !== 'overworld') {
      this.rain = this.thunder = 0; this.rainMesh.visible = this.snowMesh.visible = false;
      g.audio.rain(0); return;
    }
    if (g.rules.doWeatherCycle) {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.target > 0) { this.set('clear'); this.timer = 700 + Math.random() * 900; }
        else { this.set(Math.random() < 0.3 ? 'thunder' : 'rain'); this.timer = 200 + Math.random() * 300; }
      }
    }
    this.rain += (this.target - this.rain) * Math.min(1, dt * 0.3);
    this.thunder += (this.thunderTarget - this.thunder) * Math.min(1, dt * 0.3);
    if (this.rain < 0.01 && this.target === 0) this.rain = 0;
    this.flash = Math.max(0, this.flash - dt * 3);
    const bio = BIOMES[w.biomeAt(Math.floor(P.pos.x), Math.floor(P.pos.z))];
    this.snow = !!(bio && bio.cold) || !!(bio && bio.k === 'taiga' && P.pos.y > 90) || P.pos.y > 100;
    const exposed = w.skyExposed(Math.floor(P.pos.x), Math.floor(P.pos.y + 1), Math.floor(P.pos.z));
    const on = this.rain > 0.05 && exposed;
    this.rainMesh.visible = on && !this.snow; this.snowMesh.visible = on && this.snow;
    g.audio.rain(exposed ? this.rain : this.rain * 0.35);
    const cx = P.pos.x, cy = P.pos.y, cz = P.pos.z, N = Math.floor(this.N * this.rain);
    if (on) {
      const sp = this.snow ? 3 : 24;
      for (let i = 0; i < this.N; i++) {
        let y = this.pos[i * 3 + 1] - sp * dt * (this.snow ? 0.6 + (i % 5) * 0.12 : 1);
        if (y < -3) { y = 17 + Math.random() * 4; this.pos[i * 3] = (Math.random() - 0.5) * 30; this.pos[i * 3 + 2] = (Math.random() - 0.5) * 30; }
        this.pos[i * 3 + 1] = y;
        const x = cx + this.pos[i * 3], yy = cy + y, z = cz + this.pos[i * 3 + 2], vis = i < N;
        if (this.snow) {
          this.snowArr[i * 3] = x + Math.sin(g.time * 2 + i) * 0.3;
          this.snowArr[i * 3 + 1] = vis ? yy : -999;
          this.snowArr[i * 3 + 2] = z;
        } else {
          this.line[i * 6] = x; this.line[i * 6 + 1] = vis ? yy : -999; this.line[i * 6 + 2] = z;
          this.line[i * 6 + 3] = x - 0.05; this.line[i * 6 + 4] = vis ? yy + 0.7 : -999; this.line[i * 6 + 5] = z;
        }
      }
      this.geo.attributes.position.needsUpdate = true;
      this.snowMesh.geometry.attributes.position.needsUpdate = true;
    }
    if (this.thunder > 0.6) {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.boltT = 6 + Math.random() * 14; this.strike(g); }
    }
    for (let i = this.pendingThunder.length - 1; i >= 0; i--) {
      this.pendingThunder[i] -= dt;
      if (this.pendingThunder[i] <= 0) { g.sound('thunder', 1); this.pendingThunder.splice(i, 1); }
    }
    if (this.bolt) {
      this.bolt.t -= dt;
      if (this.bolt.t <= 0) { this.scene.remove(this.bolt.m); this.bolt.m.geometry.dispose(); this.bolt = null; }
    }
  }
  strike(g) {
    const P = g.player, a = Math.random() * 6.28, d = 20 + Math.random() * 50;
    const x = P.pos.x + Math.cos(a) * d, z = P.pos.z + Math.sin(a) * d, gy = g.world.groundY(Math.floor(x), Math.floor(z));
    if (gy < 0) return;
    this.flash = 1; this.pendingThunder.push(Math.max(0.2, d / 80));
    const pts = []; let px = x, pz = z;
    for (let y = 140; y >= gy; y -= 10) {
      pts.push(new THREE.Vector3(px, y, pz));
      px += (Math.random() - 0.5) * 4; pz += (Math.random() - 0.5) * 4;
    }
    pts.push(new THREE.Vector3(x, gy + 1, z));
    const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8f0ff }));
    this.scene.add(m); this.bolt = { m, t: 0.25 };
    for (const mob of g.mobs.nearby(x, gy, z, 3)) g.mobs.hurt(mob, 8, { from: 'force' });
    if (Math.hypot(P.pos.x - x, P.pos.z - z) < 3) g.hurtPlayer(6, 'fire');
    g.fx.burst(x, gy + 1, z, 0xffffaa, 16);
  }
}

export class FX {
  constructor(scene, settings) {
    this.N = 900; this.i = 0; this.settings = settings;
    this.pos = new Float32Array(this.N * 3); this.col = new Float32Array(this.N * 3);
    this.vel = new Float32Array(this.N * 3); this.life = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) this.pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false }));
    this.pts.frustumCulled = false; scene.add(this.pts);
  }
  burst(x, y, z, color, n = 8, speed = 2.5) {
    if (!this.settings.particles) return;
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.N;
      this.pos[i * 3] = x + (Math.random() - 0.5) * 0.4;
      this.pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.4;
      this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
      this.vel[i * 3] = (Math.random() - 0.5) * speed;
      this.vel[i * 3 + 1] = Math.random() * speed;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * speed;
      const sh = 0.7 + Math.random() * 0.3;
      this.col[i * 3] = c.r * sh; this.col[i * 3 + 1] = c.g * sh; this.col[i * 3 + 2] = c.b * sh;
      this.life[i] = 0.5 + Math.random() * 0.7;
    }
  }
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.life[i] -= dt; this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}
