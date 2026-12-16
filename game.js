import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
{
// =====================================================================
// constants, data
// =====================================================================
const $ = id => document.getElementById(id);
const ASSET = f => (window.TAMEEM_ASSETS && window.TAMEEM_ASSETS[f]) || ('models/' + f);
const DATA = f => (window.TAMEEM_ASSETS && window.TAMEEM_ASSETS[f]) || ('data/' + f);
const G = 9.81, KT = 1.94384, FT = 3.28084;
const MOBILE = matchMedia('(pointer:coarse)').matches;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);

const GUNS = {
  g20: {name: '20 mm', muzzle: 1050, rate: 4, mag: 200, reload: 4, dmg: 9, drag: 0.0002, spread: 0.0025, model: 'bullet_20mm_tracer_in_flight.glb'},
  g20h: {name: '20 mm', muzzle: 1050, rate: 4, mag: 300, reload: 4.5, dmg: 9, drag: 0.0002, spread: 0.002, model: 'bullet_20mm_tracer_in_flight.glb'},
  g30: {name: '30 mm', muzzle: 1010, rate: 4, mag: 80, reload: 5, dmg: 22, drag: 0.00013, spread: 0.003, model: 'bullet_20mm_tracer_in_flight.glb'},
};
const MISSILES = {
  sr: {name: 'Short-range heat seeker', model: 'missile_short_range_ir.glb', range: 6000, cone: 0.52, lockT: 1.0, maxG: 34, boost: 300, burn: 3.0, life: 14, dmg: 45, nav: 4},
  mr: {name: 'Medium-range radar missile', model: 'missile_medium_range_radar.glb', range: 12000, cone: 0.30, lockT: 1.6, maxG: 24, boost: 250, burn: 5, life: 26, dmg: 55, nav: 3.5},
};
// gameplay stats: each jet is great at something and weak at something
const JETS = {
  viper: {name: 'Viper', model: 'viper.glb', eye: V3(0, 1.05, 3.5), mass: 12000, S: 28, Tmil: 76e3, Tab: 125e3, CD0: 0.022, wave: 2.4, k: 0.11, CLmax: 1.6, aLim: 0.46,
    maxG: 9.5, roll: 4.4, hp: 80, gun: 'g20', mis: 'sr', nMis: 4, flares: 8, nozzles: [[0, 0, -9.25, 0.5]],
    stats: {Speed: 0.62, Agility: 0.98, Armour: 0.35, Firepower: 0.55, Missiles: 0.6},
    pros: '<b>Best at:</b> turning dogfights, tightest turn and fastest roll. <em>Weak at:</em> armour, it goes down fast.'},
  raptor: {name: 'Raptor', model: 'raptor.glb', eye: V3(0, 0.8, 4.3), mass: 30000, S: 78, Tmil: 210e3, Tab: 300e3, CD0: 0.02, wave: 2.4, k: 0.12, CLmax: 1.5, aLim: 0.44,
    maxG: 7.5, roll: 2.6, hp: 150, gun: 'g20h', mis: 'mr', nMis: 6, flares: 10, nozzles: [[0.8, 0, -8.95, 0.5], [-0.8, 0, -8.95, 0.5]],
    stats: {Speed: 0.58, Agility: 0.45, Armour: 1.0, Firepower: 0.7, Missiles: 1.0},
    pros: '<b>Best at:</b> armour and long-range missiles, 6 radar missiles. <em>Weak at:</em> agility, slow to roll and turn.'},
  delta: {name: 'Delta', model: 'delta.glb', eye: V3(0, 0.9, 4.3), mass: 13000, S: 30, Tmil: 92e3, Tab: 150e3, CD0: 0.016, wave: 1.4, k: 0.13, CLmax: 1.1, aLim: 0.36,
    maxG: 8.5, roll: 3.8, hp: 100, gun: 'g30', mis: 'mr', nMis: 2, flares: 6, nozzles: [[0, 0, -9.35, 0.5]],
    stats: {Speed: 1.0, Agility: 0.6, Armour: 0.6, Firepower: 1.0, Missiles: 0.3},
    pros: '<b>Best at:</b> top speed, climb and a hard-hitting 30 mm cannon. <em>Weak at:</em> slow-speed turns (stalls early) and only 2 missiles.'},
};

// =====================================================================
// renderer, scene
// =====================================================================
const renderer = new THREE.WebGLRenderer({canvas: $('gl'), antialias: !MOBILE, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.25 : 2));
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const SKY = new THREE.Color(0xa9c9e6);
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 20000, 95000);
const camera = new THREE.PerspectiveCamera(62, 1, 3, 260000);
scene.add(new THREE.HemisphereLight(0xd6e8ff, 0x5a5040, 1.4));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(0.5, 1, 0.35).multiplyScalar(1000); scene.add(sun);
const hud = $('hud'), hc = hud.getContext('2d');
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const d = Math.min(devicePixelRatio, 2); hud.width = w * d; hud.height = h * d; hc.setTransform(d, 0, 0, d, 0, 0);
}
addEventListener('resize', resize); resize();
{ // sky dome
  const g = new THREE.SphereGeometry(240000, 24, 12);
  const m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {top: {value: new THREE.Color(0x3f7fc4)}, hor: {value: SKY}},
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor;varying vec3 p;void main(){gl_FragColor=vec4(mix(hor,top,pow(clamp(p.y,0.,1.),.55)),1.);}'});
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky;
}

// =====================================================================
// loading
// =====================================================================
const loader = new GLTFLoader();
const models = {};
function loadGLB(f) { return new Promise((ok, no) => loader.load(ASSET(f), g => { models[f] = g.scene; ok(g.scene); }, undefined, no)); }
async function loadImage(f) {
  const b = await (await fetch(DATA(f))).blob();
  const bmp = await createImageBitmap(b, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(bmp, 0, 0);
  return x.getImageData(0, 0, bmp.width, bmp.height);
}

// =====================================================================
// world: terrain, water, barriers, settlements
// =====================================================================
let W = null; // world json
let N = 0, L = 0, HM = null, BIO = null;
function hAt(x, z) {
  const fx = clamp((x / L + 0.5) * (N - 1), 0, N - 1.001), fz = clamp((z / L + 0.5) * (N - 1), 0, N - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  return lerp(lerp(HM[k], HM[k + 1], u), lerp(HM[k + N], HM[k + N + 1], u), v);
}
function bioAt(x, z) {
  const i = clamp(Math.round((x / L + 0.5) * (N - 1)), 0, N - 1), j = clamp(Math.round((z / L + 0.5) * (N - 1)), 0, N - 1);
  const k = (j * N + i) * 4; return {b: BIO[k] / 40 | 0, wet: BIO[k + 1] > 128, slope: BIO[k + 2] / 255};
}
const groundAt = (x, z) => Math.max(hAt(x, z), 0);

async function buildWorld() {
  W = await (await fetch(DATA('world.json'))).json();
  const [hImg, cImg, bImg] = await Promise.all([loadImage('height.png'), loadImage('color.png'), loadImage('biome.png')]);
  N = W.grid; L = W.size;
  HM = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) HM[k] = (hImg.data[k * 4] * 256 + hImg.data[k * 4 + 1]) * W.heightScale + W.heightOffset;
  BIO = bImg.data;
  // terrain mesh (half resolution on phones)
  const step = MOBILE ? 2 : 1, n = Math.floor((N - 1) / step) + 1;
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const gi = i * step, gj = j * step, k = j * n + i, s = gj * N + gi;
    pos[k * 3] = (gi / (N - 1) - 0.5) * L; pos[k * 3 + 1] = HM[s]; pos[k * 3 + 2] = (gj / (N - 1) - 0.5) * L;
    col[k * 3] = lin(cImg.data[s * 4]); col[k * 3 + 1] = lin(cImg.data[s * 4 + 1]); col[k * 3 + 2] = lin(cImg.data[s * 4 + 2]);
  }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6); let p = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  const terrain = new THREE.Mesh(g, new THREE.MeshLambertMaterial({vertexColors: true, flatShading: true}));
  scene.add(terrain);
  // ocean
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(L * 3, L * 3), new THREE.MeshStandardMaterial({color: 0x2d6e9e, roughness: 0.18, metalness: 0.1}));
  ocean.rotation.x = -Math.PI / 2; scene.add(ocean);
  // lakes: grid cells under the lake level near each lake
  const cell = L / (N - 1), lv = [], lf = [];
  for (const lk of W.lakes) {
    const r = Math.ceil(lk.R * 1.5 / cell), ci = Math.round((lk.x / L + 0.5) * (N - 1)), cj = Math.round((lk.z / L + 0.5) * (N - 1));
    for (let j = cj - r; j < cj + r; j++) for (let i = ci - r; i < ci + r; i++) {
      if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) continue;
      const m = Math.min(HM[j * N + i], HM[j * N + i + 1], HM[(j + 1) * N + i], HM[(j + 1) * N + i + 1]);
      const x0 = (i / (N - 1) - 0.5) * L, z0 = (j / (N - 1) - 0.5) * L;
      if (m >= lk.level || Math.hypot(x0 - lk.x, z0 - lk.z) > lk.R * 1.4) continue;
      const b = lv.length / 3;
      lv.push(x0, lk.level, z0, x0 + cell, lk.level, z0, x0, lk.level, z0 + cell, x0 + cell, lk.level, z0 + cell);
      lf.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  // rivers: ribbons
  for (const rv of W.rivers) {
    const pts = rv.pts.filter(q => !W.lakes.some(lk => Math.hypot(q[0] - lk.x, q[2] - lk.z) < lk.R * 0.7) && q[1] > -0.5);
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const b0 = lv.length / 3;
        for (let i = 0; i < run.length; i++) {
          const a = run[Math.max(0, i - 1)], c = run[Math.min(run.length - 1, i + 1)], q = run[i];
          let dx = c[0] - a[0], dz = c[2] - a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          lv.push(q[0] - dz * q[3] / 2, q[1], q[2] + dx * q[3] / 2, q[0] + dz * q[3] / 2, q[1], q[2] - dx * q[3] / 2);
        }
        for (let i = 0; i < run.length - 1; i++) { const a = b0 + i * 2; lf.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      run = [];
    };
    for (let i = 0; i < pts.length; i++) { if (i && Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]) > 800) flush(); run.push(pts[i]); }
    flush();
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3)); wg.setIndex(lf); wg.computeVertexNormals();
  scene.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({color: 0x2f7ba8, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide})));
  // barriers at the map edge
  const bm = new THREE.ShaderMaterial({transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
    uniforms: {t: {value: 0}},
    vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);d=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'uniform float t;varying vec2 u;varying float d;void main(){float g=step(.97,fract(u.x*160.))+step(.97,fract(u.y*12.-t*.2));float a=(.10+.5*g)*(1.-u.y*.7)*smoothstep(12000.,3000.,d);if(a<.01)discard;gl_FragColor=vec4(1.,.35,.2,a);}'});
  scene.userData.barrierMat = bm;
  for (let s = 0; s < 4; s++) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(L, 16000), bm);
    wall.position.y = 8000 - 300;
    const a = s * Math.PI / 2; wall.rotation.y = a; wall.position.x = Math.sin(a) * L / 2; wall.position.z = Math.cos(a) * L / 2;
    scene.add(wall);
  }
}

// ---------- settlements (seeded per room so everyone sees the same world) ----------
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const PROPS = ['skyscraper', 'office_block', 'house', 'desert_house', 'warehouse', 'hangar', 'control_tower', 'fuel_tank',
  'tree_pine', 'tree_broadleaf', 'tree_palm', 'tree_dead_swamp', 'rock'];
let propGroup = null;
const colliders = new Map(); // grid cell -> [{x,z,r,h}]
function addCollider(x, z, r, h) {
  const k = Math.floor(x / 2000) + ',' + Math.floor(z / 2000);
  if (!colliders.has(k)) colliders.set(k, []);
  colliders.get(k).push({x, z, r, h});
}
function hitBuilding(p) {
  const list = colliders.get(Math.floor(p.x / 2000) + ',' + Math.floor(p.z / 2000));
  if (!list) return false;
  for (const c of list) if (p.y < c.h && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < c.r * c.r) return true;
  return false;
}
function buildSettlements(seedStr) {
  if (propGroup) scene.remove(propGroup);
  colliders.clear();
  propGroup = new THREE.Group(); scene.add(propGroup);
  const R = mulberry(hashStr(seedStr)), r = (a, b) => a + R() * (b - a);
  const place = Object.fromEntries(PROPS.map(p => [p, []]));
  const size = {}; // footprint radius and height for colliders
  for (const p of PROPS) { const b = new THREE.Box3().setFromObject(models[p + '.glb']); const s = b.getSize(V3()); size[p] = {r: Math.max(s.x, s.z) / 2, h: s.y}; }
  const put = (p, x, z, s = 1, rot = R() * Math.PI * 2, collide = true) => {
    const y = hAt(x, z) - 1;
    if (y < 1) return false;
    place[p].push([x, y, z, rot, s]);
    if (collide) addCollider(x, z, size[p].r * s * 0.9, y + size[p].h * s);
    return true;
  };
  const okLand = (x, z) => { const b = bioAt(x, z); return hAt(x, z) > 3 && !b.wet && b.slope < 0.28 && Math.abs(x) < L / 2 - 3000 && Math.abs(z) < L / 2 - 3000; };
  const towns = [];
  // fixed sites keep their role, but their layout is random each room
  for (const [k, s] of Object.entries(W.sites)) towns.push({x: s.x, z: s.z, R: s.radius_m, kind: k === 'port_city' ? 'city' : k === 'airbase' ? 'airbase' : k === 'desert_town' ? 'desert' : k === 'mountain_village' ? 'village' : 'town'});
  // random extra settlements
  let tries = 0;
  while (towns.length < 16 && tries++ < 4000) {
    const x = r(-L / 2 + 6000, L / 2 - 6000), z = r(-L / 2 + 6000, L / 2 - 6000);
    if (!okLand(x, z) || towns.some(t => Math.hypot(t.x - x, t.z - z) < 14000)) continue;
    const b = bioAt(x, z).b, h = hAt(x, z);
    const kind = b === 2 ? 'desert' : (b === 3 || h > 700) ? 'village' : R() < 0.3 ? 'city' : 'town';
    towns.push({x, z, R: kind === 'city' ? 2600 : kind === 'village' ? 700 : 1300, kind});
  }
  for (const t of towns) {
    if (t.kind === 'airbase') continue;
    const n = {city: 900, town: 180, village: 50, desert: 110}[t.kind];
    for (let i = 0, made = 0; i < n * 4 && made < n; i++) {
      const rr = t.R * 0.8 * Math.sqrt(R()), a = R() * Math.PI * 2, x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr;
      if (!okLand(x, z)) continue;
      const q = rr / t.R, rot = Math.floor(R() * 4) * Math.PI / 2;
      let p;
      if (t.kind === 'desert') p = R() < 0.9 ? 'desert_house' : 'warehouse';
      else if (t.kind === 'village') p = 'house';
      else if (t.kind === 'city') p = q < 0.25 ? (R() < 0.6 ? 'skyscraper' : 'office_block') : q < 0.5 ? (R() < 0.7 ? 'office_block' : 'warehouse') : 'house';
      else p = q < 0.2 && R() < 0.5 ? 'office_block' : R() < 0.1 ? 'warehouse' : 'house';
      const s = p === 'skyscraper' ? r(0.5, 1.1) * (1.2 - q * 1.5) : r(0.85, 1.2);
      if (put(p, x, z, Math.max(0.4, s), rot)) made++;
    }
    // trees in and around town
    const tk = t.kind === 'desert' ? 'tree_palm' : t.kind === 'village' ? 'tree_pine' : 'tree_broadleaf';
    for (let i = 0; i < (t.kind === 'city' ? 120 : 50); i++) {
      const rr = t.R * r(0.3, 1.2), a = R() * Math.PI * 2, x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr;
      if (okLand(x, z)) put(tk, x, z, r(0.8, 1.3), undefined, false);
    }
    for (let i = 0; i < 12; i++) { const a = R() * 6.28, rr = t.R * r(0.9, 1.5), x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr; if (okLand(x, z)) put('rock', x, z, r(0.6, 2), undefined, false); }
  }
  // airbase: runway is in the world data area, hangars etc. placed beside it
  const ab = W.sites.airbase;
  if (ab) {
    const gy = hAt(ab.x, ab.z);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(3600, 1, 50), new THREE.MeshLambertMaterial({color: 0x3b3e42}));
    rw.position.set(ab.x, gy + 0.6, ab.z); propGroup.add(rw);
    const ap = new THREE.Mesh(new THREE.BoxGeometry(1400, 1, 320), new THREE.MeshLambertMaterial({color: 0x8e9196}));
    ap.position.set(ab.x, gy + 0.5, ab.z - 560); propGroup.add(ap);
    const nh = 4 + Math.floor(R() * 5);
    for (let k = 0; k < nh; k++) { place.hangar.push([ab.x - 550 + k * 200, gy, ab.z - 820, Math.PI, 1]); addCollider(ab.x - 550 + k * 200, ab.z - 820, 40, gy + 22); }
    place.control_tower.push([ab.x + 750, gy, ab.z - 600, R() * 6.28, 1]); addCollider(ab.x + 750, ab.z - 600, 10, gy + 44);
    for (let k = 0; k < 4; k++) put('fuel_tank', ab.x + 900 + (k % 2) * 30, ab.z - 820 - (k >> 1) * 30, 1, 0);
  }
  // wild vegetation by biome
  const nTrees = MOBILE ? 3500 : 9000;
  for (let i = 0, made = 0; i < nTrees * 6 && made < nTrees; i++) {
    const x = r(-L / 2, L / 2), z = r(-L / 2, L / 2), h = hAt(x, z), b = bioAt(x, z);
    if (h < 2 || b.wet || b.slope > 0.6) continue;
    let p = null;
    if (b.b === 1) p = R() < 0.7 ? 'tree_broadleaf' : 'tree_pine';
    else if (b.b === 3 || (h > 350 && h < 1900)) p = h < 1900 ? 'tree_pine' : null;
    else if (b.b === 4) p = 'tree_dead_swamp';
    else if (b.b === 2) p = R() < 0.03 ? 'tree_palm' : null;
    else if (h < 12) p = R() < 0.5 ? 'tree_palm' : null;
    else p = R() < 0.25 ? 'tree_broadleaf' : null;
    if (p) { place[p].push([x, h - 1, z, R() * 6.28, r(0.8, 1.4)]); made++; }
  }
  for (let i = 0, made = 0; i < 6000 && made < (MOBILE ? 300 : 700); i++) {
    const x = r(-L / 2, L / 2), z = r(-L / 2, L / 2), h = hAt(x, z), b = bioAt(x, z);
    if (h > 2 && (b.b === 2 || b.b === 3) && !b.wet) { place.rock.push([x, h - 1, z, R() * 6.28, r(0.8, 3)]); made++; }
  }
  // build instanced meshes
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V3(), ps = V3();
  for (const p of PROPS) {
    const list = place[p]; if (!list.length) continue;
    models[p + '.glb'].traverse(o => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, list.length);
      list.forEach((v, i) => { e.set(0, v[3], 0); q.setFromEuler(e); sc.setScalar(v[4]); ps.set(v[0], v[1], v[2]); im.setMatrixAt(i, m4.compose(ps, q, sc)); });
      im.frustumCulled = false; propGroup.add(im);
    });
  }
  return towns.length;
}

// =====================================================================
// particles (smoke, fire, explosions, flares)
// =====================================================================
class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 3);
    this.s = new Float32Array(max); this.a = new Float32Array(max); this.life = new Float32Array(max); this.age = new Float32Array(max); this.grow = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.s, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1));
    this.mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {scale: {value: 500}},
      vertexShader: 'attribute float size;attribute float alpha;attribute vec3 color;varying vec3 vc;varying float va;uniform float scale;void main(){vc=color;va=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*scale/-mv.z,1.,256.);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'varying vec3 vc;varying float va;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;gl_FragColor=vec4(vc,va*(1.-r*4.));}'});
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts); this.g = g;
  }
  emit(pos, vel, color, size, life, grow = 1) {
    let i = this.n < this.max ? this.n++ : (Math.random() * this.max) | 0;
    this.p[i * 3] = pos.x; this.p[i * 3 + 1] = pos.y; this.p[i * 3 + 2] = pos.z;
    this.v[i * 3] = vel.x; this.v[i * 3 + 1] = vel.y; this.v[i * 3 + 2] = vel.z;
    this.c[i * 3] = color.r; this.c[i * 3 + 1] = color.g; this.c[i * 3 + 2] = color.b;
    this.s[i] = size; this.a[i] = 1; this.life[i] = life; this.age[i] = 0; this.grow[i] = grow;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { // swap remove
        const j = --this.n;
        for (const arr of [this.p, this.v, this.c]) { arr[i * 3] = arr[j * 3]; arr[i * 3 + 1] = arr[j * 3 + 1]; arr[i * 3 + 2] = arr[j * 3 + 2]; }
        for (const arr of [this.s, this.a, this.life, this.age, this.grow]) arr[i] = arr[j];
        i--; continue;
      }
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const k = Math.exp(-1.5 * dt); this.v[i * 3] *= k; this.v[i * 3 + 1] = this.v[i * 3 + 1] * k + 1.5 * dt; this.v[i * 3 + 2] *= k;
      this.s[i] += this.grow[i] * dt; this.a[i] = 1 - this.age[i] / this.life[i];
    }
    this.g.setDrawRange(0, this.n);
    for (const k of ['position', 'color', 'size', 'alpha']) this.g.attributes[k].needsUpdate = true;
    this.mat.uniforms.scale.value = innerHeight * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  }
}
let smoke, fire;
const C_SPARK = new THREE.Color(1, 0.9, 0.6), C_MUZ = new THREE.Color(1, 0.75, 0.35), C_SMOKE = new THREE.Color(0.55, 0.55, 0.55), C_DARK = new THREE.Color(0.12, 0.11, 0.1), C_FIRE = new THREE.Color(1, 0.45, 0.1), C_FLARE = new THREE.Color(1, 0.85, 0.5), C_DUST = new THREE.Color(0.55, 0.48, 0.38);
function explosion(p, big = 1, sound = true) {
  for (let i = 0; i < 40 * big; i++) fire.emit(p, V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(60 * big), C_FIRE, 18 * big, rnd(0.5, 1.4), 30 * big);
  for (let i = 0; i < 30 * big; i++) smoke.emit(p, V3(rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1)).multiplyScalar(30 * big), C_DARK, 25 * big, rnd(2, 5), 15 * big);
  if (sound) sfx.boom(big, p);
}

// =====================================================================
// sound: everything is synthesised with WebAudio, no sound files
// =====================================================================
const sfx = {
  ctx: null, master: null, muted: false, white: null, brown: null,
  init() {
    try {
      if (!this.ctx) {
        const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5;
        this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(comp).connect(c.destination);
        this.meter = c.createAnalyser(); this.meter.fftSize = 1024; comp.connect(this.meter);
        const len = c.sampleRate * 2;
        this.white = c.createBuffer(1, len, c.sampleRate); this.brown = c.createBuffer(1, len, c.sampleRate);
        const w = this.white.getChannelData(0), br = this.brown.getChannelData(0); let last = 0;
        for (let i = 0; i < len; i++) { w[i] = Math.random() * 2 - 1; last = (last + 0.02 * w[i]) / 1.02; br[i] = last * 3.5; }
        this.mine = this.voice(true); this.other = this.voice(false); this.rocket = this.rocketVoice();
      }
      this.ctx.resume();
    } catch (e) { this.ctx = null; }
  },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); },
  loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 1.5); return s; },
  // a jet engine: low rumble, roaring hiss, turbine whine, and wind for your own jet
  voice(mine) {
    const c = this.ctx, v = {out: c.createGain()}; v.out.gain.value = 0; v.out.connect(this.master);
    v.rumF = c.createBiquadFilter(); v.rumF.type = 'lowpass'; v.rumF.frequency.value = 160; v.rumG = c.createGain();
    this.loop(this.brown).connect(v.rumF).connect(v.rumG).connect(v.out);
    v.roarF = c.createBiquadFilter(); v.roarF.type = 'bandpass'; v.roarF.Q.value = 0.7; v.roarF.frequency.value = 500; v.roarG = c.createGain();
    this.loop(this.white).connect(v.roarF).connect(v.roarG).connect(v.out);
    v.osc = c.createOscillator(); v.osc.type = 'sawtooth'; v.osc.frequency.value = 300; v.whF = c.createBiquadFilter(); v.whF.type = 'lowpass'; v.whF.frequency.value = 1400; v.whG = c.createGain(); v.whG.gain.value = 0;
    v.osc.connect(v.whF).connect(v.whG).connect(v.out); v.osc.start();
    v.osc2 = c.createOscillator(); v.osc2.type = 'triangle'; v.osc2.frequency.value = 1900; v.wh2G = c.createGain(); v.wh2G.gain.value = 0;
    v.osc2.connect(v.wh2G).connect(v.out); v.osc2.start();
    if (mine) {
      v.windF = c.createBiquadFilter(); v.windF.type = 'bandpass'; v.windF.Q.value = 0.5; v.windG = c.createGain(); v.windG.gain.value = 0;
      this.loop(this.white).connect(v.windF).connect(v.windG).connect(this.master);
    }
    return v;
  },
  rocketVoice() {
    const c = this.ctx, v = {out: c.createGain()}; v.out.gain.value = 0; v.out.connect(this.master);
    v.f = c.createBiquadFilter(); v.f.type = 'bandpass'; v.f.Q.value = 0.6; v.f.frequency.value = 1600;
    this.loop(this.white).connect(v.f).connect(v.out);
    const r = c.createBiquadFilter(); r.type = 'lowpass'; r.frequency.value = 220; const rg = c.createGain(); rg.gain.value = 0.9;
    this.loop(this.brown).connect(r).connect(rg).connect(v.out);
    return v;
  },
  set(param, val, tc = 0.08) { param.setTargetAtTime(val, this.ctx.currentTime, tc); },
  // thr 0..1.2 (above 1 is afterburner), level 0..1, pitch multiplier for the Doppler shift
  engine(v, thr, level, pitch = 1, inside = false, speed = 0) {
    const ab = Math.max(thr - 1, 0) * 5, t = Math.min(thr, 1);
    const muff = inside ? 0.55 : 1;
    this.set(v.out.gain, level);
    this.set(v.rumG.gain, (0.35 + 0.5 * t + 0.9 * ab) * (inside ? 1.2 : 1));
    this.set(v.rumF.frequency, (110 + 120 * t + 120 * ab) * pitch);
    this.set(v.roarG.gain, (0.05 + 0.22 * t * t + 0.35 * ab) * muff);
    this.set(v.roarF.frequency, (350 + 700 * t + 500 * ab) * pitch * (inside ? 0.6 : 1));
    this.set(v.osc.frequency, (180 + 260 * t) * pitch, 0.4);
    this.set(v.whG.gain, (0.012 + 0.02 * t) * muff);
    this.set(v.osc2.frequency, (1500 + 1400 * t) * pitch, 0.5);
    this.set(v.wh2G.gain, (0.004 + 0.006 * t) * muff);
    if (v.windG) {
      const s = Math.min(speed / 320, 1.6);
      this.set(v.windG.gain, level ? 0.05 * s * s * (inside ? 0.6 : 1) : 0);
      this.set(v.windF.frequency, 500 + 900 * s);
    }
  },
  // per-frame: your engine, the closest other jet (with Doppler), and the closest burning rocket
  frame(me, others, rockets, camPos, inside) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!me || !playing) { for (const v of [this.mine, this.other, this.rocket]) this.set(v.out.gain, 0, 0.2); if (this.mine.windG) this.set(this.mine.windG.gain, 0, 0.2); return; }
    const alive = me.state === 'alive';
    this.engine(this.mine, alive ? me.ctrl.throttle : 0, me.state === 'dead' ? 0 : alive ? (inside ? 0.85 : 0.6) : 0.25, 1, inside, me.state === 'dead' ? 0 : me.vel.length());
    let best = null, bd = 1e9;
    for (const p of others) { if (p.state === 'dead') continue; const d = p.pos.distanceTo(camPos); if (d < bd) { bd = d; best = p; } }
    if (best && bd < 3500) {
      const dir = best.pos.clone().sub(camPos).normalize();
      const vr = best.vel.clone().sub(me.vel).dot(dir);   // + means moving away
      const pitch = clamp(340 / (340 + vr), 0.6, 1.7);
      const lvl = 0.9 * Math.pow(clamp(1 - bd / 3500, 0, 1), 2) * (inside ? 0.6 : 1);
      this.engine(this.other, best.state === 'alive' ? best.ctrl.throttle : 0.4, lvl, pitch);
    } else this.set(this.other.out.gain, 0, 0.2);
    let rd = 1e9;
    for (const m of rockets) { const d = m.p.distanceTo(camPos); if (d < rd) rd = d; }
    this.set(this.rocket.out.gain, rd < 2500 ? 0.35 * Math.pow(1 - rd / 2500, 2) : 0, 0.05);
  },
  // one-shot helpers
  burst(buf, d, filt, f, q, v, when = 0, sweepTo = 0) {
    const c = this.ctx, t = c.currentTime + when, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; fl.type = filt; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweepTo) fl.frequency.exponentialRampToValueAtTime(sweepTo, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl).connect(g).connect(this.master); s.start(t, Math.random() * 1.2, d + 0.05);
  },
  thump(f0, f1, d, v, when = 0, type = 'sine') {
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + d + 0.05);
  },
  tone(f, d, type = 'square', v = 0.05) { if (this.ctx) this.thump(f, f, d, v, 0, type); },
  noise(d, v, f = 800) { if (this.ctx) this.burst(this.white, d, 'lowpass', f, 0.7, v); },
  // how loud a sound at p is, and how late it arrives (sound travels 340 m/s)
  far(p, range) { if (!p || !me) return [1, 0]; const d = p.distanceTo(camera.position); return [d > range ? 0 : 1 / (1 + d / 250), Math.min(d / 340, 2.5)]; },
  gun(heavy = false, p = null) {
    if (!this.ctx) return; const [v, w] = this.far(p, 3000); if (v < 0.01) return;
    this.burst(this.white, heavy ? 0.16 : 0.1, 'highpass', heavy ? 500 : 900, 0.7, 0.55 * v, w);
    this.burst(this.white, heavy ? 0.22 : 0.14, 'bandpass', heavy ? 700 : 1300, 1.2, 0.5 * v, w, heavy ? 250 : 400);
    this.thump(heavy ? 120 : 170, 45, heavy ? 0.18 : 0.11, (heavy ? 0.9 : 0.6) * v, w);
  },
  launch(p = null) {
    if (!this.ctx) return; const [v, w] = this.far(p, 4000); if (v < 0.01) return;
    this.thump(90, 40, 0.3, 0.7 * v, w);
    this.burst(this.white, 0.9, 'bandpass', 300, 0.8, 0.8 * v, w, 2600);   // whoosh
    this.burst(this.brown, 1.2, 'lowpass', 400, 0.7, 0.9 * v, w + 0.05);
  },
  boom(big = 1, p = null) {
    if (!this.ctx) return; const [v0, w] = this.far(p, 15000); const v = Math.max(v0, p ? 0.02 : 1) * Math.min(big, 1.8); if (v < 0.01) return;
    this.burst(this.white, 0.25, 'lowpass', 3000, 0.7, 0.9 * v, w, 400);         // crack
    this.thump(70, 22, 1.4, 1.2 * v, w);                                            // low thud
    this.burst(this.brown, 2.8 * Math.min(big, 1.5), 'lowpass', 600, 0.7, 1.6 * v, w, 60);  // long rumble
    for (let k = 0; k < 5; k++) this.burst(this.white, 0.12, 'bandpass', 600 + Math.random() * 1800, 2, 0.25 * v, w + 0.15 + Math.random() * 0.8);  // debris crackle
  },
  crash(p = null) {
    if (!this.ctx) return; this.boom(1.8, p); const [v, w] = this.far(p, 15000);
    for (let k = 0; k < 8; k++) this.burst(this.white, 0.18, 'bandpass', 900 + Math.random() * 2500, 4, 0.35 * Math.max(v, 0.05), w + Math.random() * 0.5);  // metal tearing
  },
  hitConfirm() { if (this.ctx) this.thump(2200, 1600, 0.06, 0.08, 0, 'triangle'); },
  hurt() { if (!this.ctx) return; this.thump(140, 60, 0.18, 0.6); this.burst(this.white, 0.12, 'bandpass', 1800, 3, 0.4); },
};
document.addEventListener('visibilitychange', () => { if (!sfx.ctx) return; if (document.hidden) sfx.ctx.suspend(); else if (playing) sfx.ctx.resume(); });
// browsers only let sound start from a click or key press, so try again on every one until it runs
const unlockAudio = () => { if (!sfx.ctx || sfx.ctx.state !== 'running') sfx.init(); if (sfx.ctx && sfx.ctx.state === 'running') sndLabel(); };
for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown', 'click']) addEventListener(ev, unlockAudio, {capture: true, passive: true});
function sndLabel() {
  const b = $('bSnd'); if (!b) return;
  const blocked = sfx.ctx && sfx.ctx.state !== 'running';
  b.textContent = sfx.muted ? 'Muted' : blocked ? 'No sound' : 'Sound';
  b.setAttribute('aria-pressed', String(!sfx.muted));
}
function toggleSound() { sfx.init(); sfx.setMuted(!sfx.muted); try { localStorage.setItem('tameem-mute', sfx.muted ? '1' : '0'); } catch (e) {} sndLabel(); if (!sfx.muted) sfx.tone(880, 0.12, 'sine', 0.08); }
try { sfx.muted = localStorage.getItem('tameem-mute') === '1'; } catch (e) {}

// =====================================================================
// planes
// =====================================================================
const tmpQ = new THREE.Quaternion(), tmpV = V3(), tmpV2 = V3(), AX = V3(1, 0, 0), AY = V3(0, 1, 0), AZ = V3(0, 0, 1);
let nextId = 1;
class Plane {
  constructor(type, opts = {}) {
    this.id = opts.id || ('p' + nextId++); this.type = type; this.spec = JETS[type];
    this.name = opts.name || this.spec.name; this.kind = opts.kind || 'local'; // local | bot | remote
    this.obj = models[this.spec.model].clone(true);
    this.flames = [];
    for (const [x, y, z, r] of this.spec.nozzles) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(r * 0.9, 4, 10, 1, true), new THREE.MeshBasicMaterial({color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false}));
      f.rotation.x = -Math.PI / 2; f.position.set(x, y, z - 2); this.obj.add(f); this.flames.push(f);
    }
    scene.add(this.obj);
    this.pos = V3(); this.vel = V3(); this.q = new THREE.Quaternion();
    this.ctrl = {pitch: 0, roll: 0, yaw: 0, throttle: 0.85, fire: false};
    this.kills = 0; this.deaths = 0;
    this.reset(opts.spawn);
  }
  reset(sp) {
    const s = this.spec;
    this.hp = s.hp; this.ammo = GUNS[s.gun].mag; this.reloadT = 0; this.gunT = 0; this.missiles = s.nMis; this.flares = s.flares; this.flareT = 0;
    this.state = 'alive'; this.deadT = 0; this.lastHitBy = null; this.gload = 1; this.lock = null; this.lockT = 0; this.locked = false; this.misT = 0;
    this.obj.visible = true;
    if (sp) { this.pos.copy(sp.pos); this.vel.copy(sp.vel); this.q.copy(sp.q); this.ctrl.throttle = 0.85; }
    this.syncObj();
  }
  get fwd() { return AZ.clone().applyQuaternion(this.q); }
  get up() { return AY.clone().applyQuaternion(this.q); }
  syncObj() { this.obj.position.copy(this.pos); this.obj.quaternion.copy(this.q); }
  physics(dt) {
    const s = this.spec, c = this.ctrl, alive = this.state === 'alive';
    const h = this.pos.y, rho = 1.225 * Math.exp(-Math.max(h, 0) / 8500);
    const V = Math.max(this.vel.length(), 1), vh = this.vel.clone().divideScalar(V);
    const a = clamp(340 - 0.004 * h, 295, 340), M = V / a, qbar = 0.5 * rho * V * V;
    const auth = clamp(qbar / (0.5 * 1.225 * 140 * 140), 0.06, 1);
    const qi = this.q.clone().invert(), vb = this.vel.clone().applyQuaternion(qi);
    const alpha = Math.atan2(-vb.y, vb.z), beta = Math.atan2(vb.x, vb.z);
    const aStall = s.CLmax / 4;
    let CL = 4 * alpha;
    if (Math.abs(alpha) > aStall) CL = Math.sign(alpha) * s.CLmax * clamp(1 - (Math.abs(alpha) - aStall) * 2.2, 0.25, 1);
    const gMax = alive ? s.maxG : 3;
    CL = clamp(CL, -3 * s.mass * G / (qbar * s.S + 1), gMax * s.mass * G / (qbar * s.S + 1));
    const U = this.up, F = this.fwd;
    const liftDir = U.clone().addScaledVector(vh, -U.dot(vh)).normalize();
    const R = F.clone().cross(U);
    const lift = qbar * s.S * CL;
    const wave = 1 + (s.wave - 1) * clamp((M - 0.88) / 0.3, 0, 1);
    const drag = qbar * s.S * (s.CD0 * wave + s.k * CL * CL + 0.5 * beta * beta);
    const thr = alive ? (c.throttle <= 1 ? c.throttle * s.Tmil : s.Tmil + (s.Tab - s.Tmil) * (c.throttle - 1) * 5) * Math.pow(rho / 1.225, 0.75) : 0;
    const side = -qbar * s.S * 0.6 * beta;
    const acc = V3(0, -G, 0)
      .addScaledVector(F, thr / s.mass).addScaledVector(liftDir, lift / s.mass)
      .addScaledVector(vh, -drag / s.mass).addScaledVector(R, -side / s.mass);
    this.gload = lift / (s.mass * G);
    const vOld = vh.clone();
    this.vel.addScaledVector(acc, dt);
    this.pos.addScaledVector(this.vel, dt);
    // orientation follows the flight path, plus the flight computer pulls the commanded angle of attack
    tmpQ.setFromUnitVectors(vOld, this.vel.clone().normalize()); this.q.premultiply(tmpQ);
    // fly-by-wire: neutral stick holds 1 G, full back stick pulls max G (limited by angle of attack)
    const nCmd = c.pitch >= 0 ? 1 + c.pitch * (gMax - 1) : 1 + c.pitch * 4;
    const aCmd = clamp(nCmd * s.mass * G / (qbar * s.S * 4 + 1), -0.2, s.aLim);
    const kA = 2.5 + 5 * auth;
    const dp = clamp((aCmd - alpha) * kA, -1.2, 1.2) * dt;
    const dy = clamp((beta - c.yaw * 0.06) * (2 + 3 * auth), -0.6, 0.6) * dt;
    const dr = c.roll * s.roll * clamp(auth * 1.4, 0.1, 1) * dt;
    this.q.multiply(tmpQ.setFromAxisAngle(AX, -dp)).multiply(tmpQ.setFromAxisAngle(AY, dy)).multiply(tmpQ.setFromAxisAngle(AZ, dr)).normalize();
    // map barriers: push back and turn
    const lim = L / 2 - 200;
    for (const k of ['x', 'z']) if (Math.abs(this.pos[k]) > lim) { this.pos[k] = Math.sign(this.pos[k]) * lim; if (this.vel[k] * Math.sign(this.pos[k]) > 0) this.vel[k] *= -0.6; }
    if (this.pos.y > 15700) { this.pos.y = 15700; if (this.vel.y > 0) this.vel.y *= -0.5; }
  }
}

// =====================================================================
// game state
// =====================================================================
let me = null, playing = false, camMode = 0, timeNow = 0;
const bots = [], remotes = new Map(); // peer -> Plane
const bullets = []; // {p, v, life, owner, dmg, drag, real}
const missiles = []; // {p, v, t, owner, target, spec, mesh, real, id}
let tracerMeshes = [], misMeshes = {};
const feed = [];
let selected = 'viper', roomCode = '', room = null, lobby = null, netPeer = null;
const hitsOut = []; let hitSeq = 0; const seenHits = new Map(); let lastSend = 0, flareSeq = 0;
const remoteMissiles = new Map(); // key -> {mesh,...}
let killedBy = null;

function spawnPoint() {
  const a = Math.random() * Math.PI * 2, r = rnd(15000, 45000);
  const pos = V3(Math.cos(a) * r, 0, Math.sin(a) * r);
  pos.y = Math.max(groundAt(pos.x, pos.z), 300) + rnd(2500, 4000);
  const dir = V3(-pos.x, 0, -pos.z).normalize().applyAxisAngle(AY, rnd(-0.5, 0.5));
  const q = new THREE.Quaternion().setFromUnitVectors(AZ, dir);
  return {pos, vel: dir.clone().multiplyScalar(230), q};
}
function addFeed(t) { feed.unshift({t, at: performance.now()}); feed.length = Math.min(feed.length, 5); renderFeed(); }
function renderFeed() { const el = $('feed'); el.replaceChildren(...feed.map(f => { const d = document.createElement('div'); d.textContent = f.t; const w = document.createElement('div'); w.append(d); return w; })); }

function allTargets(exclude) {
  const out = [];
  if (me && me !== exclude && me.state === 'alive') out.push(me);
  for (const b of bots) if (b !== exclude && b.state === 'alive') out.push(b);
  for (const r of remotes.values()) if (r !== exclude && r.state === 'alive') out.push(r);
  return out;
}

// ---------- tracers: a glowing head plus a camera-facing streak, sized so they stay a few pixels wide at any range ----------
const TR_MAX = 900;
const tracer = (() => {
  const head = new THREE.BufferGeometry();
  head.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR_MAX * 3), 3));
  head.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TR_MAX * 3), 3));
  head.setAttribute('size', new THREE.BufferAttribute(new Float32Array(TR_MAX), 1));
  const headMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {scale: {value: 500}},
    vertexShader: 'attribute vec3 color;attribute float size;varying vec3 vc;uniform float scale;void main(){vc=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*scale/-mv.z,13.,90.);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec3 vc;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float g=pow(1.-r,2.2);float core=smoothstep(.35,.0,r);gl_FragColor=vec4(vc*g*1.4+vec3(core),1.);}'});
  const pts = new THREE.Points(head, headMat); pts.frustumCulled = false; pts.renderOrder = 5;
  const st = new THREE.BufferGeometry();
  st.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR_MAX * 12), 3));
  st.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TR_MAX * 12), 3));
  st.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TR_MAX * 8), 2));
  const idx = new Uint32Array(TR_MAX * 6);
  for (let i = 0; i < TR_MAX; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
  st.setIndex(new THREE.BufferAttribute(idx, 1));
  const stMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 color;varying vec3 vc;varying vec2 vu;void main(){vc=color;vu=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 vc;varying vec2 vu;void main(){float a=1.-abs(vu.y*2.-1.);a=a*a;float hot=smoothstep(.55,1.,a)*vu.x;gl_FragColor=vec4(vc*a*vu.x*1.3+vec3(hot*.8),1.);}'});
  const mesh = new THREE.Mesh(st, stMat); mesh.frustumCulled = false; mesh.renderOrder = 4;
  return {pts, mesh, head, st, headMat};
})();
const TR_COL = new THREE.Color(1, 0.72, 0.25), TR_HEAVY = new THREE.Color(1, 0.42, 0.12);
function drawTracers() {
  const cam = camera.position, hp = tracer.head.attributes.position.array, hc_ = tracer.head.attributes.color.array, hs = tracer.head.attributes.size.array;
  const sp = tracer.st.attributes.position.array, sc = tracer.st.attributes.color.array, su = tracer.st.attributes.uv.array;
  const d = V3(), side = V3(), toCam = V3(), tail = V3();
  let n = 0;
  for (const b of bullets) {
    if (n >= TR_MAX) break;
    const col = b.heavy ? TR_HEAVY : TR_COL, spd = b.v.length();
    d.copy(b.v).divideScalar(spd || 1);
    const dist = b.p.distanceTo(cam);
    const len = Math.min(spd * 0.07, spd * b.age + 2, 95);
    const w = Math.max(b.heavy ? 1.1 : 0.8, dist * 0.0055) * (b.heavy ? 1.4 : 1);
    tail.copy(b.p).addScaledVector(d, -len);
    toCam.copy(cam).sub(b.p); side.copy(d).cross(toCam).normalize().multiplyScalar(w);
    const fade = clamp(b.life / 0.6, 0, 1);
    hp[n * 3] = b.p.x; hp[n * 3 + 1] = b.p.y; hp[n * 3 + 2] = b.p.z;
    hc_[n * 3] = col.r * fade; hc_[n * 3 + 1] = col.g * fade; hc_[n * 3 + 2] = col.b * fade; hs[n] = b.heavy ? 7 : 5;
    const o = n * 12, pts = [b.p.x + side.x, b.p.y + side.y, b.p.z + side.z, b.p.x - side.x, b.p.y - side.y, b.p.z - side.z,
      tail.x + side.x, tail.y + side.y, tail.z + side.z, tail.x - side.x, tail.y - side.y, tail.z - side.z];
    for (let k = 0; k < 12; k++) sp[o + k] = pts[k];
    for (let k = 0; k < 4; k++) { sc[o + k * 3] = col.r * fade; sc[o + k * 3 + 1] = col.g * fade; sc[o + k * 3 + 2] = col.b * fade; }
    su.set([1, 0, 1, 1, 0, 0, 0, 1], n * 8);
    n++;
  }
  tracer.head.setDrawRange(0, n); tracer.st.setDrawRange(0, n * 6);
  for (const a of ['position', 'color', 'size']) tracer.head.attributes[a].needsUpdate = true;
  for (const a of ['position', 'color', 'uv']) tracer.st.attributes[a].needsUpdate = true;
  tracer.headMat.uniforms.scale.value = innerHeight * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
}
function muzzleFlash(pl, p, heavy) {
  const F = pl.fwd;
  if (pl === me && camMode) { fire.emit(p.clone().addScaledVector(F, 6), pl.vel, C_MUZ, 1.2, 0.04, 0); return; }   // keep the view clear from the cockpit
  for (let k = 0; k < (heavy ? 6 : 4); k++) fire.emit(p.clone().addScaledVector(F, rnd(0, 3)), pl.vel.clone().addScaledVector(F, rnd(20, 80)).add(V3(rnd(-15, 15), rnd(-15, 15), rnd(-15, 15))), k ? C_MUZ : C_SPARK, heavy ? 4.5 : 3.2, rnd(0.05, 0.1), 4);
  if (Math.random() < 0.6) smoke.emit(p, pl.vel.clone().multiplyScalar(0.85), C_SMOKE, 2.5, rnd(0.6, 1.2), 5);
}

// ---------- guns ----------
function fireGun(pl, dt, real = true) {
  const g = GUNS[pl.spec.gun];
  if (pl.reloadT > 0) { pl.reloadT -= dt; if (pl.reloadT <= 0) pl.ammo = g.mag; return; }
  pl.gunT = Math.max(pl.gunT - dt, 0);
  if (!pl.ctrl.fire || pl.state !== 'alive') return;
  if (pl.gunT <= 0) {   // automatic: one round every 1/rate seconds while the trigger is held
    pl.gunT = 1 / g.rate;
    if (real) { if (pl.ammo <= 0) { pl.reloadT = g.reload; return; } pl.ammo--; if (pl.ammo === 0) pl.reloadT = g.reload; }
    const F = pl.fwd, dir = F.clone().add(V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(g.spread)).normalize();
    const p = pl.pos.clone().addScaledVector(F, 10).addScaledVector(pl.up, -0.3);
    const heavy = g === GUNS.g30;
    bullets.push({p, v: pl.vel.clone().addScaledVector(dir, g.muzzle), life: 3, age: 0, owner: pl, dmg: g.dmg, drag: g.drag, real, heavy});
    muzzleFlash(pl, p, heavy);
    sfx.gun(heavy, pl === me ? null : pl.pos);
  }
}
function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i], p0 = b.p.clone();
    const sp = b.v.length();
    b.v.addScaledVector(b.v, -b.drag * sp * dt); b.v.y -= G * dt;   // real drag and gravity drop
    b.p.addScaledVector(b.v, dt); b.life -= dt; b.age += dt;
    let dead = b.life <= 0;
    if (!dead && b.p.y < groundAt(b.p.x, b.p.z)) { dead = true; for (let k = 0; k < 4; k++) smoke.emit(b.p, V3(rnd(-6, 6), rnd(6, 18), rnd(-6, 6)), C_DUST, 8, 1.6, 10); for (let k = 0; k < 4; k++) fire.emit(b.p, V3(rnd(-25, 25), rnd(5, 30), rnd(-25, 25)), C_SPARK, 2.5, 0.25, 0); }
    if (!dead && b.real) {
      for (const t of allTargets(b.owner)) {
        if (b.owner.kind === 'bot' && t.kind === 'bot') continue;
        // segment vs sphere
        const d = b.p.clone().sub(p0), f = p0.clone().sub(t.pos), A = d.lengthSq(), B = 2 * f.dot(d), C = f.lengthSq() - 81;
        const disc = B * B - 4 * A * C;
        if (disc >= 0) { const s1 = (-B - Math.sqrt(disc)) / (2 * A); if (s1 >= 0 && s1 <= 1 || C < 0) { dead = true; applyHit(b.owner, t, b.dmg, 'gun', b.p); break; } }
      }
    }
    if (dead) bullets.splice(i, 1);
  }
  // draw tracers (scaled up so they read from far away)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(2, 2, 2);
  for (const im of tracerMeshes) {
    const n = Math.min(bullets.length, im.instanceMatrix.count);
    for (let i = 0; i < n; i++) { const b = bullets[i]; q.setFromUnitVectors(AZ, tmpV.copy(b.v).normalize()); im.setMatrixAt(i, m4.compose(b.p, q, s)); }
    im.count = n; im.instanceMatrix.needsUpdate = true;
  }
}
function applyHit(from, to, dmg, w, at) {
  if (at) { for (let k = 0; k < 8; k++) fire.emit(at, to.vel.clone().add(V3(rnd(-40, 40), rnd(-40, 40), rnd(-40, 40))), k < 4 ? C_SPARK : C_FIRE, k < 4 ? 3 : 6, 0.35, 6); smoke.emit(at, to.vel.clone().multiplyScalar(0.8), C_DARK, 5, 1.2, 8); }
  if (from === me && to !== me) sfx.hitConfirm();
  if (to === me) sfx.hurt();
  if (to.kind === 'remote') { hitsOut.push([++hitSeq, to.peer, dmg, w]); if (hitsOut.length > 12) hitsOut.shift(); if (from === me) hitMarker = 0.25; return; }
  damage(to, dmg, from);
  if (from === me) hitMarker = 0.25;
}
let hitMarker = 0;
function damage(pl, dmg, from) {
  if (pl.state !== 'alive') return;
  pl.hp -= dmg; pl.lastHitBy = from;
  if (pl.hp <= 0) {
    pl.hp = 0; pl.state = 'falling'; pl.deadT = 0;
    const by = from ? from.name : null;
    addFeed(by ? `${by} shot down ${pl.name}` : `${pl.name} went down`);
    if (from === me && pl !== me) me.kills++;
    if (pl === me) { killedBy = by; me.deaths++; }
  }
}

// ---------- missiles ----------
function launchMissile(pl, target, real = true, remoteKey = null) {
  const spec = MISSILES[pl.spec.mis];
  const mesh = models[spec.model].clone(true); scene.add(mesh);
  const side = (pl.missiles % 2 ? 1 : -1) * 3;
  const p = pl.pos.clone().addScaledVector(pl.up, -1.2).add(V3(side, 0, 0).applyQuaternion(pl.q));
  const m = {p, v: pl.vel.clone().addScaledVector(pl.fwd, 15), t: 0, owner: pl, target, spec, mesh, real, id: Math.random().toString(36).slice(2, 7), decoy: null};
  missiles.push(m);
  sfx.launch(pl === me ? null : pl.pos);
  for (let k = 0; k < 10; k++) smoke.emit(p, pl.vel.clone().multiplyScalar(0.7).add(V3(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6))), C_SMOKE, 5, rnd(1.5, 3), 8);
  return m;
}
function updateMissiles(dt) {
  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i], s = m.spec; m.t += dt;
    const V = m.v.length(), vh = m.v.clone().divideScalar(V || 1);
    const rho = 1.225 * Math.exp(-Math.max(m.p.y, 0) / 8500);
    const acc = V3(0, -G, 0).addScaledVector(vh, (m.t < s.burn ? s.boost : 0) - 0.5 * rho * V * V * 0.0002);
    const tgt = m.decoy || (m.target && m.target.state === 'alive' ? m.target : null);
    if (tgt) { // proportional navigation
      const tp = tgt.pos || tgt.p, tv = tgt.vel || tgt.v || V3();
      const r = tp.clone().sub(m.p), vr = tv.clone().sub(m.v), r2 = r.lengthSq();
      const omega = r.clone().cross(vr).divideScalar(r2);
      const Vc = -r.dot(vr) / Math.sqrt(r2);
      let a = omega.clone().cross(vh).multiplyScalar(s.nav * Math.max(Vc, 150));
      a.addScaledVector(vh, -a.dot(vh));
      const amax = s.maxG * G * clamp(V / 400, 0.3, 1);
      if (a.length() > amax) a.setLength(amax);
      acc.add(a); acc.y += G * 0.8;  // gravity bias
      const d = Math.sqrt(r2);
      if (m.real && !m.decoy && d < 22) { applyHit(m.owner, m.target, s.dmg, 'missile'); explosion(m.p, 1); m.t = 999; }
      if (m.decoy && d < 30) m.t = 999;
    }
    m.v.addScaledVector(acc, dt); m.p.addScaledVector(m.v, dt);
    if (m.p.y < groundAt(m.p.x, m.p.z)) { explosion(m.p, 0.7); m.t = 999; }
    if (Math.random() < dt * 40) smoke.emit(m.p.clone().addScaledVector(vh, -3), V3(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)), C_SMOKE, 6, rnd(2, 4), 6);
    m.mesh.position.copy(m.p); m.mesh.quaternion.setFromUnitVectors(AZ, vh);
    m.mesh.traverse(o => { if (/plume/.test(o.name)) o.visible = m.t < s.burn; });
    if (m.t > s.life) { scene.remove(m.mesh); missiles.splice(i, 1); }
  }
}
function dropFlares(pl) {
  if (pl.flares <= 0 || pl.flareT > 0 || pl.state !== 'alive') return;
  pl.flares--; pl.flareT = 0.8; flareSeq++;
  const fl = [];
  for (let k = 0; k < 4; k++) {
    const f = {p: pl.pos.clone(), v: pl.vel.clone().multiplyScalar(0.6).add(V3(rnd(-30, 30), rnd(-40, -10), rnd(-30, 30))), t: 0, state: 'alive'};
    f.pos = f.p; f.vel = f.v; fl.push(f); flaresLive.push(f);
  }
  decoyMissilesAt(pl, fl[0]);
}
const flaresLive = [];
function decoyMissilesAt(pl, flare) {
  for (const m of missiles) if (m.target === pl && !m.decoy && !m.rolled) { m.rolled = true; if (Math.random() < (m.spec === MISSILES.sr ? 0.5 : 0.35)) m.decoy = flare; }
}
function updateFlares(dt) {
  for (let i = flaresLive.length - 1; i >= 0; i--) {
    const f = flaresLive[i]; f.t += dt; f.v.y -= G * dt * 0.6; f.v.multiplyScalar(Math.exp(-0.8 * dt)); f.p.addScaledVector(f.v, dt);
    fire.emit(f.p, V3(), C_FLARE, 10, 0.25, 4); if (Math.random() < 0.3) smoke.emit(f.p, V3(), C_SMOKE, 4, 1.5, 4);
    if (f.t > 4) { f.state = 'dead'; flaresLive.splice(i, 1); }
  }
}

// ---------- lock-on ----------
function updateLock(pl, dt) {
  const s = MISSILES[pl.spec.mis], F = pl.fwd;
  let best = null, bestA = s.cone;
  for (const t of allTargets(pl)) {
    if (pl.kind === 'bot' && t.kind === 'bot') continue;
    const d = t.pos.clone().sub(pl.pos), dist = d.length();
    if (dist > s.range) continue;
    const ang = Math.acos(clamp(d.dot(F) / dist, -1, 1));
    if (ang < bestA) { bestA = ang; best = t; }
  }
  if (best !== pl.lock) { pl.lock = best; pl.lockT = 0; pl.locked = false; }
  if (best) { pl.lockT += dt; if (!pl.locked && pl.lockT > s.lockT) { pl.locked = true; if (pl === me) sfx.tone(1400, 0.15, 'sine', 0.06); } }
}
function fireMissile(pl) {
  if (pl.missiles <= 0 || pl.state !== 'alive' || pl.misT > 0) return;
  pl.missiles--; pl.misT = 0.7;
  launchMissile(pl, pl.locked ? pl.lock : null, true);
}

// ---------- bots ----------
// fly the nose toward a world direction (used by bots and by mouse flying)
function steerTo(pl, want, c, gain = 1) {
  const dl = want.clone().applyQuaternion(pl.q.clone().invert());
  const off = Math.acos(clamp(dl.z, -1, 1));
  // small corrections: level the wings and nudge with pitch and rudder; big ones: roll toward the target and pull
  const bankBlend = clamp((off - 0.06) / 0.2, 0, 1);
  const up = AY.clone().applyQuaternion(pl.q.clone().invert());
  const levelErr = Math.atan2(-up.x, up.y);   // wing-level error
  const rollErr = Math.atan2(-dl.x, Math.max(dl.y, 0.05) + (dl.z > 0.95 ? 1 : 0));
  c.roll = clamp(lerp(levelErr * 1.5, rollErr * 2.2, bankBlend) * gain, -1, 1);
  c.pitch = clamp(Math.atan2(dl.y, Math.abs(dl.z) + 0.1) * 3 * gain, -0.5, 1) * (Math.abs(rollErr) < 1.3 || bankBlend < 1 ? 1 : 0.2);
  if (dl.z < 0) c.pitch = 1;
  c.yaw = clamp(-dl.x * 4, -1, 1) * (1 - bankBlend * 0.6);
}
function botThink(b, dt) {
  const c = b.ctrl, t = me && me.state === 'alive' ? me : null;
  let want;
  const agl = b.pos.y - groundAt(b.pos.x, b.pos.z);
  const ahead = b.pos.clone().addScaledVector(b.vel, 6), aglAhead = ahead.y - groundAt(ahead.x, ahead.z);
  const edge = Math.max(Math.abs(b.pos.x), Math.abs(b.pos.z)) > L / 2 - 8000;
  if (agl < 700 || aglAhead < 500) want = b.fwd.setY(0).normalize().add(V3(0, 1.2, 0)).normalize();
  else if (edge) want = V3(-b.pos.x, 0, -b.pos.z).normalize().add(V3(0, 0.1, 0));
  else if (t) {
    const d = t.pos.clone().sub(b.pos), dist = d.length();
    const lead = t.pos.clone().addScaledVector(t.vel, clamp(dist / 1100, 0, 2));
    want = lead.sub(b.pos).normalize();
    if (dist < 400) want.add(b.up.multiplyScalar(0.6)).normalize(); // break off
    const ang = Math.acos(clamp(want.dot(b.fwd), -1, 1));
    c.fire = dist < 1300 && ang < 0.07 && Math.random() < 0.85;
    b.misT -= dt;
    if (b.locked && b.missiles > 0 && b.misT <= 0 && dist > 1500) { b.misT = rnd(12, 25); fireMissile(b); }
    if (missiles.some(m => m.target === b && !m.decoy && !m.rolled && m.p.distanceTo(b.pos) < 1500) && Math.random() < dt * 1.5) dropFlares(b);
  } else want = b.fwd.setY(0).normalize();
  steerTo(b, want, c);
  c.throttle = b.vel.length() < 260 ? 1.2 : 0.95;
}
function setBots(on) {
  if (on && !bots.length && me) {
    const types = ['viper', 'raptor', 'delta'];
    for (let i = 0; i < 3; i++) {
      const sp = spawnPoint(); sp.pos.copy(me.pos).add(V3(rnd(-6000, 6000), rnd(-300, 600), rnd(-6000, 6000)).addScaledVector(me.fwd, 9000));
      sp.pos.y = Math.max(sp.pos.y, groundAt(sp.pos.x, sp.pos.z) + 1500);
      const b = new Plane(types[i], {kind: 'bot', name: ['Bot Hawk', 'Bot Ghost', 'Bot Saber'][i], spawn: sp});
      b.spec = {...b.spec, hp: Math.round(b.spec.hp * 0.7)}; b.hp = b.spec.hp; bots.push(b);
    }
  }
  if (!on) while (bots.length) scene.remove(bots.pop().obj);
}

// =====================================================================
// networking (Claude live room). Everything a friend needs is in presence.
// =====================================================================
// Outside Claude (any browser, no account) the game talks player to player over WebRTC,
// finding each other through public Nostr relays. Same presence shape as the Claude room.
function p2pLobby(mod) {
  return {
    p2p: true,
    async join(name) {
      const r = mod.joinRoom(Object.assign({appId: 'tameem-dogfight-7f3k'}, window.TAMEEM_RELAYS ? {relayUrls: window.TAMEEM_RELAYS} : {}), name);
      const [send, get] = r.makeAction('p');
      const peers = new Map(); let cb = null, mine = null;
      const emit = () => cb && cb({peers: [{peer: mod.selfId, isMe: true, sameTab: true, presence: mine}, ...[...peers].map(([id, v]) => ({peer: id, presence: v.presence}))]});
      get((data, id) => { if (data && typeof data === 'object') { peers.set(id, {presence: data, at: performance.now()}); emit(); } });
      r.onPeerJoin(() => { if (mine) try { send(mine); } catch (e) {} });
      r.onPeerLeave(id => { peers.delete(id); emit(); });
      const iv = setInterval(() => { const now = performance.now(); let ch = false; for (const [id, v] of peers) if (now - v.at > 10000) { peers.delete(id); ch = true; } if (ch) emit(); }, 2000);
      return {
        presence(obj) { mine = obj; try { send(obj); } catch (e) {} return Promise.resolve(); },
        onPeers(f) { cb = f; emit(); },
        async leave() { clearInterval(iv); cb = null; try { await r.leave(); } catch (e) {} },
      };
    },
  };
}
async function connectRoom() {
  const net = $('net');
  try {
    const use = window.claude && window.claude.use;
    lobby = use ? await window.claude.use('room') : null;
  } catch (e) { lobby = null; }
  if (!lobby && !window.claude) {
    try { lobby = p2pLobby(await import(new URL('vendor/trystero.js', document.baseURI).href)); } catch (e) { console.warn(e); lobby = null; }
  }
  if (!lobby) { net.textContent = 'Online play is not available here, practice with bots.'; return; }
  net.textContent = lobby.p2p ? 'Online play ready, no account needed. Friends open the same link and use the same room code.' : 'Online play ready. Friends join with the same room code.';
  $('invite').hidden = !lobby.p2p;
}
async function joinRoom(code) {
  if (room) { try { await room.leave(); } catch (e) {} room = null; }
  remotes.forEach(r => scene.remove(r.obj)); remotes.clear();
  if (!lobby) return;
  try { room = await lobby.join('tameem-' + code.toLowerCase()); }
  catch (e) { room = null; addFeed('Could not join the online room, playing offline'); return; }
  room.onPeers(ch => syncPeers(ch.peers));
}
function syncPeers(peers) {
  const seen = new Set();
  for (const p of peers) {
    if (p.isMe && p.sameTab) { netPeer = p.peer; continue; }
    const s = p.presence; if (!s || !s.s || !JETS[s.j]) continue;
    seen.add(p.peer);
    let r = remotes.get(p.peer);
    if (!r || r.type !== s.j) {
      if (r) scene.remove(r.obj);
      r = new Plane(s.j, {kind: 'remote', name: String(s.n || 'Pilot').slice(0, 12)}); r.peer = p.peer; remotes.set(p.peer, r);
      addFeed(`${r.name} joined`);
    }
    r.name = String(s.n || 'Pilot').slice(0, 12);
    const a = s.s.map(Number);
    if (a.length === 10 && a.every(Number.isFinite)) {
      r.netPos = V3(a[0], a[1], a[2]); r.netQ = new THREE.Quaternion(a[3], a[4], a[5], a[6]).normalize(); r.vel.set(a[7], a[8], a[9]); r.netAt = performance.now();
      if (!r.hasNet) { r.pos.copy(r.netPos); r.q.copy(r.netQ); r.hasNet = true; }
    }
    const prevState = r.state;
    r.state = s.st === 'alive' ? 'alive' : s.st === 'falling' ? 'falling' : 'dead';
    r.hp = Number(s.hp) || 0; r.ctrl.fire = !!s.f; r.ctrl.throttle = Number(s.th) || 0.8;
    r.kills = Number(s.k) || 0; r.deaths = Number(s.d) || 0;
    if (prevState === 'alive' && r.state !== 'alive') {
      if (s.kb === netPeer && me) { me.kills++; addFeed(`You shot down ${r.name}`); } else addFeed(s.kb ? `${r.name} was shot down` : `${r.name} crashed`);
    }
    if (prevState !== 'dead' && r.state === 'dead' && r.hasNet) explosion(r.pos, 1.4);
    if (r.state === 'alive' && prevState !== 'alive') r.obj.visible = true;
    // hits aimed at me
    if (Array.isArray(s.h) && me) {
      const last = seenHits.get(p.peer) || 0; let mx = last;
      for (const h of s.h) if (Array.isArray(h) && h[0] > last && h[1] === netPeer) { damage(me, clamp(Number(h[2]) || 0, 0, 60), r); sfx.hurt(); fire.emit(me.pos.clone().addScaledVector(me.fwd, rnd(-5, 5)), me.vel, C_SPARK, 4, 0.3, 6); mx = Math.max(mx, h[0]); }
      for (const h of s.h) if (Array.isArray(h)) mx = Math.max(mx, Number(h[0]) || 0);
      seenHits.set(p.peer, mx);
    }
    // their flares decoy my missiles
    if (s.fl !== r.lastFl) { if (r.lastFl !== undefined) decoyMissilesAt(r, {p: r.pos.clone(), v: r.vel.clone().multiplyScalar(0.5), pos: null, vel: null, state: 'alive'}); r.lastFl = s.fl; }
    // their missiles (visual only, flown by them)
    r.netMis = Array.isArray(s.m) ? s.m.slice(0, 8) : [];
  }
  for (const [k, r] of remotes) if (!seen.has(k)) { scene.remove(r.obj); remotes.delete(k); addFeed(`${r.name} left`); }
  if (remotes.size && bots.length) { setBots(false); addFeed('Bots removed, a friend is here'); }
}
function sendPresence() {
  if (!room || !me) return;
  const r = x => Math.round(x * 10) / 10, rq = x => Math.round(x * 1000) / 1000;
  const myMis = missiles.filter(m => m.owner === me).slice(0, 6).map(m => [m.id, r(m.p.x), r(m.p.y), r(m.p.z), r(m.v.x), r(m.v.y), r(m.v.z), m.target && m.target.peer || null]);
  room.presence({
    n: me.name, j: me.type, st: me.state, hp: Math.round(me.hp), f: me.ctrl.fire && me.ammo > 0 && me.reloadT <= 0 ? 1 : 0, th: r(me.ctrl.throttle),
    s: [r(me.pos.x), r(me.pos.y), r(me.pos.z), rq(me.q.x), rq(me.q.y), rq(me.q.z), rq(me.q.w), r(me.vel.x), r(me.vel.y), r(me.vel.z)],
    h: hitsOut.slice(-10), m: myMis, fl: flareSeq, k: me.kills, d: me.deaths, kb: me.state !== 'alive' && me.lastHitBy && me.lastHitBy.peer || null,
  }).catch(() => {});
}
function updateRemotes(dt) {
  const now = performance.now();
  for (const r of remotes.values()) {
    if (!r.hasNet) continue;
    const age = Math.min((now - r.netAt) / 1000, 0.6);
    const target = r.netPos.clone().addScaledVector(r.vel, age);
    if (r.pos.distanceTo(target) > 800) r.pos.copy(target); else r.pos.lerp(target, 1 - Math.exp(-12 * dt));
    r.q.slerp(r.netQ, 1 - Math.exp(-12 * dt));
    r.obj.visible = r.state !== 'dead';
    if (r.state === 'falling') burning(r, dt);
    fireGun(r, dt, false);
    // their missiles
    const keys = new Set();
    for (const m of r.netMis || []) {
      if (!Array.isArray(m) || m.length < 7) continue;
      const key = r.peer + ':' + m[0]; keys.add(key);
      let vm = remoteMissiles.get(key);
      if (!vm) { vm = {mesh: models[MISSILES[r.spec.mis].model].clone(true), p: V3(), v: V3(), target: m[7]}; scene.add(vm.mesh); remoteMissiles.set(key, vm); vm.p.set(+m[1], +m[2], +m[3]); }
      vm.v.set(+m[4], +m[5], +m[6]); vm.goal = V3(+m[1], +m[2], +m[3]); vm.owner = r.peer; vm.target = m[7];
    }
    for (const [k, vm] of remoteMissiles) if (k.startsWith(r.peer + ':') && !keys.has(k)) { scene.remove(vm.mesh); remoteMissiles.delete(k); }
  }
  for (const [k, vm] of remoteMissiles) {
    if (!remotes.has(vm.owner)) { scene.remove(vm.mesh); remoteMissiles.delete(k); continue; }
    vm.goal.addScaledVector(vm.v, dt); vm.p.lerp(vm.goal, 1 - Math.exp(-10 * dt));
    vm.mesh.position.copy(vm.p); if (vm.v.lengthSq() > 1) vm.mesh.quaternion.setFromUnitVectors(AZ, tmpV.copy(vm.v).normalize());
    if (Math.random() < dt * 30) smoke.emit(vm.p, V3(), C_SMOKE, 6, 3, 6);
  }
}

// =====================================================================
// input
// =====================================================================
const keys = {};
const input = {pitch: 0, roll: 0, yaw: 0, fire: false, thrDelta: 0, stickX: 0, stickY: 0, touchThr: null};
addEventListener('keydown', e => {
  if (!playing || e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (e.code === 'KeyF' || e.code === 'Enter') fireMissile(me);
  if (e.code === 'KeyX') dropFlares(me);
  if (e.code === 'KeyC') camMode = (camMode + 1) % 2;
  if (e.code === 'KeyM') toggleSound();
  if (/^Digit\d$/.test(e.code)) { const n = +e.code.slice(5); setThrottle(n === 0 ? 1 : n / 10); }
  if (e.code === 'KeyB') setThrottle(me.ctrl.throttle > 1 ? 1 : 1.2);
  if (e.code === 'Tab') { e.preventDefault(); $('score').hidden = false; renderScore(); }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('score').hidden = true; });
$('gl').addEventListener('mousedown', e => { if (!playing) return; if (e.button === 0) input.mouseFire = true; if (e.button === 2) fireMissile(me); });
addEventListener('mouseup', e => { if (e.button === 0) input.mouseFire = false; });
$('gl').addEventListener('contextmenu', e => e.preventDefault());
function readKeys() {
  const k = c => keys[c] ? 1 : 0;
  input.pitch = k('KeyS') + k('ArrowDown') - k('KeyW') - k('ArrowUp');   // pull back = S / down arrow
  input.roll = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft');
  input.yaw = k('KeyE') - k('KeyQ');
  input.thrDelta = k('ShiftLeft') + k('ShiftRight') + k('KeyR') - k('ControlLeft') - k('KeyZ');
  input.fire = keys.Space || input.mouseFire || input.touchFire;
}
// ---------- mouse flying: the jet flies toward the mouse pointer ----------
const mouse = {x: innerWidth / 2, y: innerHeight / 2, seen: false};
addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });
$('gl').addEventListener('wheel', e => { if (!playing || !me) return; e.preventDefault(); setThrottle(me.ctrl.throttle - Math.sign(e.deltaY) * 0.05); }, {passive: false});
const mouseMode = () => !MOBILE && $('ctl').value === 'mouse';
function mouseWant() {
  camera.updateMatrixWorld();
  // the direction under the pointer; near the gun cross it means "fly straight"
  const bs = project(me.pos.clone().addScaledVector(me.fwd, 1000));
  if (bs && Math.hypot(mouse.x - bs.x, mouse.y - bs.y) < 10) return null;
  const v = V3(mouse.x / innerWidth * 2 - 1, -(mouse.y / innerHeight) * 2 + 1, 0.5).unproject(camera);
  const ray = v.sub(camera.position).normalize();
  // the point under the pointer at the gun-cross distance, seen from the jet
  const dist = me.pos.clone().addScaledVector(me.fwd, 1000).distanceTo(camera.position);
  return camera.position.clone().addScaledVector(ray, dist).sub(me.pos).normalize();
}
// ---------- throttle ----------
function setThrottle(t) { if (me) { me.ctrl.throttle = clamp(Math.round(t * 100) / 100, 0, 1.2); } }
// ---------- game controllers (Xbox pads and flight-sim sticks) ----------
const pad = {id: null, prev: [], thrAxis: null, active: false};
addEventListener('gamepadconnected', e => { addFeed(`Controller connected: ${String(e.gamepad.id).slice(0, 40)}`); });
addEventListener('gamepaddisconnected', () => { pad.active = false; addFeed('Controller disconnected'); });
function readPad(dt) {
  let list = [];
  try { list = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch (e) { list = []; }
  const g = list.find(p => p && p.connected);
  pad.active = false;
  if (!g) return;
  const dz = v => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88;
  const b = i => g.buttons[i] ? (g.buttons[i].value > 0.4 || g.buttons[i].pressed) : false;
  const tap = i => b(i) && !pad.prev[i];
  const ax = i => g.axes[i] ?? 0;
  if (g.mapping === 'standard') {          // Xbox / PlayStation layout
    input.padPitch = dz(ax(1)); input.padRoll = dz(ax(0)); input.padYaw = dz(ax(2)) * 0.8;
    input.padFire = b(7);                  // right trigger
    if (tap(0) || tap(5)) fireMissile(me); // A or right bumper
    if (tap(1) || tap(4)) dropFlares(me);  // B or left bumper
    if (tap(3)) camMode = (camMode + 1) % 2; // Y
    const t = -dz(ax(3)) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0) - (g.buttons[6] ? g.buttons[6].value : 0) * 0;
    if (t) setThrottle(me.ctrl.throttle + t * dt * 0.6);   // right stick up/down or d-pad
  } else {                                 // flight-sim joystick / HOTAS
    input.padRoll = dz(ax(0)); input.padPitch = dz(ax(1));
    input.padYaw = dz(g.axes.length > 5 ? ax(5) : ax(3)) * 0.8;
    const th = ax(2);
    if (pad.thrAxis === null || Math.abs(th - pad.thrAxis) > 0.02) { if (pad.thrAxis !== null) setThrottle((1 - th) / 2 * 1.2); pad.thrAxis = th; }
    input.padFire = b(0);
    if (tap(1)) fireMissile(me); if (tap(2)) dropFlares(me); if (tap(3)) camMode = (camMode + 1) % 2;
  }
  pad.prev = g.buttons.map((x, i) => b(i));
  pad.active = !!(input.padPitch || input.padRoll || input.padYaw || input.padFire);
}
// touch controls
function setupTouch() {
  const thr = $('thr'); let tid = null;
  const tmove = e => { const r = thr.getBoundingClientRect(); setThrottle(clamp(1 - (e.clientY - r.top) / r.height, 0, 1) * 1.2); };
  thr.addEventListener('pointerdown', e => { e.preventDefault(); tid = e.pointerId; thr.setPointerCapture(tid); tmove(e); });
  thr.addEventListener('pointermove', e => { if (e.pointerId === tid) tmove(e); });
  thr.addEventListener('pointerup', () => { tid = null; });
  if (!MOBILE) return;
  $('touch').hidden = false;
  const stick = $('stick'), knob = $('knob'); let sid = null;
  const move = e => {
    const r = stick.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    input.stickX = x; input.stickY = y; knob.style.transform = `translate(${x * 70}%,${y * 70}%)`;
  };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  const end = e => { if (e.pointerId !== sid) return; sid = null; input.stickX = input.stickY = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); on(); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); };
  hold('tFire', () => input.touchFire = true, () => input.touchFire = false);
  hold('tMis', () => fireMissile(me), () => {});
  hold('tFlr', () => dropFlares(me), () => {});
}

// =====================================================================
// HUD
// =====================================================================
function project(p) { camera.updateMatrixWorld(); const v = p.clone().project(camera); return v.z < 1 ? {x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight} : null; }
function drawHud() {
  hc.clearRect(0, 0, innerWidth, innerHeight);
  if (!me) return;
  hc.lineWidth = 2; hc.font = '600 14px Rajdhani, sans-serif'; hc.textAlign = 'center';
  const green = '#7dffb0';
  // boresight crosshair where the guns point (1000 m)
  const bs = project(me.pos.clone().addScaledVector(me.fwd, 1000));
  if (bs && me.state === 'alive') {
    hc.strokeStyle = green;
    hc.beginPath(); hc.arc(bs.x, bs.y, 14, 0, Math.PI * 2);
    hc.moveTo(bs.x - 28, bs.y); hc.lineTo(bs.x - 16, bs.y); hc.moveTo(bs.x + 16, bs.y); hc.lineTo(bs.x + 28, bs.y);
    hc.moveTo(bs.x, bs.y - 28); hc.lineTo(bs.x, bs.y - 16); hc.moveTo(bs.x, bs.y + 16); hc.lineTo(bs.x, bs.y + 28); hc.stroke();
    hc.fillStyle = green; hc.fillRect(bs.x - 1.5, bs.y - 1.5, 3, 3);
    if (hitMarker > 0) { hc.strokeStyle = '#fff'; hc.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { hc.moveTo(bs.x + a * 8, bs.y + b * 8); hc.lineTo(bs.x + a * 18, bs.y + b * 18); } hc.stroke(); }
  }
  if (mouseMode() && mouse.seen && me.state === 'alive') {
    hc.strokeStyle = '#ffffffcc'; hc.lineWidth = 2; hc.beginPath(); hc.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2); hc.stroke();
    if (bs) { hc.setLineDash([4, 6]); hc.strokeStyle = '#ffffff55'; hc.beginPath(); hc.moveTo(bs.x, bs.y); hc.lineTo(mouse.x, mouse.y); hc.stroke(); hc.setLineDash([]); }
  }
  // targets
  const g = GUNS[me.spec.gun];
  for (const t of allTargets(me)) {
    const sp = project(t.pos); if (!sp) continue;
    const dist = t.pos.distanceTo(me.pos);
    const isLock = me.lock === t;
    hc.strokeStyle = isLock ? (me.locked ? '#ff3b30' : '#ffd34a') : '#ffffffaa';
    const s = isLock ? 22 : 12;
    hc.strokeRect(sp.x - s, sp.y - s, s * 2, s * 2);
    if (isLock && !me.locked) { hc.beginPath(); hc.arc(sp.x, sp.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(me.lockT / MISSILES[me.spec.mis].lockT, 0, 1)); hc.stroke(); }
    hc.fillStyle = hc.strokeStyle;
    hc.fillText(`${t.name} ${(dist / 1000).toFixed(1)} km`, sp.x, sp.y - s - 6);
    if (isLock && me.locked) hc.fillText('LOCKED', sp.x, sp.y + s + 16);
    // gun lead pipper (bullet drop + target motion)
    if (dist < 2500 && (isLock || dist < 1800)) {
      const tt = dist / (g.muzzle * 0.85 + 1);
      const aim = t.pos.clone().addScaledVector(t.vel, tt).addScaledVector(me.vel, -tt).add(V3(0, 0.5 * G * tt * tt, 0));
      const pp = project(me.pos.clone().add(aim.sub(me.pos).setLength(dist)));
      if (pp) { hc.strokeStyle = green; hc.beginPath(); hc.arc(pp.x, pp.y, 7, 0, Math.PI * 2); hc.stroke(); }
    }
  }
  // edge-of-screen arrow to the locked/nearest enemy when off screen is skipped for simplicity
}
let warnText = '';
function updatePanel() {
  const s = me.spec, g = GUNS[s.gun];
  const V = me.vel.length(), a = clamp(340 - 0.004 * me.pos.y, 295, 340);
  $('hpv').textContent = `${Math.ceil(me.hp)} / ${s.hp}`;
  const hp = $('hp').firstChild; hp.style.width = (me.hp / s.hp * 100) + '%'; hp.style.background = me.hp / s.hp > 0.5 ? 'var(--ok)' : me.hp / s.hp > 0.25 ? '#ffd34a' : '#ff4030';
  $('ammo').textContent = me.reloadT > 0 ? 'Reloading' : `${me.ammo} / ${g.mag}`;
  $('rl').firstChild.style.width = me.reloadT > 0 ? ((1 - me.reloadT / g.reload) * 100) + '%' : '0';
  $('thr').firstChild.style.height = (me.ctrl.throttle / 1.2 * 100) + '%';
  $('mis').textContent = me.missiles; $('flr').textContent = me.flares;
  $('spd').textContent = `${Math.round(V * KT)} kt · M${(V / a).toFixed(2)}`;
  $('alt').textContent = `${Math.round(me.pos.y * FT).toLocaleString()} ft`;
  $('thrv').textContent = `${Math.round(me.ctrl.throttle * 100)}%${me.ctrl.throttle > 1 ? ' AB' : ''} · ${me.gload.toFixed(1)} G`;
  $('info').textContent = `Room ${roomCode} · ${room ? (remotes.size + 1) + ' online' : 'offline'}${bots.length ? ' · bots on' : ''} · ${me.kills} kills`;
}
function renderScore() {
  const rows = [me, ...remotes.values(), ...bots].map(p => `<tr><td>${esc(p.name)}${p === me ? ' (you)' : ''}</td><td>${esc(p.spec.name)}</td><td>${p.kills}</td><td>${p.deaths}</td></tr>`).join('');
  $('score').innerHTML = `<table><tr><th>Pilot</th><th>Jet</th><th>Kills</th><th>Deaths</th></tr>${rows}</table>`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// =====================================================================
// death, fire, crash
// =====================================================================
function burning(pl, dt) {
  const back = pl.pos.clone().addScaledVector(pl.fwd, -6);
  if (Math.random() < dt * 60) fire.emit(back, V3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), C_FIRE, 9, rnd(0.3, 0.7), 10);
  if (Math.random() < dt * 40) smoke.emit(back, V3(rnd(-4, 4), rnd(0, 6), rnd(-4, 4)), C_DARK, 12, rnd(3, 6), 14);
}
function crash(pl) {
  explosion(pl.pos, 1.6, false); sfx.crash(pl.pos); pl.crashAt = pl.pos.clone();
  for (let k = 0; k < 25; k++) smoke.emit(pl.pos, V3(rnd(-6, 6), rnd(10, 30), rnd(-6, 6)), C_DARK, 30, rnd(4, 8), 20);
  pl.state = 'dead'; pl.obj.visible = false; pl.vel.set(0, 0, 0);
  if (pl === me) {
    if (me.hp > 0) { me.hp = 0; me.deaths++; killedBy = null; addFeed(`${me.name} crashed`); }
    setTimeout(() => {
      $('ovT').textContent = killedBy ? 'Shot down' : 'You crashed';
      $('ovP').textContent = killedBy ? `${killedBy} got you. Respawn or leave the game?` : 'Respawn or leave the game?';
      $('over').hidden = false;
    }, 1400);
  } else if (pl.kind === 'bot') setTimeout(() => { if (bots.includes(pl)) { const sp = spawnPoint(); sp.pos.copy(me.pos).add(V3(rnd(-8000, 8000), 1500, rnd(-8000, 8000))); sp.pos.y = Math.max(sp.pos.y, groundAt(sp.pos.x, sp.pos.z) + 1500); pl.reset(sp); pl.hp = pl.spec.hp; } }, 6000);
}
function stepPlane(pl, dt) {
  if (pl.state === 'dead') return;
  if (pl.state === 'falling') {
    pl.ctrl.pitch = -0.3; pl.ctrl.roll = 0.8; pl.ctrl.fire = false; burning(pl, dt);
  }
  pl.physics(dt);
  pl.flareT -= dt; pl.misT -= dt;
  const gnd = groundAt(pl.pos.x, pl.pos.z);
  if (pl.pos.y < gnd + 3 || hitBuilding(pl.pos)) crash(pl);
}

// =====================================================================
// cockpit view: drawn in its own pass with a near clip of 2 cm, in the jet's own frame
// (origin at the pilot's eyes, +Z forward, +Y up, +X is the pilot's left)
// =====================================================================
const ckScene = new THREE.Scene(), ckCam = new THREE.PerspectiveCamera(62, 1, 0.02, 40);
ckScene.add(new THREE.HemisphereLight(0xdfeaff, 0x40382f, 1.1));
const ckSun = new THREE.DirectionalLight(0xfff1dc, 2.4); ckScene.add(ckSun, ckSun.target);
let cockpit = null;
function buildCockpit(pl) {
  if (cockpit) { ckScene.remove(cockpit.group); cockpit.group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); }
  let body = new THREE.Color(0x888888);
  pl.obj.traverse(o => { if (o.isMesh && /fuselage/.test(o.material.name)) body = o.material.color.clone(); });
  const grp = new THREE.Group();
  const M = (c, rough = 0.7, metal = 0.3) => new THREE.MeshStandardMaterial({color: c, roughness: rough, metalness: metal, flatShading: true});
  const metal = M(0x2A2E36), panelM = M(0x353a43, 0.8, 0.2), bezelM = M(0x17191d, 0.6, 0.4), paint = M(body, 0.5, 0.25), black = M(0x0c0d10, 0.9, 0.1);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); grp.add(m); return m; };
  // glareshield (the hood over the instruments): a curved slab across the front
  const hood = new THREE.Shape(); hood.moveTo(-0.5, 0); hood.quadraticCurveTo(0, 0.09, 0.5, 0); hood.lineTo(0.5, -0.05); hood.quadraticCurveTo(0, 0.03, -0.5, -0.05); hood.closePath();
  const hoodG = new THREE.ExtrudeGeometry(hood, {depth: 0.32, bevelEnabled: false}); hoodG.translate(0, 0, -0.32);
  hoodG.scale(1, 0.6, 0.7); add(hoodG, metal, 0, -0.255, 0.9);
  add(new THREE.BoxGeometry(1.02, 0.014, 0.025), paint, 0, -0.252, 0.67);      // painted lip along the edge
  // instrument panel, tilted back toward the pilot
  const panel = new THREE.Group(); panel.position.set(0, -0.37, 0.66); panel.rotation.x = -0.3; grp.add(panel);
  const pAdd = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); panel.add(m); return m; };
  pAdd(new THREE.BoxGeometry(1.0, 0.24, 0.04), panelM, 0, -0.02, 0.02);
  // screens: radar on the left, flight data on the right, warning strip in the middle
  const screen = (w, h, px, py, pw, ph) => {
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    pAdd(new THREE.BoxGeometry(w + 0.03, h + 0.03, 0.025), bezelM, px, py, -0.005);
    const m = pAdd(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}), px, py, -0.019);
    m.rotation.y = Math.PI;
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) pAdd(new THREE.BoxGeometry(0.012, 0.012, 0.01), metal, px + sx * (w / 2 + 0.008), py - h / 2 + 0.02 + k * (h - 0.04) / 4, -0.02);
    return {cv, ctx: cv.getContext('2d'), tex};
  };
  const radar = screen(0.15, 0.15, 0.19, 0.0, 256, 256), data = screen(0.15, 0.15, -0.19, 0.0, 256, 256), warn = screen(0.11, 0.05, 0, 0.05, 256, 118);
  // round standby gauges
  for (const [x, y] of [[0.045, -0.035], [-0.045, -0.035]]) {
    const g = pAdd(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20), bezelM, x, y, -0.01); g.rotation.x = Math.PI / 2;
    const f = pAdd(new THREE.CircleGeometry(0.024, 20), new THREE.MeshBasicMaterial({color: 0x0b1410}), x, y, -0.021); f.rotation.y = Math.PI;
  }
  // HUD glass on two posts above the panel
  add(new THREE.BoxGeometry(0.2, 0.03, 0.06), metal, 0, -0.245, 0.74);   // HUD base on the hood
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.006, 0.13, 0.006), metal, sx * 0.085, -0.165, 0.78, 0.2);
  const hudGlass = add(new THREE.PlaneGeometry(0.17, 0.12), new THREE.MeshBasicMaterial({color: 0x9effd0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide}), 0, -0.165, 0.782, 0.2);
  add(new THREE.BoxGeometry(0.176, 0.004, 0.004), metal, 0, -0.1, 0.795, 0.2);
  // windscreen frame: two posts sweeping back from the hood corners, plus the canopy sill on each side
  for (const sx of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(V3(sx * 0.6, -0.27, 0.74), V3(sx * 0.56, 0.2, 0.62), V3(sx * 0.3, 0.46, 0.05));
    add(new THREE.TubeGeometry(curve, 12, 0.016, 6), metal, 0, 0, 0);
    add(new THREE.TubeGeometry(curve, 12, 0.007, 5), paint, -sx * 0.008, 0, -0.016);
    add(new THREE.BoxGeometry(0.06, 0.04, 1.4), paint, sx * 0.6, -0.3, 0.05);   // sill
    add(new THREE.BoxGeometry(0.05, 0.3, 0.8), panelM, sx * 0.55, -0.47, 0.2);     // side console wall
  }
  // canopy glass: barely tinted, brighter toward the edges like real glass
  const glassMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vn;varying vec3 vv;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vn=normalize(normalMatrix*normal);vv=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec3 vn;varying vec3 vv;void main(){float f=pow(1.-abs(dot(vn,vv)),3.);gl_FragColor=vec4(vec3(.55,.7,.85),.03+.3*f);}'});
  const canopy = add(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, 1.75), glassMat, 0, -0.22, 0.0);
  canopy.scale.set(0.64, 0.72, 1.5); canopy.renderOrder = 10;
  ckScene.add(grp);
  cockpit = {group: grp, radar, data, warn, hudGlass, t: 0, type: pl.type};
}
function drawCockpitScreens(dt) {
  if (!cockpit || !me) return;
  cockpit.t -= dt; if (cockpit.t > 0) return; cockpit.t = 0.1;
  const G1 = '#7dffb0', DIM = '#2f6b4b', AMB = '#ffcf5a', RED = '#ff5a4a';
  // radar, heading-up, 20 km
  {
    const {ctx: c, tex} = cockpit.radar, W = 256, R = 112, cx = 128, cy = 150;
    c.fillStyle = '#04100a'; c.fillRect(0, 0, W, W);
    c.strokeStyle = DIM; c.lineWidth = 2;
    for (const k of [1, 2, 3]) { c.beginPath(); c.arc(cx, cy, R * k / 3, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(Math.PI * 1.15) * R, cy + Math.sin(Math.PI * 1.15) * R); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(Math.PI * 1.85) * R, cy + Math.sin(Math.PI * 1.85) * R); c.stroke();
    const f = me.fwd; f.y = 0; f.normalize(); const rt = V3(-f.z, 0, f.x), range = 20000;
    const sweep = (timeNow * 1.6) % 2 - 1;
    c.strokeStyle = 'rgba(125,255,176,.35)'; c.beginPath(); c.moveTo(cx, cy); const sa = -Math.PI / 2 + sweep * 0.35 * Math.PI; c.lineTo(cx + Math.cos(sa) * R, cy + Math.sin(sa) * R); c.stroke();
    for (const p of allTargets(me)) {
      if (p.state === 'dead') continue;
      const d = p.pos.clone().sub(me.pos), x = d.dot(rt) / range * R, y = d.dot(f) / range * R;
      if (y < -10 || Math.hypot(x, y) > R) continue;
      const locked = me.lock === p;
      c.fillStyle = locked ? (me.locked ? RED : AMB) : G1;
      c.fillRect(cx + x - 5, cy - y - 5, 10, 10);
      c.strokeStyle = c.fillStyle; c.beginPath(); const hv = p.fwd.clone().sub(f.clone().multiplyScalar(0)); c.moveTo(cx + x, cy - y); c.lineTo(cx + x + hv.dot(rt) * 14, cy - y - hv.dot(f) * 14); c.stroke();
    }
    for (const m of missiles) if (m.owner !== me) { const d = m.p.clone().sub(me.pos), x = d.dot(rt) / range * R, y = d.dot(f) / range * R; if (Math.hypot(x, y) < R) { c.fillStyle = RED; c.beginPath(); c.arc(cx + x, cy - y, 4, 0, 7); c.fill(); } }
    c.fillStyle = G1; c.beginPath(); c.moveTo(cx, cy - 8); c.lineTo(cx - 6, cy + 6); c.lineTo(cx + 6, cy + 6); c.fill();
    c.font = '600 20px monospace'; c.textAlign = 'left'; c.fillText('RDR 20', 10, 24); c.textAlign = 'right';
    c.fillText(me.locked ? 'LOCK' : me.lock ? 'TRK' : 'SRCH', 246, 24);
    c.textAlign = 'left'; c.fillText(`MSL ${me.missiles}`, 10, 246); c.textAlign = 'right'; c.fillText(`FLR ${me.flares}`, 246, 246);
    tex.needsUpdate = true;
  }
  // flight data
  {
    const {ctx: c, tex} = cockpit.data, W = 256, g = GUNS[me.spec.gun];
    c.fillStyle = '#04100a'; c.fillRect(0, 0, W, W);
    c.font = '600 22px monospace'; c.fillStyle = G1; c.textAlign = 'left';
    const kt = Math.round(me.vel.length() * 1.944), ft = Math.round(me.pos.y * 3.281);
    let hdg = Math.round(THREE.MathUtils.radToDeg(Math.atan2(me.fwd.x, me.fwd.z)) + 360) % 360;
    c.fillText(`SPD ${String(kt).padStart(4)} KT`, 12, 32);
    c.fillText(`ALT ${String(ft).padStart(5)} FT`, 12, 62);
    c.fillText(`HDG ${String(hdg).padStart(3, '0')}`, 12, 92);
    c.fillStyle = me.gload > 7 ? AMB : G1; c.fillText(`G ${me.gload.toFixed(1)}`, 160, 92);
    // throttle bar
    const t = me.ctrl.throttle; c.strokeStyle = DIM; c.lineWidth = 2; c.strokeRect(12, 108, 232, 22);
    c.fillStyle = t > 1 ? AMB : G1; c.fillRect(14, 110, 228 * t / 1.2, 18);
    c.fillStyle = '#04100a'; c.font = '600 15px monospace'; c.fillText(t > 1 ? 'AB' : `${Math.round(t * 100)}%`, 18, 125);
    // armour
    const hp = me.hp / me.spec.hp; c.strokeStyle = DIM; c.strokeRect(12, 142, 232, 22);
    c.fillStyle = hp > 0.5 ? G1 : hp > 0.25 ? AMB : RED; c.fillRect(14, 144, 228 * hp, 18);
    c.fillStyle = '#04100a'; c.fillText('ARMOUR', 18, 159);
    c.font = '600 22px monospace'; c.fillStyle = me.reloadT > 0 ? AMB : G1;
    c.fillText(me.reloadT > 0 ? `GUN RELOAD ${me.reloadT.toFixed(1)}` : `GUN ${g.name.replace(' ', '')} ${me.ammo}`, 12, 200);
    c.fillStyle = G1; c.fillText(`${me.spec.name.toUpperCase()}`, 12, 238);
    tex.needsUpdate = true;
  }
  // master caution strip
  {
    const {ctx: c, tex} = cockpit.warn; c.fillStyle = '#0a0606'; c.fillRect(0, 0, 256, 118);
    const on = warnText && Math.floor(timeNow * 3) % 2 === 0;
    c.fillStyle = on ? RED : '#3a1512'; c.fillRect(8, 8, 240, 102);
    c.fillStyle = on ? '#fff' : '#7a3a34'; c.font = '700 30px monospace'; c.textAlign = 'center';
    c.fillText(warnText ? (warnText.includes('MISSILE') ? 'MISSILE' : warnText.split(',')[0].slice(0, 12).toUpperCase()) : 'CAUTION', 128, 70);
    tex.needsUpdate = true;
  }
}
// cockpit camera: eye position in the jet, a little head shake from the gun and from hard turns
const shakeQ = new THREE.Quaternion(), shakeE = new THREE.Euler();
function cockpitCamera(dt) {
  const eye = me.spec.eye.clone();
  eye.y -= clamp((me.gload - 1) * 0.012, -0.03, 0.08);   // head pushed down under G
  camera.position.copy(me.pos).add(eye.applyQuaternion(me.q));
  camera.quaternion.copy(me.q).multiply(tmpQ.setFromAxisAngle(AY, Math.PI));
  const firing = me.ctrl.fire && me.ammo > 0 && me.reloadT <= 0 && me.state === 'alive';
  const amt = (firing ? 0.0025 : 0) + Math.max(me.gload - 6, 0) * 0.0006 + (me.ctrl.throttle > 1 ? 0.0004 : 0) + (me.state === 'falling' ? 0.006 : 0);
  shakeE.set(rnd(-amt, amt), rnd(-amt, amt), 0); shakeQ.setFromEuler(shakeE);
  camera.quaternion.multiply(shakeQ);
  camera.up.copy(AY).applyQuaternion(camera.quaternion);
  camera.updateMatrixWorld();
  // the cockpit pass: same view, in the jet's frame
  ckCam.position.set(0, -clamp((me.gload - 1) * 0.012, -0.03, 0.08), 0);
  ckCam.quaternion.setFromAxisAngle(AY, Math.PI).multiply(shakeQ);
  ckCam.fov = camera.fov; ckCam.aspect = camera.aspect; ckCam.updateProjectionMatrix();
  ckSun.position.copy(sun.position).normalize().applyQuaternion(tmpQ.copy(me.q).invert()).multiplyScalar(10);
  drawCockpitScreens(dt);
}

// =====================================================================
// main loop
// =====================================================================
const camQ = new THREE.Quaternion(); let camInit = false;
let last = performance.now();
let frameCount = 0;
function frame() {
  requestAnimationFrame(frame); frameCount++;
  const now = performance.now(); let dt = Math.min((now - last) / 1000, 0.05); last = now;
  update(dt, now);
  renderer.render(scene, camera);
  if (playing && camMode && cockpit && me && me.state !== 'dead') {   // cockpit pass on top, with its own depth
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(ckScene, ckCam); renderer.autoClear = true;
  }
}
function update(dt, now) {
  timeNow += dt;
  if (playing && me) {
    readKeys();
    const c = me.ctrl;
    input.padPitch = input.padRoll = input.padYaw = 0; input.padFire = false;
    readPad(dt);
    if (me.state === 'alive') {
      const manual = input.pitch || input.roll || input.stickX || input.stickY || pad.active;
      const want = mouseMode() && !manual && mouse.seen ? mouseWant() : null;
      if (want) steerTo(me, want, c, 1);
      else if (mouseMode() && !manual) steerTo(me, me.fwd, c, 1);   // pointer on the gun cross: fly straight, wings level
      else {
        c.pitch = clamp(input.pitch + input.stickY + input.padPitch, -1, 1);
        c.roll = clamp(input.roll + input.stickX + input.padRoll, -1, 1);
        c.yaw = clamp(input.yaw + input.padYaw, -1, 1);
      }
      if (input.yaw) c.yaw = input.yaw;
      if (input.thrDelta) setThrottle(c.throttle + input.thrDelta * dt * 0.5);
      c.fire = !!(input.fire || input.padFire);
    }
    for (const b of bots) if (b.state === 'alive') botThink(b, dt);
    const sub = 4, h = dt / sub;
    for (let i = 0; i < sub; i++) { stepPlane(me, h); for (const b of bots) stepPlane(b, h); }
    fireGun(me, dt); for (const b of bots) fireGun(b, dt);
    if (me.state === 'alive') updateLock(me, dt); for (const b of bots) if (b.state === 'alive') updateLock(b, dt);
    updateRemotes(dt);
    updateBullets(dt); updateMissiles(dt); updateFlares(dt);
    for (const p of [me, ...bots, ...remotes.values()]) {
      p.syncObj();
      for (const f of p.flames) { const t = p.state === 'alive' ? p.ctrl.throttle : 0; f.scale.set(1, 0.3 + t * t * 1.6, 1); f.position.z = f.userData.z0 ?? (f.userData.z0 = f.position.z); f.position.z = f.userData.z0 - t * t * 1.5; f.material.color.setHex(t > 1 ? 0xffa050 : 0xff6a20); f.visible = t > 0.3; }
    }
    hitMarker -= dt;
    // warnings
    const incoming = missiles.some(m => m.target === me && !m.decoy && m.owner !== me) || [...remoteMissiles.values()].some(vm => vm.target === netPeer);
    const edge = Math.max(Math.abs(me.pos.x), Math.abs(me.pos.z)) > L / 2 - 5000;
    const agl = me.pos.y - groundAt(me.pos.x, me.pos.z), sink = -me.vel.y;
    warnText = me.state !== 'alive' ? (me.state === 'falling' ? 'You are going down' : '') :
      incoming ? 'MISSILE — drop flares' : agl < 400 && sink > 30 ? 'PULL UP' : edge ? 'Edge of the map, turn back' :
      me.vel.length() < 90 ? 'STALL' : '';
    $('warn').textContent = warnText;
    if (incoming && Math.floor(timeNow * 4) !== Math.floor((timeNow - dt) * 4)) sfx.tone(900, 0.1, 'square', 0.04);
    // camera
    const target = me.state === 'dead' ? null : me;
    if (!target) { // orbit the wreck
      const w = me.crashAt || me.pos, a = timeNow * 0.3;
      camera.position.set(w.x + Math.cos(a) * 140, Math.max(w.y, groundAt(w.x, w.z)) + 70, w.z + Math.sin(a) * 140);
      camera.up.set(0, 1, 0); camera.lookAt(w);
    }
    if (target) {
      if (!camInit) { camQ.copy(me.q); camInit = true; }
      let goalQ = me.q;
      if (mouseMode() && !camMode) {   // mouse flying: the camera follows the nose but never rolls, so the pointer stays steady
        const f = me.fwd; f.y = clamp(f.y, -0.97, 0.97);
        goalQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V3(), f.multiplyScalar(-1), AY));
      }
      camQ.slerp(goalQ, 1 - Math.exp(-(camMode ? 30 : 5) * dt));
      const fov = camMode ? 74 : 62; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      if (camMode) { camQ.copy(me.q); cockpitCamera(dt); }
      else {
        camera.position.copy(me.pos).add(V3(0, 9, -42).applyQuaternion(camQ));
        camera.up.copy(AY).applyQuaternion(camQ);
        camera.lookAt(me.pos.clone().addScaledVector(AZ.clone().applyQuaternion(camQ), 60));
      }
    }
    me.obj.visible = me.state !== 'dead' && !camMode;
    drawTracers();
    sfx.frame(me, [...bots, ...remotes.values()], [...missiles.filter(m => m.t < m.spec.burn).map(m => m), ...[...remoteMissiles.values()]], camera.position, !!camMode && me.state !== 'dead');
    if (now - lastSend > 66) { lastSend = now; sendPresence(); }
    updatePanel(); drawHud();
    scene.userData.barrierMat.uniforms.t.value = timeNow;
    if (!$('score').hidden) renderScore();
  } else {
    sfx.frame(null);
    if (menuSpin) {
    const t = timeNow * 0.25; menuSpin.obj.rotation.y = t;
  } }
  if (fire) { fire.update(dt); smoke.update(dt); }
  scene.userData.sky.position.copy(camera.position);
}

// =====================================================================
// menu
// =====================================================================
let menuSpin = null;
function menuPreview() {
  if (menuSpin) scene.remove(menuSpin.obj);
  const p = {obj: models[JETS[selected].model].clone(true)};
  const ab = W.sites.airbase, y = hAt(ab.x, ab.z) + 60;
  p.obj.position.set(ab.x + 1500, y + 30, ab.z + 900); scene.add(p.obj); menuSpin = p;
  camera.position.set(ab.x + 1500 - 26, y + 38, ab.z + 900 + 30); camera.up.set(0, 1, 0); camera.lookAt(ab.x + 1500 - 8, y + 30, ab.z + 900);
}
function renderJets() {
  $('jets').innerHTML = Object.entries(JETS).map(([k, j]) => `<button class="jet" data-j="${k}" aria-pressed="${k === selected}"><b>${j.name}</b><i>${j.hp} armour · ${j.nMis} missiles</i></button>`).join('');
  const j = JETS[selected];
  $('stats').innerHTML = Object.entries(j.stats).map(([k, v]) => `<span>${k}</span><div class="bar"><i style="width:${v * 100}%"></i></div>`).join('') +
    `<span>Gun</span><span>${GUNS[j.gun].name}, ${GUNS[j.gun].mag} rounds per load</span><span>Missiles</span><span>${j.nMis} × ${MISSILES[j.mis].name.toLowerCase()}</span>`;
  $('pros').innerHTML = j.pros;
  if (W) menuPreview();
}
$('jets').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (b) { selected = b.dataset.j; renderJets(); } });
const helpText = () => $('help').textContent = MOBILE ? 'Left stick flies the jet, slider is throttle, GUN fires the cannon, MSL fires a missile once the target box turns red, FLR drops flares.'
  : $('ctl').value === 'mouse'
    ? 'Mouse: the jet flies toward the pointer. Left click guns, right click missile (wait for red lock), wheel or 1-0 keys or the slider set throttle, B afterburner, X flares, Q/E rudder, C camera, M sound, Tab scores. Xbox or flight-sim controllers work too.'
    : 'W/S or arrows pitch, A/D roll, Q/E rudder, Shift/Ctrl, wheel, 1-0 keys or the slider set throttle, B afterburner, Space guns, F missile (wait for red lock), X flares, C camera, M sound, Tab scores. Xbox or flight-sim controllers work too.';
helpText(); $('ctl').addEventListener('change', helpText);
$('gl').style.cursor = 'default';
function startGame() {
  sfx.init(); sndLabel(); setTimeout(() => { sndLabel(); if (sfx.ctx && sfx.ctx.state !== 'running' && !sfx.muted) addFeed('Click anywhere to turn the sound on'); }, 1500);
  if (MOBILE) { try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
  const name = ($('name').value.trim() || 'Pilot').slice(0, 12), code = ($('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SKY1').slice(0, 8);
  try { localStorage.setItem('tameem', JSON.stringify({name, code, jet: selected, ctl: $('ctl').value})); } catch (e) {}
  $('gl').style.cursor = mouseMode() ? 'none' : 'default';
  const newWorld = code !== roomCode; roomCode = code;
  if (newWorld) { const n = buildSettlements(code); addFeed(`${n} towns and cities generated for room ${code}`); }
  if (menuSpin) { scene.remove(menuSpin.obj); menuSpin = null; }
  if (me) scene.remove(me.obj);
  me = new Plane(selected, {name, spawn: spawnPoint()}); camInit = false; buildCockpit(me);
  playing = true; $('menu').hidden = true; $('game').hidden = false; $('over').hidden = true;
  if (newWorld || !room) joinRoom(code).then(() => { if ($('bots').checked && !remotes.size) setBots(true); });
  else if ($('bots').checked && !remotes.size) setBots(true);
  setTimeout(() => { if ($('bots').checked && !remotes.size && !bots.length) setBots(true); }, 2500);
}
function respawn() { $('over').hidden = true; me.reset(spawnPoint()); killedBy = null; camInit = false; me.lastHitBy = null; }
async function leave() {
  playing = false; $('over').hidden = true; $('game').hidden = true; $('menu').hidden = false;
  setBots(false);
  if (me) { me.state = 'dead'; sendPresence(); scene.remove(me.obj); me = null; }
  if (room) { try { await room.leave(); } catch (e) {} room = null; }
  remotes.forEach(r => scene.remove(r.obj)); remotes.clear();
  for (const m of missiles) scene.remove(m.mesh); missiles.length = 0; bullets.length = 0;
  menuPreview();
}
$('go').addEventListener('click', startGame);
$('invite').addEventListener('click', async () => {
  const code = ($('code').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SKY1').slice(0, 8);
  const link = location.href.split('#')[0] + '#' + code;
  let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch (e) {}
  $('net').textContent = ok ? `Invite link copied: ${link}` : `Send your friends this link: ${link}`;
});
window.__sfxState = () => sfx.ctx ? sfx.ctx.state : 'none';
window.__sfxLevel = () => { if (!sfx.meter) return -1; const a = new Float32Array(sfx.meter.fftSize); sfx.meter.getFloatTimeDomainData(a); let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };
window.__t = {bs: () => project(me.pos.clone().addScaledVector(me.fwd, 1000)), mouse, setThrottle, sim: (sec) => { for (let i = 0; i < sec * 60; i++) { last = performance.now(); update(1 / 60, performance.now()); } }, hitsOut, frames: () => frameCount, me: () => me, remotes, bots, missiles, bullets, V3, fireMissile: () => fireMissile(me), room: () => room};
$('respawn').addEventListener('click', respawn);
$('leave').addEventListener('click', leave);
$('bMenu').addEventListener('click', leave);
$('bCam').addEventListener('click', () => camMode = (camMode + 1) % 2);
$('bSnd').addEventListener('click', toggleSound); sndLabel();
$('bScore').addEventListener('click', () => { $('score').hidden = !$('score').hidden; renderScore(); });

// =====================================================================
// boot
// =====================================================================
(async () => {
  try {
    const saved = (() => { try { return JSON.parse(localStorage.getItem('tameem') || '{}'); } catch (e) { return {}; } })();
    $('name').value = saved.name || 'Pilot' + Math.floor(Math.random() * 90 + 10);
    $('code').value = saved.code || Math.random().toString(36).slice(2, 6).toUpperCase();
    if (JETS[saved.jet]) selected = saved.jet;
    const hashCode = decodeURIComponent(location.hash.slice(1)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (hashCode) $('code').value = hashCode;
    if (saved.ctl === 'keys' || saved.ctl === 'mouse') { $('ctl').value = saved.ctl; helpText(); }
    const files = [...new Set([...Object.values(JETS).map(j => j.model), ...Object.values(MISSILES).map(m => m.model), 'bullet_20mm_tracer_in_flight.glb', ...PROPS.map(p => p + '.glb')])];
    let done = 0;
    const tick = () => $('load').textContent = `Loading Tameem… ${done} of ${files.length + 1}`;
    await Promise.all([...files.map(f => loadGLB(f).then(() => { done++; tick(); })), buildWorld().then(() => { done++; tick(); })]);
    // tracer instanced meshes
    models['bullet_20mm_tracer_in_flight.glb'].traverse(o => { if (o.isMesh) { const im = new THREE.InstancedMesh(o.geometry, o.material, 600); im.count = 0; im.frustumCulled = false; scene.add(im); tracerMeshes.push(im); } });
    scene.add(tracer.mesh, tracer.pts);
    smoke = new Particles(MOBILE ? 2500 : 6000, false); fire = new Particles(MOBILE ? 1500 : 4000, true);
    renderJets(); setupTouch();
    $('load').hidden = true;
    connectRoom();
  } catch (e) { $('load').textContent = 'Could not load the game: ' + e.message; console.error(e); }
  frame();
})();
}
