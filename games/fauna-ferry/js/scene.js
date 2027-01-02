// 3D描画。ルールは知らず、言われたものを置いて動かすだけ。
import * as T from './three.module.min.js';
import { SP, RELIC, RIVAL } from './data.js';

const LIN = new Float32Array(256).map((_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
let man, buf; const geos = {};
export function setModels(m, b) { man = m; buf = b; }
export function geo(n) {
  if (geos[n]) return geos[n];
  const [vc, ic, o, lo, s] = man[n], p = new Uint16Array(buf, o[0], vc * 4), N = new Int8Array(buf, o[1], vc * 4), c = new Uint8Array(buf, o[2], vc * 4);
  const P = new Float32Array(vc * 3), M = new Float32Array(vc * 3), C = new Float32Array(vc * 3);
  for (let i = 0; i < vc; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 4 + k] / 65535 * s + lo[k]; M[i * 3 + k] = N[i * 4 + k] / 127; C[i * 3 + k] = LIN[c[i * 4 + k]]; }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(M, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf, o[3], ic), 1)); g.computeBoundingSphere(); return geos[n] = g;
}
const MAT = new T.MeshLambertMaterial({ vertexColors: true });
const mesh = (n, sc = 1, mat = MAT) => { const m = new T.Mesh(geo(n), mat); m.scale.setScalar(sc); m.castShadow = m.receiveShadow = true; return m; };

// ---- 動き ----
const tw = new Set(); let now = 0; export let speed = 1; export const setSpeed = v => speed = v;
const ez = { out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, lin: t => t };
export const tween = (ms, fn, e = 'out') => new Promise(r => tw.add({ t: 0, d: ms, fn, e: ez[e], r }));
export const wait = ms => tween(ms, () => { }, 'lin');

// ---- 共通の舞台 ----
let R, cam, cur = null, canvas, W = 1, H = 1; const sun = new T.DirectionalLight(0xfff0d8, 2.5), hemi = new T.HemisphereLight(0xf2faff, 0x7886c4, 1.75);
const SEA = [
  { sea: 0x2b8db3, foam: 0x7fd0e2, sun: 0xfff0d8, sky: 0xf2faff, gnd: 0x7886c4, si: 2.5 },
  { sea: 0x2c7cc2, foam: 0x9fd4f2, sun: 0xffe8c8, sky: 0xf6f4ff, gnd: 0x8078c0, si: 2.5 },
  { sea: 0x32568f, foam: 0x7ea6da, sun: 0xffe3d0, sky: 0xdfe6ff, gnd: 0x5a62a8, si: 2.0 },
];
let mood = 0; const seaU = { t: { value: 0 }, foam: { value: new T.Color() } };
const seaMat = new T.MeshLambertMaterial({ color: 0x2b8db3 });
seaMat.onBeforeCompile = s => {
  s.uniforms.uT = seaU.t; s.uniforms.uF = seaU.foam;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
  varying vec2 vP; uniform float uT; uniform vec3 uF;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  float dash(vec2 p,float sc){p*=sc;p.x+=uT*.05;float row=floor(p.y*1.7);p.x+=h1(vec2(row,3.))*9.;vec2 c=vec2(floor(p.x*.55),row);vec2 f=vec2(fract(p.x*.55),fract(p.y*1.7));
    float r=h1(c),a=fract(r*7.+uT*.11);float len=.16+.2*r;float x=abs(f.x-.5);float y=f.y-.5-.10*cos(x*9.);
    float on=step(.62,r)*sin(a*3.1416);return on*smoothstep(len,len-.04,x)*smoothstep(.075,.045,abs(y));}`)
    .replace('#include <color_fragment>', '#include <color_fragment>\nfloat d=max(dash(vP,1.05),dash(vP+13.7,.72));diffuseColor.rgb=mix(diffuseColor.rgb,uF,d*.55);');
};
export function initScene(cv) {
  canvas = cv; R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  cam = new T.PerspectiveCamera(30, 1, .1, 200);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; c.far = 40; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  addEventListener('resize', resize); resize(); let last = performance.now();
  const loop = t => { const dt = Math.min(50, t - last); last = t; requestAnimationFrame(loop); if (document.hidden) return; frame(dt); }; requestAnimationFrame(loop);
}
function resize() { W = innerWidth; H = innerHeight; R.setSize(W, H, false); if (cur?.fit) cur.fit(); }
export const size = () => ({ W, H });
export function setMood(i) { mood = i; const s = SEA[i]; seaMat.color.set(s.sea); seaU.foam.value.set(s.foam); sun.color.set(s.sun); sun.intensity = s.si; hemi.color.set(s.sky); hemi.groundColor.set(s.gnd); document.documentElement.style.setProperty('--sea', '#' + new T.Color(s.sea).getHexString()); }
const par = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => { par.tx = e.clientX / innerWidth - .5; par.ty = e.clientY / innerHeight - .5; });
let shakeA = 0; export const shake = a => { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) shakeA = Math.max(shakeA, a); };
function frame(dt) {
  now += dt; seaU.t.value = now / 1000;
  for (const a of [...tw]) { a.t += dt * speed; const p = Math.min(1, a.t / a.d); a.fn(a.e(p), p); if (p >= 1) { tw.delete(a); a.r(); } }
  if (!cur) return; cur.tick?.(dt);
  par.x += (par.tx - par.x) * .05; par.y += (par.ty - par.y) * .05; shakeA *= .88;
  const v = cur.view; if (v) {
    const d = v.dist, az = v.az + par.x * -.05, el = v.el + par.y * .03;
    cam.position.set(v.at.x + d * Math.cos(el) * Math.sin(az), v.at.y + d * Math.sin(el), v.at.z + d * Math.cos(el) * Math.cos(az));
    if (shakeA > .002) cam.position.add(new T.Vector3((Math.random() - .5) * shakeA, (Math.random() - .5) * shakeA, 0));
    cam.fov = v.fov || 30; cam.aspect = W / H; cam.lookAt(v.at); if (v.ox || v.oy) cam.setViewOffset(W, H, v.ox, v.oy, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix();
    { const a = v.sa || 0, c = Math.cos(a), q = Math.sin(a); sun.position.set(v.at.x - 5 * c + 4 * q, 11, v.at.z + 5 * q + 4 * c); } sun.target.position.copy(v.at); sun.target.updateMatrixWorld();
  }
  R.render(cur.scene, cam); cur.after?.();
}
export const project = p => { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
function stage() {
  const s = new T.Scene(); s.background = seaMat.color; s.add(sun, sun.target, hemi);
  const sea = new T.Mesh(new T.PlaneGeometry(160, 160), seaMat); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; s.add(sea); return s;
}
// 与えた点が画面の余白pad内に収まるように寄せる
function fitView(view, pts, pad, min = 6, max = 60) {
  const aw = W - pad.l - pad.r, ah = H - pad.t - pad.b; const c = new T.PerspectiveCamera(view.fov || 30, W / H, .1, 200);
  const ext = d => { c.position.set(view.at.x + d * Math.cos(view.el) * Math.sin(view.az), view.at.y + d * Math.sin(view.el), view.at.z + d * Math.cos(view.el) * Math.cos(view.az)); c.lookAt(view.at); c.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { const v = p.clone().project(c), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, x1, y0, y1]; };
  let a = min, b = max; for (let i = 0; i < 24; i++) { const m = (a + b) / 2, [x0, x1, y0, y1] = ext(m); if (x1 - x0 > aw || y1 - y0 > ah) a = m; else b = m; }
  const [x0, x1, y0, y1] = ext(b); view.dist = b; view.ox = (x0 + x1) / 2 - (pad.l + aw / 2); view.oy = (y0 + y1) / 2 - (pad.t + ah / 2);
}

// ---- タイル ----
export const pos = (k, y = 0) => { const [q, r] = k.split(',').map(Number); return new T.Vector3(q + r / 2, y, r * .8660254); };
const hash = s => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 13), 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }; };
const BASEY = { water: -.055, quay: 0 }; const TOP = { water: .145, grass: .2, forest: .2, sand: .2, quay: .2, rock: .2 };
export function makeTile(terrain, seed = 'x', lonely = false) {
  const g = new T.Group(), r = hash(seed + terrain); g.add(mesh('h_' + terrain)); g.userData.terrain = terrain;
  const ring = (n, sc, i, of, rad = .37, y = TOP[terrain]) => { const a = (i + r() * .5) / of * Math.PI * 2 + r(), m = mesh(n, sc); m.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); m.rotation.y = r() * 6.28; g.add(m); return m; };
  if (terrain === 'forest') {
    if (lonely) { for (let i = 0; i < 6; i++) ring('h_unit-tree', .8 + r() * .5, i, 6, .36); ring('h_unit-tree', 1.3, 0, 1, .06); }
    // 動物の顔に木がかからないよう、手前は低くする
    else for (const [d, sc] of [[-25, 1], [-68, 1.15], [-112, 1.1], [-155, 1], [30, .5], [151, .55]]) { const a = (d + r() * 14 - 7) * Math.PI / 180, m = mesh('h_unit-tree', sc * (.85 + r() * .3)); m.position.set(Math.cos(a) * .39, TOP.forest, Math.sin(a) * .39); m.rotation.y = r() * 6.28; g.add(m); }
  }
  if (terrain === 'grass') { ring('n_flower_yellowA', .8, 0, 5); ring('n_flower_redA', .8, 1, 5); ring('n_grass_leafs', .55, 2, 5); ring('n_grass_leafs', .5, 4, 5); if (lonely) { ring('n_flower_yellowA', .9, 3, 5, .14); ring('n_grass_leafs', .7, 1, 5, .1); } }
  if (terrain === 'water') { ring('n_lily_large', .5, 0, 3, .36); ring('n_lily_small', .6, 2, 4, .38); if (lonely) ring('n_lily_large', .7, 0, 1, .05); }
  if (terrain === 'sand') { ring('n_cactus_short', .5, 0, 4, .38); ring('n_rock_smallA', .22, 2, 4, .38); if (lonely) { ring('n_cactus_tall', .8, 0, 1, .08); } }
  g.position.y = BASEY[terrain] || 0; return g;
}
// 0=自分(赤) 1=相手(紺)
const discGeo = new T.CylinderGeometry(.37, .37, .016, 24), rimGeo = new T.CylinderGeometry(.43, .43, .012, 24), rimMat = new T.MeshLambertMaterial({ color: 0xffffff }), teamMat = [0xe0402c, 0x14305c].map(c => new T.MeshLambertMaterial({ color: c }));
const makeDisc = (own, sc = 1) => { const g = new T.Group(), a = new T.Mesh(rimGeo, rimMat), b = new T.Mesh(discGeo, teamMat[own]); b.position.y = .006; a.receiveShadow = b.receiveShadow = true; g.add(a, b); g.scale.set(sc, 1, sc); return g; };
const shipOf = (n, size) => mesh(n, size / geo(n).boundingSphere.radius);
const goldMat = new T.MeshLambertMaterial({ color: 0xffc629, emissive: 0x6b4500 }); const ringGeo = new T.TorusGeometry(.33, .035, 6, 24);
export function makeAnimal(c) {
  const g = new T.Group(), put = (sc, x, z, ry) => { const m = mesh('a_' + c.sp, sc); m.position.set(x, 0, z); m.rotation.y = ry; g.add(m); };
  if (c.kid) put(.24, 0, 0, .3); else if (c.mark === 'twin') { put(.29, -.17, -.06, .25); put(.27, .17, .08, -.15); } else put(c.mark === 'big' ? .47 : .37, 0, 0, .1);
  if (c.mark === 'gold') { const t = new T.Mesh(ringGeo, goldMat); t.rotation.x = Math.PI / 2; t.position.y = .03; g.add(t); }
  g.rotation.order = 'YXZ'; g.rotation.x = -.2; g.userData = { c, ph: Math.random() * 9 }; return g;
}
export const makeCard = (c, seed, own) => { const g = new T.Group(), t = makeTile(c.terrain, seed || c.sp); g.add(t); const a = makeAnimal(c); a.position.y = TOP[c.terrain] + (BASEY[c.terrain] || 0) - (c.terrain === 'water' ? .06 : 0); g.add(a); if (own !== undefined) { const d = makeDisc(own, c.kid ? .72 : 1); d.position.y = .206 + (BASEY[c.terrain] || 0); g.add(d); } g.userData = { t, a }; return g; };

// ---- 小さな絵(手札・店・図鑑で使う) ----
let tR, tS, tC; const cache = new Map();
export function thumb(kind, x, px = 256) {
  const key = kind + ':' + (kind === 'card' ? [x.sp, x.terrain, x.mark, x.kid].join('|') : x) + px; if (cache.has(key)) return cache.get(key);
  if (!tR) { tR = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); tR.setPixelRatio(1); tS = new T.Scene(); const d = new T.DirectionalLight(0xfff0d8, 2.5); d.position.set(-4, 9, 5); tS.add(d, new T.HemisphereLight(0xf2faff, 0x7886c4, 1.75)); tC = new T.PerspectiveCamera(24, 1, .1, 60); }
  tR.setSize(px, px); let o, el = .56, fit;
  if (kind === 'card') { o = makeCard(x, x.sp); o.userData.a.rotation.x = -.1; const hi = Math.max(0, man['a_' + x.sp][5][1] * (x.mark === 'big' ? .47 : .37) - .66); fit = [new T.Vector3(0, .31 + hi * .5, 0), 3.0 + hi * 1.5]; }
  else if (kind === 'terr') { o = makeTile(x, 'icon', true); fit = [new T.Vector3(0, .2, 0), 2.9]; }
  else if (kind === 'stack') { o = new T.Group(); for (let i = 0; i < 3; i++) { const m = mesh('h_quay'); m.position.set(i * .03, i * .2, -i * .02); m.rotation.y = i * .12; o.add(m); } fit = [new T.Vector3(0, .32, 0), 3.0]; }
  else { const n = kind === 'relic' ? 'f_' + RELIC[x].m : x; o = mesh(n); const s = geo(n).boundingSphere; fit = [s.center.clone(), s.radius * (kind === 'ship' ? 4.6 : 5.1)]; el = kind === 'ship' ? .5 : .55; }
  const az = kind === 'card' || kind === 'terr' || kind === 'stack' ? 0 : kind === 'ship' ? -.9 : .5;
  if (kind === 'relic' && ['lollypop', 'ice-cream'].includes(RELIC[x].m)) el = .2;
  tS.add(o); tC.position.set(fit[0].x + fit[1] * Math.cos(el) * Math.sin(az), fit[0].y + fit[1] * Math.sin(el), fit[0].z + fit[1] * Math.cos(el) * Math.cos(az)); tC.lookAt(fit[0]);
  tR.setClearColor(0, 0); tR.render(tS, tC); tS.remove(o); const u = tR.domElement.toDataURL('image/png'); cache.set(key, u); return u;
}

// ---- 盤 ----
const hexGeo = new T.CylinderGeometry(.5, .5, .03, 6), foamGeo = new T.CylinderGeometry(.64, .64, .02, 6);
export class Board {
  constructor(S, opt) {
    this.S = S; this.pad = opt.pad; this.ship = opt.ship; this.scene = stage(); this.cells = {}; this.ghost = null; this.hover = null; this.hl = new Set();
    const ks = Object.keys(S.cells); this.ks = ks; const c = new T.Vector3(); ks.forEach(k => c.add(pos(k))); c.divideScalar(ks.length);
    this.view = { at: c, dist: 14, az: 0, el: .92, fov: 28 };
    this.mShal = new T.MeshLambertMaterial({ color: 0x5fc0d6 }); this.mLegal = new T.MeshLambertMaterial({ color: 0xa8ecf2 }); this.mHot = new T.MeshLambertMaterial({ color: 0xffd34d }); this.mFoam = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 });
    if (mood === 1) { this.mShal.color.set(0x5cb0ea); this.mLegal.color.set(0xb4e8ff); } if (mood === 2) { this.mShal.color.set(0x4f7dbd); this.mLegal.color.set(0x9fc7f2); }
    for (const k of ks) {
      const p = pos(k), g = new T.Group(); g.position.copy(p); this.scene.add(g); const o = this.cells[k] = { g, tile: null, beast: null, sp: null };
      const s = o.shal = new T.Mesh(hexGeo, this.mShal); s.position.y = .012; s.receiveShadow = true; s.scale.setScalar(1.08); g.add(s);
      const f = o.foam = new T.Mesh(foamGeo, this.mFoam); f.position.y = .006; f.visible = false; g.add(f);
      const sp = S.cells[k].sp; if (sp) this.addSpecial(o, sp, k);
      if (S.cells[k].tile) this.setTile(k, S.cells[k].tile);
    }
    // 船着き場と船
    const q = pos(S.quay), dir = q.clone().sub(c); dir.y = 0; if (dir.length() < .1) dir.set(0, 0, 1); let best = null, bd = -9; const all = new Set(ks);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, d = new T.Vector3(Math.cos(a), 0, Math.sin(a)); const n = ks.some(k => pos(k).distanceTo(q.clone().add(d)) < .2); const v = d.dot(dir.clone().normalize()) - (n ? 3 : 0); if (v > bd) { bd = v; best = d; } }
    const sh = this.boat = mesh(opt.ship, .3); sh.position.copy(q).addScaledVector(best, 1.0); sh.rotation.y = Math.atan2(best.x, best.z) + Math.PI / 2; this.scene.add(sh);
    if (S.quay2) { const f = this.foeBoat = shipOf(opt.foeShip, .56), z = pos(S.quay2); f.position.copy(z).addScaledVector(best, -1.05); f.rotation.y = Math.atan2(-best.x, -best.z) + Math.PI / 2; this.scene.add(f); const h = mesh('w_cargo-container-b', .16); h.position.set(.1, .2, -.08); h.rotation.y = -.4; this.cells[S.quay2].g.add(h); }
    const hut = mesh('w_cargo-container-' + 'abc'[ks.length % 3], .16); hut.position.set(-.12, .2, -.1); hut.rotation.y = .5; this.cells[S.quay].g.add(hut); const cr = mesh('p_crate', .16); cr.position.set(.2, .2, .1); this.cells[S.quay].g.add(cr);
    // 沖の飾り
    const r = hash(S.name + ks.length); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 3.6 + r() * 9, p = new T.Vector3(c.x + Math.cos(a) * d * 1.5, 0, c.z + Math.sin(a) * d); if (ks.some(k => pos(k).distanceTo(p) < 1.7) || p.distanceTo(sh.position) < 1.8 || (this.foeBoat && p.distanceTo(this.foeBoat.position) < 1.8)) continue; const n = pickR(r, ['n_rock_smallA', 'n_rock_smallB', 'n_rock_largeA', 'w_buoy', 'h_water-rocks', 'n_rock_tallA', 'n_rock_smallA']); const m = mesh(n, n === 'w_buoy' ? .35 : n[0] === 'h' ? .9 : .7 + r() * .6); m.position.copy(p); if (n[0] === 'h') m.position.y = -.17; m.rotation.y = r() * 6; if (n === 'w_buoy') (this.buoys ??= []).push(m); this.scene.add(m); (this.deco ??= []).push(m); }
    this.fit();
  }
  addSpecial(o, sp, k) {
    let m; if (sp === 'rock') { m = new T.Group(); const a = mesh('n_rock_tallA', .62), b = mesh('n_rock_smallB', .9), c = mesh('n_rock_smallA', .6); a.position.set(-.08, -.05, -.08); b.position.set(.24, 0, .14); c.position.set(-.2, 0, .26); m.add(a, b, c); }
    if (sp === 'coin') { m = mesh('c_coin-gold', .8); m.position.y = .3; } if (sp === 'spring') { m = mesh('c_star', .95); m.position.y = .3; }
    if (sp === 'nest') { m = new T.Group(); const a = mesh('n_grass_leafs', .7), e = mesh('f_egg', 1.1); e.position.y = .05; m.add(a, e); }
    m.userData.sp = sp; o.sp = m; o.g.add(m);
  }
  fit() { const pts = []; for (const k of this.ks) { const p = pos(k); for (const [x, z] of [[-.55, 0], [.55, 0], [0, -.58], [0, .58]]) pts.push(new T.Vector3(p.x + x, .2, p.z + z)); pts.push(new T.Vector3(p.x, .75, p.z)); }
    let best = null; for (const i of [0, 1, -1]) { this.view.az = i * Math.PI / 3; fitView(this.view, pts, this.pad(), 7, 60); const v = { ...this.view }; if (!best || v.dist < best.dist - .4) best = v; } this.fr = 0; Object.assign(this.view, best); this.view.sa = this.view.az; this.face(); }
  face() { for (const k of this.ks) { const o = this.cells[k]; if (o.beast) o.beast.rotation.y = this.view.az; if (o.tile) o.tile.rotation.y = this.view.az; } }
  setTile(k, t) {
    const o = this.cells[k]; if (o.tile) o.g.remove(o.tile); if (o.beast) { o.g.remove(o.beast); o.beast = null; } this.disc(k, null);
    o.tile = makeTile(t.terrain, k, !t.card && t.terrain !== 'quay'); o.tile.rotation.y = this.view.az; o.g.add(o.tile); o.shal.visible = false; o.foam.visible = true; if (o.sp && o.sp.userData.sp !== 'spring') { o.g.remove(o.sp); o.sp = null; } else if (o.sp) { o.sp.scale.setScalar(.45); o.sp.position.set(.32, .4, .26); }
    if (t.card && !t.gone) { o.beast = makeAnimal(t.card); o.beast.position.y = this.by(t.terrain); o.beast.rotation.y = this.view.az; o.g.add(o.beast); if (t.own !== undefined && this.S.duel) this.disc(k, t.own, t.card.kid); }
  }
  disc(k, own, kid) { const o = this.cells[k]; if (o.disc) { o.g.remove(o.disc); o.disc = null; } if (own === null) return; o.disc = makeDisc(own, kid ? .72 : 1); o.disc.userData.own = own; o.disc.position.y = .206 + (BASEY[o.tile.userData.terrain] || 0); o.g.add(o.disc); }
  by(t) { return TOP[t] + (BASEY[t] || 0) - (t === 'water' ? .05 : 0); }
  setLegal(set) { for (const k of this.ks) this.cells[k].shal.material = set?.has(k) ? this.mLegal : this.mShal; this.legalSet = set; }
  setHover(k, card, info) { // info: {group, from, eat, spawn}
    if (this.hover === k && this.gcard === card) return; this.clearHover(); if (!k) return; this.hover = k; this.gcard = card; const o = this.cells[k];
    const own = this.S.duel ? 0 : undefined; this.ghost = makeCard(card, k, own); this.ghost.position.y = .1; this.ghost.userData.a.rotation.y = this.ghost.userData.t.rotation.y = this.view.az; o.g.add(this.ghost); if (o.sp) o.sp.visible = o.sp.userData.sp === 'spring'; o.shal.material = this.mHot;
    for (const q of info.group) if (q !== k) this.hl.add(q); this.from = new Set(info.from); this.scared = new Set(info.eat);
    this.kids = (info.grow || []).map(q => { const g = makeTile('water', q, true); g.position.y += .06; this.cells[q].g.add(g); if (this.cells[q].sp) this.cells[q].sp.visible = false; return [q, g]; }).concat(info.spawn.map(q => { const g = makeCard({ sp: 'bunny', kid: true, terrain: card.terrain }, q, own); g.position.y = .06; this.cells[q].g.add(g); if (this.cells[q].sp) this.cells[q].sp.visible = false; return [q, g]; }));
  }
  clearHover() {
    if (this.ghost) { const o = this.cells[this.hover]; o.g.remove(this.ghost); if (o.sp) o.sp.visible = true; o.shal.material = this.legalSet?.has(this.hover) ? this.mLegal : this.mShal; }
    for (const [q, g] of this.kids || []) { this.cells[q].g.remove(g); if (this.cells[q].sp) this.cells[q].sp.visible = true; }
    this.ghost = null; this.hover = null; this.gcard = null; this.kids = []; this.hl.clear(); this.from = null; this.scared = null;
  }
  setSink(k, n) { this.sinkK = k; this.sinkN = n; if (!this.warn) { this.warn = mesh('w_buoy-flag', .3); this.scene.add(this.warn); } this.warn.visible = !!k; if (k) { const p = pos(k); this.warn.position.set(p.x + .3, .16, p.z + .28); } }
  pick(x, y) { const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); const p = new T.Vector3(); if (!rc.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -.14), p)) return null; let b = null, d = .56; for (const k of this.ks) { const e = pos(k).setY(.14).distanceTo(p); if (e < d) { d = e; b = k; } } return b; }
  at(k, y = .9) { return project(pos(k, y)); }
  foot(k) { const a = this.view.az; return project(pos(k, .2).add(new T.Vector3(Math.sin(a) * .4, 0, Math.cos(a) * .4))); }
  // 積み荷や得点の下に来る飾りは隠す
  tidy() { for (const m of this.deco || []) { const [x, y] = project(m.position); m.visible = !((x > W - 130 && y < H * .72) || (y < 120 && x < W) || (x < 380 && y > H * .45)); } }
  tick(dt) {
    this.fr = (this.fr || 0) + 1; if (this.fr === 2) this.tidy();
    const t = now / 1000; this.boat.position.y = Math.sin(t * 1.3) * .03 - .02; this.boat.rotation.z = Math.sin(t * 1.1) * .03; if (this.foeBoat) { this.foeBoat.position.y = Math.sin(t * 1.2 + 2) * .03 - .02; this.foeBoat.rotation.z = Math.sin(t + 1) * .03; } for (const b of this.buoys || []) { b.rotation.z = Math.sin(t * 1.7 + b.position.x) * .12; }
    const pul = 1 + Math.sin(t * 2.2) * .02; for (const k of this.ks) {
      const o = this.cells[k]; if (o.foam.visible) o.foam.scale.set(pul, 1, pul);
      if (o.sp) { const s = o.sp.userData.sp; if (s === 'coin' || s === 'spring') { o.sp.rotation.y = Math.sin(t * 1.6 + o.g.position.x) * .55; o.sp.rotation.x = s === 'coin' ? -.35 : -.6; if (!o.tile) o.sp.position.y = .3 + Math.sin(t * 2 + o.g.position.z) * .04; } }
      const lift = this.hl.has(k) ? .07 : 0; o.lift = (o.lift || 0) + (lift - (o.lift || 0)) * .2; let y = o.lift; if (this.sinkK === k && this.sinkN === 1) y -= .05 + Math.sin(t * 5) * .03; if (!o.busy) o.g.position.y = y;
      const b = o.beast; if (b) { const u = b.userData, s = 1 + Math.sin(t * 2.4 + u.ph) * .018; if (!u.lock) b.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); let by = this.by(o.tile.userData.terrain); if (o.tile.userData.terrain === 'water') { by += Math.sin(t * 1.6 + u.ph) * .015; b.rotation.z = Math.sin(t * 1.4 + u.ph) * .04; } else b.rotation.z = 0; if (this.from?.has(k)) by += Math.abs(Math.sin(t * 6)) * .09; if (this.scared?.has(k)) b.rotation.z = Math.sin(t * 38) * .09; if (!u.lock) b.position.y = by; }
    }
    if (this.ghost) { this.ghost.position.y = .12 + Math.sin(t * 3) * .025; }
    if (this.parts) for (const p of [...this.parts]) { p.t += dt / 1000; p.v.y -= 7 * dt / 1000; p.m.position.addScaledVector(p.v, dt / 1000); p.m.scale.setScalar(Math.max(.001, p.s * (1 - p.t / p.l))); if (p.t > p.l) { this.scene.remove(p.m); this.parts.delete(p); } }
  }
  burst(k, color, n = 10, up = 2.4, s = .07) { this.parts ??= new Set(); const c = pos(k, .2), mt = new T.MeshLambertMaterial({ color }); for (let i = 0; i < n; i++) { const m = new T.Mesh(boxGeo, mt), a = i / n * 6.28 + Math.random() * .5, sp = 1 + Math.random() * .8; m.position.set(c.x + Math.cos(a) * .42, c.y, c.z + Math.sin(a) * .42); m.rotation.set(a, a, a); this.scene.add(m); this.parts.add({ m, v: new T.Vector3(Math.cos(a) * sp, up * (.6 + Math.random() * .5), Math.sin(a) * sp), t: 0, l: .45 + Math.random() * .25, s: s * (.7 + Math.random() * .7) }); } }
  async drop(k, card, own) {
    this.clearHover(); const o = this.cells[k]; this.setTile(k, { terrain: card.terrain, card, own }); o.busy = true; const b = o.beast; b.userData.lock = true;
    await tween(150, v => { o.g.position.y = .8 * (1 - v); }, 'in'); o.g.position.y = 0; this.burst(k, 0xffffff, 12); shake(.05);
    for (const q of this.ks) if (q !== k && this.cells[q].tile && pos(q).distanceTo(pos(k)) < 1.2) this.dip(q);
    tween(240, (v, p) => { const s = 1 - Math.sin(p * Math.PI) * .28 * (1 - p); b.scale.set(2 - s, s, 2 - s); o.g.position.y = -Math.sin(p * Math.PI) * .06; }, 'lin').then(() => { b.userData.lock = false; o.busy = false; }); await wait(70);
  }
  dip(k) { const o = this.cells[k]; if (o.busy) return; o.busy = true; tween(200, (v, p) => o.g.position.y = -Math.sin(p * Math.PI) * .05, 'lin').then(() => o.busy = false); }
  hop(k, h = .28, ms = 260) { const o = this.cells[k], b = o?.beast; if (!b) { if (o?.tile) this.dip(k); return Promise.resolve(); } b.userData.lock = true; const y = this.by(o.tile.userData.terrain); return tween(ms, (v, p) => { const j = Math.sin(p * Math.PI); b.position.y = y + j * h; const s = 1 + (p < .15 ? -.2 * p / .15 : p > .85 ? -.2 * (1 - p) / .15 + 0 : .12); b.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }, 'lin').then(() => { b.userData.lock = false; }); }
  async spawn(k, from, terrain, own) { const o = this.cells[k]; this.setTile(k, { terrain, own, card: { sp: 'bunny', kid: true, terrain } }); this.burst(k, 0xffffff, 8, 2); await tween(220, v => o.tile.scale.setScalar(Math.max(.01, v)), 'back'); this.hop(k, .2); }
  async grow(ks, terrain) { ks.forEach((k, i) => setTimeout(() => { this.setTile(k, { terrain, card: null }); this.burst(k, 0xffffff, 8, 2); const o = this.cells[k]; tween(220, v => o.tile.scale.setScalar(Math.max(.01, v)), 'back'); }, i * 110 / speed)); await wait(160 + ks.length * 110); }
  async steal(k, by, own) { const o = this.cells[k]; if (!o.beast) return; this.hop(by, .2); const c = o.beast.userData.c; await this.hop(k, .42, 320); this.disc(k, own, c.kid); this.burst(k, own ? 0x14305c : 0xe0402c, 10, 2.4); }
  async crush(k, by) { const b = this.cells[by].beast, d = pos(k).sub(pos(by)); if (b) { b.userData.lock = true; await tween(130, (v, p) => { const q = Math.sin(p * Math.PI) * .42; b.position.x = d.x * q; b.position.z = d.z * q; }, 'lin'); b.position.x = b.position.z = 0; b.userData.lock = false; } shake(.12); await this.sink(k); }
  async eat(k, by) { const o = this.cells[k], b = o.beast; if (!b) return; o.beast = null; this.disc(k, null); const d = pos(by).sub(pos(k)); await tween(190, v => { b.position.x = d.x * v; b.position.z = d.z * v; b.scale.setScalar(Math.max(.01, 1 - v * .8)); b.position.y += Math.sin(v * 3) * .02; }, 'in'); o.g.remove(b); this.burst(by, 0xd8412f, 8, 2.6, .06); }
  async convert(ks, terrain) { ks.forEach((k, i) => setTimeout(() => { const o = this.cells[k], c = o.beast?.userData.c, old = o.beast; if (old) o.g.remove(old); o.beast = null; const g = o.tile; o.g.remove(g); o.tile = makeTile(terrain, k, !c); o.tile.rotation.y = this.view.az; o.g.add(o.tile); if (c) { o.beast = old; o.g.add(old); } if (o.disc) this.disc(k, o.disc.userData.own, c?.kid); this.burst(k, terrain === 'sand' ? 0xff7a2e : 0x83dbef, 10); this.dip(k); }, i * 50 / speed)); await wait(120 + ks.length * 50); }
  async sink(k) { const o = this.cells[k]; o.busy = true; await tween(420, v => { o.g.position.y = -.9 * v; o.g.rotation.z = v * .25; }, 'in'); this.burst(k, 0xbfe9f5, 14, 2.6); if (o.tile) o.g.remove(o.tile); if (o.beast) o.g.remove(o.beast); this.disc(k, null); o.tile = o.beast = null; o.g.rotation.z = 0; o.g.position.y = 0; o.shal.visible = true; o.foam.visible = false; o.busy = false; }
  async cheer(own) { const ks = this.ks.filter(k => this.cells[k].beast && (own === undefined || this.cells[k].disc?.userData.own === own)); for (let i = 0; i < 2; i++) { ks.forEach((k, j) => setTimeout(() => this.hop(k, .35, 340), j * 35)); await wait(460); } }
}
const boxGeo = new T.BoxGeometry(1, 1, 1); const pickR = (r, a) => a[Math.floor(r() * a.length)];

// ---- 海図 ----
const NODEM = { shop: ['h_building-market'], event: ['h_building-wizard-tower', 'h_building-mill', 'h_building-tower', 'h_building-cabin'], elite: ['h_stone-mountain'], isle: ['h_grass-forest', 'h_sand-desert', 'h_grass-hill', 'h_building-sheep'], boss: ['h_building-castle'] };
export class Chart {
  constructor(run, opt) {
    this.scene = stage(); this.pad = opt.pad; this.run = run; this.view = { at: new T.Vector3(), dist: 16, az: 0, el: .98, fov: 28 }; this.nodes = {}; this.port = W < H * .85;
    const r = hash(run.map.nodes.map(n => n.name).join()); this.P = {};
    for (const n of run.map.nodes) { const a = (n.col - 2.5) * (this.port ? 2.3 : 2.15), b = (n.row - (n.n - 1) / 2) * (this.port ? 1.75 : n.n === 2 ? 3 : 2.35) + (r() - .5) * .3; this.P[n.id] = this.port ? new T.Vector3(b, 0, -a) : new T.Vector3(a + (r() - .5) * .25, 0, b); }
    this.start = this.port ? new T.Vector3(0, 0, 8.1) : new T.Vector3(-7.4, 0, 0);
    this.dash = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .42 }); this.dashOn = new T.MeshBasicMaterial({ color: 0xffd34d }); this.dg = new T.PlaneGeometry(.16, .055).rotateX(-Math.PI / 2);
    for (const n of run.map.nodes) {
      const g = new T.Group(); g.position.copy(this.P[n.id]); const nm = pickR(r, (NODEM[n.type]).filter(x => man[x])), big = n.type === 'boss' ? 1.55 : n.type === 'elite' ? 1.12 : 1; let m; if (n.rv && n.type !== 'boss') { const c = RIVAL[n.rv]; m = makeTile(n.type === 'elite' ? 'rock' : SP[c.cap].t, n.id); m.position.y = -.08; } else m = mesh(nm, big); if (!n.rv || n.type === 'boss') { m.position.y = -.1; m.rotation.y = Math.floor(r() * 6) * Math.PI / 3; } g.add(m);
      if (n.rv) { const c = RIVAL[n.rv], bs = n.type === 'boss', el = n.type === 'elite', a = makeAnimal({ sp: c.cap }); a.scale.setScalar(bs ? 1.7 : el ? 1.45 : 1.15); a.position.set(bs ? (this.port ? -.95 : -.15) : 0, bs ? .05 : .13, bs ? (this.port ? .75 : 1.02) : 0); a.rotation.x = -.1; g.add(a); this.caps = this.caps || []; this.caps.push(a); if (bs) { const sh = shipOf(c.m, .8); sh.position.set(this.port ? 1.25 : -1.25, 0, this.port ? 1.0 : 1.5); sh.rotation.y = .7; g.add(sh); } }
      const f = new T.Mesh(foamGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45 })); f.scale.set(big * 1.0, 1, big * 1.0); f.position.y = .006; g.add(f); this.scene.add(g); this.nodes[n.id] = { g, m, f, n };
      for (const t of n.next) this.path(this.P[n.id], this.P[t], false);
    }
    const st = run.map.nodes.filter(n => n.col === 0); st.forEach(n => this.path(this.start, this.P[n.id], false));
    this.boat = mesh(opt.ship, .32); const p = run.at ? this.P[run.at] : this.start; this.boat.position.copy(p); this.off(this.boat.position, !!run.at); this.boat.rotation.y = this.port ? Math.PI : Math.PI / 2; this.scene.add(this.boat);
    for (let i = 0; i < 16; i++) { const p = new T.Vector3((r() - .5) * 26, 0, (r() - .5) * 22); if (Object.values(this.P).some(q => q.distanceTo(p) < 1.9) || p.distanceTo(this.start) < 2) continue; const nm = pickR(r, ['n_rock_smallA', 'n_rock_largeA', 'w_buoy', 'h_water-rocks', 'w_boat-sail-a']), m = mesh(nm, { w_buoy: .3, 'w_boat-sail-a': .2 }[nm] || .6); if (m.geometry === geo('h_water-rocks')) m.position.y = -.1; m.position.x = p.x; m.position.z = p.z; m.rotation.y = r() * 6; this.scene.add(m); }
    this.fit();
  }
  off(p, on) { if (on) { if (this.port) p.z += .95; else p.z += .85; } }
  path(a, b, on) { const d = b.clone().sub(a), L = d.length(), n = Math.floor((L - 1.1) / .3); d.normalize(); for (let i = 0; i <= n; i++) { const m = new T.Mesh(this.dg, on ? this.dashOn : this.dash); m.position.copy(a).addScaledVector(d, .6 + i * .3 + ((L - 1.1) % .3) / 2).setY(on ? .03 : .02); m.rotation.y = -Math.atan2(d.z, d.x); this.scene.add(m); (this.ds ??= []).push(m); } }
  fit() { const pts = [...Object.values(this.P), this.start].flatMap(p => [new T.Vector3(p.x - .8, 0, p.z), new T.Vector3(p.x + .8, 0, p.z), new T.Vector3(p.x, 1, p.z - .2), new T.Vector3(p.x, 0, p.z + 1.1)]); fitView(this.view, pts, this.pad(), 8, 60); }
  setState(open) { this.open = new Set(open); for (const id in this.nodes) { const o = this.nodes[id], on = this.open.has(id); o.f.material.color.set(on ? 0xffd34d : 0xffffff); o.f.material.opacity = on ? 1 : .4; o.on = on; } const from = this.run.at ? this.P[this.run.at] : this.start; for (const id of open) this.path(from, this.P[id], true); }
  pick(x, y) { let b = null, d = 1e9; for (const id in this.nodes) { const [px, py] = project(this.P[id].clone().setY(.25)); const e = Math.hypot(px - x, py - y); if (e < d) { d = e; b = id; } } const [ax, ay] = project(this.P[b].clone().setY(.25)), [bx] = project(this.P[b].clone().setY(.25).add(new T.Vector3(.75, 0, 0))); return d < Math.abs(bx - ax) + 14 ? b : null; }
  at(id, y = 0, z = .75) { if (this.port && this.nodes[id].n.type === 'boss' && !y) return project(this.P[id].clone().add(new T.Vector3(1.9, 0, -.7))); return project(this.P[id].clone().add(new T.Vector3(0, y, z * (this.nodes[id].n.type === 'boss' ? (this.nodes[id].n.rv ? 2.15 : 1.3) : 1)))); }
  tick() { const t = now / 1000; this.boat.position.y = Math.sin(t * 1.3) * .03 - .02; this.boat.rotation.z = Math.sin(t * 1.1) * .04; for (const id in this.nodes) { const o = this.nodes[id], hot = this.hot === id; o.s = (o.s || 1) + ((hot ? 1.14 : 1) - (o.s || 1)) * .2; const big = o.n.type === 'boss' ? 1.55 : o.n.type === 'elite' ? 1.12 : 1; o.m.scale.setScalar((o.n.rv && o.n.type !== 'boss' ? 1 : big) * o.s); if (o.on) { const s = big * (1.06 + Math.sin(t * 3.2) * .05); o.f.scale.set(s, 1, s); } } }
  async sail(id) { const a = this.boat.position.clone(), b = this.P[id].clone(); this.off(b, true); const d = b.clone().sub(a), y = Math.atan2(d.x, d.z), y0 = this.boat.rotation.y; let dy = ((y - y0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI; await tween(Math.min(900, 260 * d.length()), (v, p) => { this.boat.position.lerpVectors(a, b, v); this.boat.rotation.y = y0 + dy * Math.min(1, p * 4); }, 'io'); }
}

// ---- 表題と寄港の背景 ----
export class Vista {
  constructor(kind, x, opt = {}) {
    this.scene = stage(); this.kind = kind; this.bob = []; const add = (m, px, py, pz, ry = 0, a = .03) => { m.position.set(px, py, pz); m.rotation.y = ry; this.scene.add(m); this.bob.push([m, py, Math.random() * 9, a]); return m; };
    if (kind === 'title') {
      add(mesh('w_boat-tug-a', .62), 1.5, 0, 0, -Math.PI / 2, .05);
      const line = [['lion', 'sand'], ['bunny', 'grass', 'twin'], ['penguin', 'water'], ['elephant', 'sand'], ['koala', 'forest'], ['dragon', 'sand'], ['pig', 'grass'], ['fox', 'forest'], ['axolotl', 'water'], ['cow', 'grass'], ['giraffe', 'sand']];
      line.forEach(([sp, t, mark], i) => { const g = makeCard({ sp, terrain: t, mark }, sp); g.scale.setScalar(1.25); const f = new T.Mesh(foamGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 })); f.position.y = .05; g.add(f); add(g, 3.55 + i * 1.42, -.04, Math.sin(i * .9) * .42 + (i % 2) * .18, .15, .045); g.userData.a.rotation.y = -.75; g.userData.a.rotation.x = -.06; });
      this.wake = []; for (let i = 0; i < 5; i++) { const m = new T.Mesh(new T.PlaneGeometry(.5 + i * .3, .05).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 })); this.scene.add(m); this.wake.push(m); }
      const r = hash('ttl'); for (let i = 0; i < 22; i++) { const px = -9 + r() * 24, pz = i % 4 ? -3 - r() * 9 : 2.6 + r() * 1.6; const m = mesh(pickR(r, ['n_rock_smallA', 'n_rock_largeA', 'w_buoy', 'h_water-rocks', 'h_grass-forest', 'h_sand-desert', 'n_rock_tallA']), .9); if (m.geometry === geo('w_buoy')) m.scale.setScalar(.35); m.position.set(px, m.geometry === geo('n_rock_smallA') ? 0 : -.08, pz); m.rotation.y = r() * 6; this.scene.add(m); (this.drift ??= []).push(m); }
      this.view = { at: new T.Vector3(3.4, .3, .2), dist: 13, az: -.42, el: .5, fov: 30 };
    } else {
      const m = mesh(x, 2.6); m.position.y = -.25; m.rotation.y = opt.ry || 0; this.scene.add(m); if (x[0] !== 'h') { m.scale.setScalar(2.6 / geo(x).boundingSphere.radius * .75); m.position.y = -.1; m.rotation.y = .6; const s = mesh('h_sand', 3.4); s.position.y = -.62; this.scene.add(s); m.position.y = .04; }
      else { const f = new T.Mesh(foamGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 })); f.scale.set(2.55, 1, 2.55); f.position.y = .006; this.scene.add(f); }
      if (opt.card) { const a = makeAnimal(opt.card); a.rotation.x = -.06; a.scale.setScalar(2.1); a.position.set(0, .14, 0); a.rotation.y = .5; this.scene.add(a); this.pet = a; }
      add(mesh(opt.ship, .5), -.4, 0, 2.7, Math.PI / 2 + .2, .04);
      const r = hash(x); for (let i = 0; i < 18; i++) { const a = r() * 6.28, d = 4 + r() * 7; const q = mesh(pickR(r, ['n_rock_smallA', 'w_buoy', 'n_rock_largeA', 'h_water-rocks']), .7); if (q.geometry === geo('w_buoy')) q.scale.setScalar(.35); q.position.set(Math.cos(a) * d, q.geometry === geo('h_water-rocks') ? -.1 : 0, Math.sin(a) * d - 1); if (q.position.z > 1.5 && Math.abs(q.position.x) < 3) continue; this.scene.add(q); }
      this.view = { at: new T.Vector3(0, .5, .6), dist: 13, az: .35, el: .6, fov: 28 };
    }
    this.opt = opt; this.fit();
  }
  fit() {
    const p = W < H * .85; if (this.kind === 'title') { this.view.dist = p ? 21 : 13.5; this.view.at.set(p ? 3.6 : 3.6, .3, .2); this.view.ox = p ? 0 : -W * .1; this.view.oy = p ? H * .0 : -H * .17; this.view.az = p ? -.8 : -.42; }
    else { const n = W < 861; this.view.dist = p ? 21 : n && H > 480 ? 21 : 14; this.view.ox = p ? 0 : W * (n && H > 480 ? .32 : .24); this.view.oy = p ? H * .345 : 0; }
  }
  tick() {
    const t = now / 1000; for (const [m, y, ph, a] of this.bob) { m.position.y = y + Math.sin(t * 1.5 + ph) * a; m.rotation.z = Math.sin(t * 1.2 + ph) * a * .8; }
    if (this.pet) { const h = Math.max(0, Math.sin(t * 4)) * (Math.sin(t * .9) > .3 ? 1 : 0); this.pet.position.y = .14 + h * .35; }
    if (this.drift) for (const m of this.drift) { m.position.x += .012; if (m.position.x > 17) m.position.x -= 27; }
    if (this.wake) this.wake.forEach((m, i) => { const p = (t * .5 + i / 5) % 1; m.position.set(2.4 + p * 1.1 - (i % 2) * .1, .03, (i % 2 ? .8 : -.8) * (.55 + p * .6)); m.material.opacity = (1 - p) * .7; });
  }
}
export const show = s => { cur = s; s?.fit?.(); };
export const current = () => cur;
