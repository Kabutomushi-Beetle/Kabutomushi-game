/* 采の角笛 — 3D table (three.js r128). Draws a state; never changes it. */
(function (root) {
'use strict';
const E = root.Engine;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = ms => new Promise(r => setTimeout(r, RM ? ms * .4 : ms));
const lerp = (a, b, t) => a + (b - a) * t, easeOut = t => 1 - Math.pow(1 - t, 3), easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = v => Math.max(0, Math.min(1, v));

const PL = 0.12, TH = [0.34, 0.42, 0.30], WATER = 0.40, TR = 0.955, FIT_R = 7.6, BH = .2, DS = 2.2, TRAY_Y = .03;
const SEAT_HEX = [0xc8920e, 0x55367f], SEAT_CSS = ['#c8920e', '#55367f'], SEAT_INK = ['#2b1d04', '#eee8f8'];
const TRAY = [{ c: [3.3, 5.71], n: [.5, .866] }, { c: [-3.3, -5.71], n: [-.5, -.866] }], TRAY_DIR = [.866, -.5];

let THREE, renderer, scene, camera, stage, canvas;
let boardGroup, pieceGroup, ovGroup, fxGroup, diceGroup, waterNormal;
const TEX = {}, MAT = {}, GEO = {}, PM = {};
let pickables = [], tileTop = [], pulse = [], DICE = [[], []], curS = null;
const cam = { base: 0, az: 0, el: .98, zoom: 1, fit: 20, target: null };
const tweens = new Set();
function tween(ms, fn) { ms = RM ? ms * .4 : ms; return new Promise(res => { tweens.add({ t0: performance.now(), ms, fn, res }); }); }
const lin = h => new THREE.Color(h).convertSRGBToLinear();
const wpos = E.wpos;

/* ---------- procedural textures ---------- */
function fbmField(N, oct, base, seed) {
  let s = seed; const Rr = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const g = base << o, lat = new Float32Array(g * g); for (let i = 0; i < g * g; i++) lat[i] = Rr();
    for (let y = 0; y < N; y++) {
      const fy = y / N * g, y0 = Math.floor(fy), ty = fy - y0, y1 = (y0 + 1) % g, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x++) {
        const fx = x / N * g, x0 = Math.floor(fx), tx = fx - x0, x1 = (x0 + 1) % g, sx = tx * tx * (3 - 2 * tx);
        const a = lat[y0 * g + x0], b = lat[y0 * g + x1], c = lat[y1 * g + x0], d = lat[y1 * g + x1]; const u = a + (b - a) * sx, v = c + (d - c) * sx;
        out[y * N + x] += amp * (u + (v - u) * sy);
      }
    }
    tot += amp; amp *= .5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function cnv(N, H) { const c = document.createElement('canvas'); c.width = N; c.height = H || N; return c; }
function paint(N, field, fn) {
  const c = cnv(N), x = c.getContext('2d'), im = x.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const [r, g, b] = fn(field[i], i % N, (i / N) | 0); im.data[i * 4] = r; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
function tex(c, color = true, rep = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (color) t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; }
function makeTextures() {
  const N = 256;
  const fg = fbmField(N, 5, 4, 11), fg2 = fbmField(N, 3, 16, 29);
  const gc = paint(N, fg, (v, x, y) => { const w = fg2[y * N + x]; return mix(mix([44, 54, 32], [100, 110, 68], clamp01((v - .25) * 1.8)), [132, 124, 88], clamp01((w - .6) * 2.2) * .55); });
  { const x = gc.getContext('2d'); for (let i = 0; i < 2600; i++) { const px = Math.random() * N, py = Math.random() * N, l = 3 + Math.random() * 6, a = -Math.PI / 2 + (Math.random() - .5) * .9; const g = 55 + Math.random() * 80; x.strokeStyle = `rgba(${g * .72 | 0},${g | 0},${g * .55 | 0},${.3 + Math.random() * .35})`; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } }
  TEX.grass = tex(gc); TEX.grassB = tex(gc, false);
  const fs = fbmField(N, 5, 4, 7);
  const sc = paint(N, fs, (v, x, y) => { const band = .5 + .5 * Math.sin(y * .11 + v * 7); return mix([50, 42, 35], [112, 98, 82], clamp01(v * .7 + band * .45 - .1)); });
  { const x = sc.getContext('2d'); for (let i = 0; i < 260; i++) { const g = 90 + Math.random() * 70; x.fillStyle = `rgba(${g | 0},${g * .96 | 0},${g * .9 | 0},.75)`; x.beginPath(); x.ellipse(Math.random() * N, Math.random() * N, 1 + Math.random() * 3, 1 + Math.random() * 2, Math.random() * 3, 0, 7); x.fill(); } }
  TEX.soil = tex(sc); TEX.soil.repeat.set(3, .55); TEX.soilB = tex(sc, false); TEX.soilB.repeat.set(3, .55);
  const fr = fbmField(N, 5, 8, 19);
  const rc = paint(N, fr, v => mix([74, 72, 66], [136, 130, 118], clamp01((v - .3) * 1.8)));
  { const x = rc.getContext('2d'); for (let i = 0; i < 420; i++) { const g = 70 + Math.random() * 90; x.fillStyle = `rgb(${g | 0},${g * .97 | 0},${g * .93 | 0})`; x.beginPath(); x.ellipse(Math.random() * N, Math.random() * N, 2 + Math.random() * 5, 2 + Math.random() * 4, Math.random() * 3, 0, 7); x.fill(); } }
  TEX.bed = tex(rc); TEX.bedB = tex(rc, false);
  const fk = fbmField(N, 6, 4, 41);
  const kc = paint(N, fk, v => mix([62, 61, 59], [146, 143, 138], clamp01((v - .25) * 1.7)));
  TEX.rock = tex(kc); TEX.rockB = tex(kc, false);
  const fp = fbmField(N, 5, 4, 53);
  const pc = paint(N, fp, (v, x) => mix([30, 34, 38], [64, 70, 76], clamp01((v - .3) * 1.6 + .08 * Math.sin(x * .05))));
  TEX.slate = tex(pc, true, 2); TEX.slateB = tex(pc, false, 2);
  const fw = fbmField(N, 5, 4, 67);
  const wc = paint(N, fw, (v, x, y) => { const ring = .5 + .5 * Math.sin(y * .16 + v * 10); return mix([34, 24, 17], [86, 64, 46], clamp01(ring * .7 + v * .5 - .15)); });
  TEX.wood = tex(wc, true, 7); TEX.woodB = tex(wc, false, 7);
  const fgr = fbmField(N, 4, 4, 113);
  TEX.grain = tex(paint(N, fgr, (v, x, y) => { const r = .5 + .5 * Math.sin(y * .42 + v * 14); const g = 200 + r * 40 + v * 15; return [g, g, g]; }), true, 1);
  const ff = fbmField(N, 4, 16, 97); TEX.felt = tex(paint(N, ff, v => mix([26, 34, 32], [44, 56, 52], v)), true, 2);
  const N2 = 256, fh = fbmField(N2, 5, 6, 83), nc = cnv(N2), nx = nc.getContext('2d'), im = nx.createImageData(N2, N2);
  for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) {
    const h = (a, b) => fh[((b + N2) % N2) * N2 + ((a + N2) % N2)];
    const dx = (h(x - 1, y) - h(x + 1, y)) * 6, dy = (h(x, y - 1) - h(x, y + 1)) * 6, dz = 1, l = Math.hypot(dx, dy, dz), i = (y * N2 + x) * 4;
    im.data[i] = (dx / l * .5 + .5) * 255; im.data[i + 1] = (dy / l * .5 + .5) * 255; im.data[i + 2] = (dz / l * .5 + .5) * 255; im.data[i + 3] = 255;
  }
  nx.putImageData(im, 0, 0); waterNormal = tex(nc, false, 1);
}
function makeMaterials() {
  MAT.side = new THREE.MeshStandardMaterial({ map: TEX.soil, bumpMap: TEX.soilB, bumpScale: .025, roughness: .95 });
  MAT.grass = new THREE.MeshStandardMaterial({ map: TEX.grass, bumpMap: TEX.grassB, bumpScale: .03, roughness: .92 });
  MAT.bed = new THREE.MeshStandardMaterial({ map: TEX.bed, bumpMap: TEX.bedB, bumpScale: .03, roughness: .85 });
  MAT.rockTop = new THREE.MeshStandardMaterial({ map: TEX.rock, bumpMap: TEX.rockB, bumpScale: .04, roughness: .9 });
  MAT.water = new THREE.MeshStandardMaterial({ color: 0x34596a, roughness: .07, metalness: .2, transparent: true, opacity: .78, normalMap: waterNormal, normalScale: new THREE.Vector2(.55, .55) });
  MAT.rock = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .88, bumpMap: TEX.rockB, bumpScale: .05 });
  MAT.slate = new THREE.MeshStandardMaterial({ map: TEX.slate, bumpMap: TEX.slateB, bumpScale: .03, roughness: .7 });
  MAT.wood = new THREE.MeshStandardMaterial({ map: TEX.wood, bumpMap: TEX.woodB, bumpScale: .02, roughness: .62 });
  MAT.blade = new THREE.MeshStandardMaterial({ roughness: .85 });
  MAT.felt = new THREE.MeshStandardMaterial({ map: TEX.felt, roughness: .95 });
  MAT.reach = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false });
  MAT.reachLine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false });
  MAT.target = new THREE.MeshBasicMaterial({ color: 0xf26868, transparent: true, opacity: .9, depthWrite: false });
  MAT.sel = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false });
  MAT.trail = [new THREE.MeshBasicMaterial({ color: SEAT_HEX[0] }), new THREE.MeshBasicMaterial({ color: SEAT_HEX[1] })];
  pulse = [MAT.target, MAT.sel];
}
function polyFaces(geo) {
  const p = geo.attributes.position, faces = [], v = i => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
  for (let i = 0; i < p.count; i += 3) {
    const a = v(i), b = v(i + 1), c = v(i + 2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    let f = faces.find(f => f.n.dot(n) > .999); if (!f) { f = { n, pts: [] }; faces.push(f); }
    for (const q of [a, b, c]) if (!f.pts.some(z => z.distanceTo(q) < 1e-4)) f.pts.push(q);
  }
  for (const f of faces) { f.c = new THREE.Vector3(); for (const q of f.pts) f.c.add(q); f.c.divideScalar(f.pts.length); if (f.n.dot(f.c) < 0) f.n.negate(); }
  let n = 1; for (const f of faces) { if (f.num) continue; const o = faces.find(g => !g.num && g !== f && g.n.dot(f.n) < -.999); f.num = n; if (o) o.num = faces.length + 1 - n; n++; }
  return faces;
}
function makeGeos() {
  GEO.hexFill = new THREE.CircleGeometry(.8, 6); GEO.hexFill.rotateX(-Math.PI / 2);
  GEO.hexRing = new THREE.RingGeometry(.74, .84, 6, 1); GEO.hexRing.rotateX(-Math.PI / 2);
  GEO.selRing = new THREE.RingGeometry(.84, .94, 6, 1); GEO.selRing.rotateX(-Math.PI / 2);
  GEO.tgtRing = new THREE.RingGeometry(.82, .94, 6, 1); GEO.tgtRing.rotateX(-Math.PI / 2);
  GEO.dot = new THREE.SphereGeometry(.07, 12, 8);
  GEO.blade = new THREE.ConeGeometry(.016, .13, 3); GEO.blade.translate(0, .065, 0);
  GEO.cube = new THREE.BoxGeometry(.5, .5, .5);
  GEO.cyl = new THREE.CylinderGeometry(.56, .56, BH, 64);
  GEO.d6 = new THREE.BoxGeometry(.42, .42, .42);
  GEO.d12 = new THREE.DodecahedronGeometry(.31);
  GEO.d12faces = polyFaces(GEO.d12);
}
function textTex(text, color, size = 128, w = 1) {
  const c = cnv(size * w, size), x = c.getContext('2d');
  x.font = `${Math.round(size * .62)}px "Dela Gothic One", "Hiragino Sans", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = size * .09; x.strokeStyle = 'rgba(10,14,20,.85)'; x.strokeText(text, c.width / 2, size * .54); x.fillStyle = color; x.fillText(text, c.width / 2, size * .54);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
const spriteCache = {};
function labelSprite(text, color, scale) {
  const key = text + '|' + color, w = text.length > 2 ? 2 : 1; let m = spriteCache[key];
  if (!m) { m = new THREE.SpriteMaterial({ map: textTex(text, color, 128, w), depthTest: false, transparent: true }); spriteCache[key] = m; }
  const s = new THREE.Sprite(m); s.renderOrder = 20; s.scale.set(scale * w, scale, 1); return s;
}

/* ---------- scene ---------- */
function init(cv, st) {
  THREE = root.THREE; if (!THREE) return false;
  canvas = cv; stage = st;
  renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e141c); scene.fog = new THREE.Fog(0x0e141c, 32, 75);
  camera = new THREE.PerspectiveCamera(38, 1, .1, 120); cam.target = new THREE.Vector3(0, .25, 0);
  scene.add(new THREE.HemisphereLight(0xdfe6ee, 0x3a3128, .5));
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.3); sun.position.set(6, 13, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  scene.add(sun); scene.add(new THREE.AmbientLight(0x6a7890, .18));
  makeTextures(); makeMaterials(); makeGeos();
  const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), MAT.wood); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.55, PL, 6), [MAT.slate, MAT.slate, MAT.slate]); plinth.position.y = PL / 2; plinth.receiveShadow = true; plinth.castShadow = true; scene.add(plinth);
  for (const o of [0, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(3.9, TRAY_Y, 1.5), MAT.felt); m.position.set(TRAY[o].c[0], TRAY_Y / 2, TRAY[o].c[1]); m.rotation.y = Math.PI / 6; m.receiveShadow = true; scene.add(m); }
  boardGroup = new THREE.Group(); pieceGroup = new THREE.Group(); ovGroup = new THREE.Group(); fxGroup = new THREE.Group(); diceGroup = new THREE.Group();
  scene.add(boardGroup, pieceGroup, ovGroup, fxGroup, diceGroup);
  makePieces(); loadMeeple();
  let lastWH = '';
  new ResizeObserver(() => { const wh = stage.clientWidth + 'x' + stage.clientHeight; if (wh === lastWH) return; lastWH = wh; resize(); }).observe(stage); resize();
  bindCamera();
  let last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const tw of tweens) { const t = (now - tw.t0) / tw.ms; if (t >= 1) { tw.fn(1); tweens.delete(tw); tw.res(); } else tw.fn(Math.max(0, t)); }
    waterNormal.offset.x += dt * .025; waterNormal.offset.y += dt * .012;
    const pv = .55 + .45 * Math.sin(now / 170); for (const m of pulse) m.opacity = pv;
    updateCamera(); renderer.render(scene, camera);
  });
  return true;
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const v = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
  cam.fit = Math.max(FIT_R / Math.tan(hf / 2), (FIT_R * Math.sin(cam.el) + 1.2) / Math.tan(v / 2));
  updateCamera(); renderer.render(scene, camera);
}
function updateCamera() {
  const d = cam.fit * cam.zoom, ce = Math.cos(cam.el);
  camera.position.set(cam.target.x + Math.sin(cam.az) * ce * d, cam.target.y + Math.sin(cam.el) * d, cam.target.z + Math.cos(cam.az) * ce * d);
  camera.lookAt(cam.target);
}
function setSeat(seat) { cam.base = seat === 1 ? Math.PI : 0; cam.az = cam.base; cam.el = .98; cam.zoom = 1; if (renderer) resize(); }
function resetCam() {
  const a0 = cam.az, e0 = cam.el, z0 = cam.zoom, turns = Math.round((a0 - cam.base) / (2 * Math.PI)), a1 = cam.base + turns * 2 * Math.PI;
  tween(500, t => { const e = easeIO(t); cam.az = lerp(a0, a1, e); cam.el = lerp(e0, .98, e); cam.zoom = lerp(z0, 1, e); });
}
let onPick = null;
function bindCamera() {
  const ptrs = new Map(); let moved = false, t0 = 0, pinch0 = 0, zoom0 = 1;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (ptrs.size === 1) { moved = false; t0 = performance.now(); }
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = cam.zoom; moved = true; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) moved = true; if (moved) { cam.az -= dx * .008; cam.el = Math.max(.38, Math.min(1.48, cam.el + dy * .006)); } }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.zoom = Math.max(.45, Math.min(1.6, zoom0 * pinch0 / d)); }
  });
  const up = e => { const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (had && ptrs.size === 0 && !moved && performance.now() - t0 < 600) pick(e); if (ptrs.size < 2) pinch0 = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = Math.max(.45, Math.min(1.6, cam.zoom * (1 + e.deltaY * .0012))); }, { passive: false });
}
function pick(e) {
  if (!onPick || !curS) return;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(pickables.concat(pieceGroup.children), true);
  for (const h of hits) {
    let o = h.object; while (o && o.userData.k === undefined && !o.userData.piece) o = o.parent; if (!o) continue;
    if (o.userData.piece) { const [pid, kind] = o.userData.piece, p = curS.P[pid]; onPick(kind === 'P' ? p.pos : p.bpos); return; }
    onPick(o.userData.k); return;
  }
}

/* ---------- board ---------- */
function hn(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function peakGeo(seed) {
  const h = 1.25, g = new THREE.CylinderGeometry(0, TR * .94, h, 6, 6, false, Math.PI / 2), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = (y + h / 2) / h;
    const kx = Math.round(x * 1e3), ky = Math.round(y * 1e3), kz = Math.round(z * 1e3);
    if (t > .03 && t < .97) { const f = 1 + (hn(kx * .01 + seed, ky * .01, kz * .01) - .5) * .42; x *= f; z *= f; y += (hn(kx, ky * .7 + seed, kz) - .5) * .05; p.setXYZ(i, x, y, z); }
    const tone = .34 + hn(kx + seed, ky, kz) * .14, snow = clamp01((t - .76) * 3.4) * .8;
    const c = mix([tone * 255, tone * 250, tone * 244], [214, 218, 222], snow); col.push(...c.map(v => Math.pow(v / 255, 2.2)));
  }
  g.translate(0, h / 2, 0); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function buildBoard(S) {
  for (const c of [...boardGroup.children]) { boardGroup.remove(c); if (c.geometry && c.userData.own) c.geometry.dispose(); }
  pickables = []; tileTop = [];
  const rng = E.rngFor(S.seed, 'look'), blades = [];
  for (let k = 0; k < E.N; k++) {
    const t = S.terrain[k], { x, z } = wpos(k), rot = Math.floor(rng() * 6) * Math.PI / 3, h = TH[t] + (rng() - .5) * .02;
    const top = t === E.GRASS ? MAT.grass : t === E.RIVER ? MAT.bed : MAT.rockTop;
    const tile = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR * 1.01, h, 6, 1, false, Math.PI / 2), [MAT.side, top, MAT.side]);
    tile.userData = { k, own: true }; tile.position.set(x, PL + h / 2, z); tile.rotation.y = rot; tile.castShadow = true; tile.receiveShadow = true;
    boardGroup.add(tile); pickables.push(tile);
    if (t === E.GRASS) { tileTop[k] = PL + h; for (let i = 0; i < 22; i++) { const a = rng() * 6.283, rr = .2 + rng() * .6; blades.push([x + Math.cos(a) * rr, PL + h, z + Math.sin(a) * rr * .95]); } }
    if (t === E.RIVER) {
      tileTop[k] = PL + WATER;
      const w = new THREE.Mesh(new THREE.CylinderGeometry(TR * .985, TR * .985, .06, 6, 1, false, Math.PI / 2), MAT.water);
      w.userData = { k, own: true }; w.position.set(x, PL + WATER - .03, z); w.receiveShadow = true; boardGroup.add(w); pickables.push(w);
    }
    if (t === E.MOUNT) {
      tileTop[k] = PL + h;
      const pk = new THREE.Mesh(peakGeo(rng() * 100), MAT.rock); pk.userData = { k, own: true }; pk.position.set(x, PL + h - .01, z); pk.rotation.y = rot; pk.castShadow = true; pk.receiveShadow = true; boardGroup.add(pk); pickables.push(pk);
    }
  }
  const im = new THREE.InstancedMesh(GEO.blade, MAT.blade, blades.length); im.userData = { own: false };
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), c = new THREE.Color();
  blades.forEach((b, i) => { e.set((rng() - .5) * .5, rng() * 6, (rng() - .5) * .5); q.setFromEuler(e); const s = .7 + rng() * .8; sc.set(s, s, s); m.compose(new THREE.Vector3(b[0], b[1], b[2]), q, sc); im.setMatrixAt(i, m); c.setRGB(.2 + rng() * .08, .26 + rng() * .1, .14 + rng() * .05); im.setColorAt(i, c); });
  boardGroup.add(im);
}
function beastTopTex(n, pid) {
  const c = cnv(256), x = c.getContext('2d'), fg = SEAT_INK[pid];
  x.fillStyle = SEAT_CSS[pid]; x.fillRect(0, 0, 256, 256);
  const g = x.createRadialGradient(128, 128, 40, 128, 128, 130); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = fg; x.globalAlpha = .5; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 104, 0, 7); x.stroke(); x.globalAlpha = 1;
  x.fillStyle = fg; x.font = `${String(n).length > 1 ? 112 : 132}px "Dela Gothic One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 128, 138);
  if (n === 6 || n === 9) x.fillRect(96, 200, 64, 10);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
const topShown = ['', ''];
function setBeastTop(pid, n) {
  const key = String(n); if (topShown[pid] === key) return; topShown[pid] = key;
  const m = PM[pid + 'B'].userData.top, old = m.map; m.map = beastTopTex(n, pid); m.needsUpdate = true; if (old) old.dispose();
}
function makePieces() {
  for (const pid of [0, 1]) {
    const col = SEAT_HEX[pid];
    const cm = new THREE.MeshStandardMaterial({ color: lin(col), map: TEX.grain, roughness: .86, metalness: 0 });
    const cube = new THREE.Mesh(GEO.cube, cm); cube.position.y = .25; cube.castShadow = true; cube.receiveShadow = true;
    const gP = new THREE.Group(); gP.add(cube); gP.userData = { piece: [pid, 'P'], mat: cm, body: cube };
    const top = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, map: beastTopTex('?', pid) });
    const sm = new THREE.MeshStandardMaterial({ color: lin(col), map: TEX.grain, roughness: .86, metalness: 0 });
    const cyl = new THREE.Mesh(GEO.cyl, [sm, top, sm]); cyl.position.y = BH / 2; cyl.castShadow = true; cyl.receiveShadow = true;
    const gB = new THREE.Group(); gB.add(cyl); gB.userData = { piece: [pid, 'B'], mat: sm, top };
    pieceGroup.add(gP, gB); PM[pid + 'P'] = gP; PM[pid + 'B'] = gB;
  }
}
function loadMeeple() {
  if (!THREE.GLTFLoader) return;
  if (!root.MEEPLE_GLB) return;
  const bin = atob(root.MEEPLE_GLB), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer, '', gltf => {
    let geo = null; gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => { if (o.isMesh && !geo) geo = o.geometry.clone().applyMatrix4(o.matrixWorld); });
    if (!geo) return; geo.computeBoundingBox(); const b = geo.boundingBox, s = 1.22 / (b.max.y - b.min.y);
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(s, s, s); geo.computeVertexNormals();
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * .9 + .5; uv[i * 2 + 1] = p.getY(i) * .9; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const pid of [0, 1]) { const g = PM[pid + 'P']; g.remove(g.userData.body); const m = new THREE.Mesh(geo, g.userData.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); g.userData.body = m; }
  }, e => console.warn('meeple', e));
}

/* ---------- pieces & effects ---------- */
function sync(S) {
  curS = S;
  for (const p of S.P) for (const kind of ['P', 'B']) {
    const k = kind === 'P' ? p.pos : p.bpos, { x, z } = wpos(k);
    PM[p.id + kind].position.set(x, tileTop[k], z); PM[p.id + kind].rotation.set(0, 0, 0);
  }
}
async function hop(pid, kind, from, to) {
  const m = PM[pid + kind], a = wpos(from), b = wpos(to), ya = tileTop[from], yb = tileTop[to];
  await tween(190, t => { const e = easeIO(t); m.position.set(lerp(a.x, b.x, e), lerp(ya, yb, e) + Math.sin(Math.PI * t) * .38, lerp(a.z, b.z, e)); });
}
async function lunge(pid, kind, from, target) {
  const m = PM[pid + kind], a = wpos(from), b = wpos(target), y = tileTop[from];
  await tween(150, t => { const e = easeOut(t) * .45; m.position.set(lerp(a.x, b.x, e), y + Math.sin(Math.PI * t) * .12, lerp(a.z, b.z, e)); });
  await tween(130, t => { const e = (1 - t) * .45; m.position.set(lerp(a.x, b.x, e), y, lerp(a.z, b.z, e)); });
}
function flash(pid, kind, hex) {
  const mat = PM[pid + kind].userData.mat; mat.emissive.setHex(hex);
  tween(450, t => { mat.emissiveIntensity = 1 - t; }).then(() => { mat.emissive.setHex(0); });
}
function fx(k, text, cls) {
  const color = cls === 'blk' ? '#8ec9f0' : '#ff7a7a', s = labelSprite(text, color, .85), { x, z } = wpos(k), y0 = tileTop[k] + 1.55;
  s.position.set(x, y0, z); s.material = s.material.clone(); fxGroup.add(s);
  tween(1000, t => { s.position.y = y0 + t * .7; s.material.opacity = 1 - Math.max(0, (t - .45) / .55); }).then(() => { fxGroup.remove(s); s.material.dispose(); });
}
/* trail dots for the moving side; reach cells and target ring when `live` */
function overlay(S, live, sel) {
  for (const c of [...ovGroup.children]) ovGroup.remove(c);
  if (!S || S.phase !== 'combat' || !S.trail) return;
  const me = S.P[S.cur];
  for (const kind of ['P', 'B']) for (const k of S.trail[kind].slice(0, -1)) { const d = new THREE.Mesh(GEO.dot, MAT.trail[me.id]); const { x, z } = wpos(k); d.position.set(x + (kind === 'B' ? .18 : 0), tileTop[k] + .09, z); ovGroup.add(d); }
  if (!live) return;
  const R = E.reach(S, sel); if (!R) return;
  { const r = new THREE.Mesh(GEO.selRing, MAT.sel), { x, z } = wpos(R.from); r.position.set(x, tileTop[R.from] + .015, z); ovGroup.add(r); }
  for (let k = 0; k < E.N; k++) {
    if (R.D.dist[k] <= 0) continue;
    const { x, z } = wpos(k), y = tileTop[k] + .014;
    const f = new THREE.Mesh(GEO.hexFill, MAT.reach); f.position.set(x, y, z);
    const l = new THREE.Mesh(GEO.hexRing, MAT.reachLine); l.position.set(x, y + .002, z);
    const s = labelSprite(String(R.D.dist[k]), '#ffffff', .66); s.position.set(x, y + .42, z); ovGroup.add(f, l, s);
  }
  if (E.canAttack(S, sel)) { const op = S.P[1 - S.cur], r = new THREE.Mesh(GEO.tgtRing, MAT.target), { x, z } = wpos(op.pos); r.position.set(x, tileTop[op.pos] + .02, z); ovGroup.add(r); }
}

/* ---------- dice ---------- */
const V6 = [3, 4, 1, 6, 2, 5];
let N6 = null;
const DSTY = [{ body: '#e9e2d2', pip: '#22180a', d12: 0xc8920e, num: '#2b1d04' }, { body: '#2b2338', pip: '#ece6f6', d12: 0x55367f, num: '#eee8f8' }];
const PIPS = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] };
const pipCache = {}, numCache = {};
function pipTex(v, owner) {
  const key = v + '|' + owner; if (pipCache[key]) return pipCache[key];
  const st = DSTY[owner], c = cnv(128), x = c.getContext('2d'); x.fillStyle = st.body; x.fillRect(0, 0, 128, 128);
  const g = x.createRadialGradient(64, 64, 30, 64, 64, 92); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  for (const [a, b] of PIPS[v]) { x.fillStyle = st.pip; x.beginPath(); x.arc(a * 32, b * 32, v === 1 ? 15 : 11.5, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return (pipCache[key] = t);
}
function numMat(n, color) {
  const key = n + '|' + color; if (numCache[key]) return numCache[key];
  const c = cnv(128), x = c.getContext('2d'); x.fillStyle = color; x.font = `${n >= 10 ? 78 : 92}px "Dela Gothic One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 64);
  if (n === 6 || n === 9) x.fillRect(40, 110, 48, 8);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  return (numCache[key] = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}
function makeDie(type, owner) {
  if (!N6) N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(a[0], a[1], a[2]));
  const g = new THREE.Group(); let rest, normalOf;
  if (type === 'd6') {
    const mats = V6.map(v => new THREE.MeshStandardMaterial({ map: pipTex(v, owner), roughness: .3 }));
    const m = new THREE.Mesh(GEO.d6, mats); m.castShadow = true; g.add(m); rest = .21; normalOf = v => N6[V6.indexOf(v)];
  } else {
    const m = new THREE.Mesh(GEO.d12, new THREE.MeshStandardMaterial({ color: lin(DSTY[owner].d12), flatShading: true, roughness: .4, metalness: 0 })); m.castShadow = true; g.add(m);
    const pg = new THREE.PlaneGeometry(.26, .26);
    for (const f of GEO.d12faces) { const d = new THREE.Mesh(pg, numMat(f.num, DSTY[owner].num)); d.position.copy(f.c).multiplyScalar(1.004); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.n); g.add(d); }
    rest = GEO.d12faces[0].c.length(); normalOf = v => GEO.d12faces.find(f => f.num === v).n;
  }
  g.scale.setScalar(DS); g.userData = { rest: rest * DS, normalOf }; return g;
}
function clearDice() { for (const c of [...diceGroup.children]) diceGroup.remove(c); DICE = [[], []]; }
/* specs: [{type:'d6'|'d12', value, owner}] — each owner's dice tumble into their tray */
function roll(specs) {
  clearDice();
  const proms = [];
  for (const o of [0, 1]) {
    const mine = specs.filter(s => s.owner === o), n = mine.length, T = TRAY[o], sg = o === 0 ? 1 : -1;
    mine.forEach((sp, i) => {
      const g = makeDie(sp.type, o), off = (i - (n - 1) / 2) * 1.15 * sg;
      const ex = T.c[0] + TRAY_DIR[0] * off, ez = T.c[1] + TRAY_DIR[1] * off, ey = TRAY_Y + g.userData.rest;
      const sx = ex + T.n[0] * 4, sz = ez + T.n[1] * 4, sy = 4;
      const up = new THREE.Vector3(0, 1, 0), qEnd = new THREE.Quaternion().setFromUnitVectors(g.userData.normalOf(sp.value), up);
      qEnd.premultiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 6 + (o ? Math.PI : 0)));
      const axis = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), spin = 9 + Math.random() * 6;
      g.position.set(sx, sy, sz); g.quaternion.copy(qEnd); diceGroup.add(g); DICE[o].push(g);
      const qs = new THREE.Quaternion();
      proms.push(sleep(i * 90).then(() => tween(1350, t => {
        const e = easeOut(t); g.position.x = lerp(sx, ex, e); g.position.z = lerp(sz, ez, e);
        g.position.y = ey + (sy - ey) * Math.pow(1 - t, 2) * Math.abs(Math.cos(2.5 * Math.PI * t));
        qs.setFromAxisAngle(axis, spin * Math.pow(1 - t, 2.2)); g.quaternion.copy(qEnd).multiply(qs);
      })));
    });
  }
  return Promise.all(proms);
}
/* place dice at rest without animation (after a resync) */
function placeDice(specs) {
  clearDice();
  for (const o of [0, 1]) {
    const mine = specs.filter(s => s.owner === o), n = mine.length, T = TRAY[o], sg = o === 0 ? 1 : -1;
    mine.forEach((sp, i) => {
      const g = makeDie(sp.type, o), off = (i - (n - 1) / 2) * 1.15 * sg, up = new THREE.Vector3(0, 1, 0);
      g.position.set(T.c[0] + TRAY_DIR[0] * off, TRAY_Y + g.userData.rest, T.c[1] + TRAY_DIR[1] * off);
      g.quaternion.setFromUnitVectors(g.userData.normalOf(sp.value), up).premultiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 6 + (o ? Math.PI : 0)));
      diceGroup.add(g); DICE[o].push(g);
    });
  }
}
function sinkDice() {
  const all = DICE[0].concat(DICE[1]); if (!all.length) return Promise.resolve();
  return Promise.all(all.map(g => { const s0 = g.scale.x; return tween(320, t => { g.scale.setScalar(s0 * (1 - t)); }); })).then(clearDice);
}

function setBoard(S) { buildBoard(S); clearDice(); sync(S); setBeastTop(0, '?'); setBeastTop(1, '?'); overlay(null); }

root.View = {
  init, setBoard, sync, overlay, hop, lunge, flash, fx, roll, placeDice, sinkDice, clearDice, setBeastTop, setSeat, resetCam,
  set onPick(fn) { onPick = fn; }, sleep, SEAT_CSS
};
})(window);
