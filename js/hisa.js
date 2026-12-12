/* 3D sprehod skozi hišo – scroll vodi kamero, gradnjo in dva delavca.
   Poglavja (p = 0..1 napredek drsenja skozi .tura):
   0.00–0.15 montaža  · 0.15–0.27 vhod · 0.27–0.40 pleskanje
   0.40–0.55 estrih + keramika · 0.55–0.69 zidava · 0.69–0.81 zadnja vrata
   0.81–0.95 fasada · 0.95–1 končana hiša */
import * as THREE from '../vendor/three.min.js';

const tura = document.getElementById('tura');
const oder = document.getElementById('oder');
const platno = document.getElementById('platno');

// ---------- pomožne ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p, a, b) => cl((p - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
let seme = 11;
const rnd = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- renderer ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: platno, antialias: true, powerPreference: 'high-performance' });
} catch (e) { throw e; }
const mobi = matchMedia('(max-width: 760px)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobi ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 400);

// okoliška svetloba za odboje
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = .38;

// ---------- nebo (zlata ura) ----------
const NEBO_HOR = new THREE.Color(0xd9a77a);
scene.fog = new THREE.Fog(0xa98c74, 38, 150);
const nebo = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { vrh: { value: new THREE.Color(0x1b2638) }, sred: { value: new THREE.Color(0x5d6f8a) }, hor: { value: NEBO_HOR }, son: { value: V(.55, .12, -.83).normalize() } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 vrh, sred, hor, son; varying vec3 vP;
    void main(){ float h = vP.y;
      vec3 c = mix(hor, sred, smoothstep(0.0, .25, h)); c = mix(c, vrh, smoothstep(.25, .9, h));
      c = mix(c, vec3(.16,.14,.12), smoothstep(0.0, -.08, h));
      float s = max(dot(vP, son), 0.); c += vec3(1.,.75,.45) * (pow(s, 600.) * 2. + pow(s, 12.) * .25);
      gl_FragColor = vec4(c, 1.); }`
}));
scene.add(nebo);

// ---------- luči ----------
const hemi = new THREE.HemisphereLight(0xc6d6ee, 0x5a4a38, .75);
scene.add(hemi);
const sonce = new THREE.DirectionalLight(0xffd2a1, 3.4);
sonce.position.set(14, 16, 12);
sonce.castShadow = true;
sonce.shadow.mapSize.set(mobi ? 1024 : 2048, mobi ? 1024 : 2048);
Object.assign(sonce.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 70 });
sonce.shadow.bias = -0.0004; sonce.shadow.normalBias = .03; sonce.shadow.radius = 3;
scene.add(sonce);
const notri = new THREE.PointLight(0xffe2b8, 0, 14, 1.4);
notri.position.set(0, 2.75, .5); scene.add(notri);
const notri2 = new THREE.PointLight(0xffe2b8, 0, 12, 1.4);
notri2.position.set(-2.5, 2.75, -2.5); scene.add(notri2);

// ---------- proceduralne teksture ----------
function platnoTex(w, h, risi) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  risi(c.getContext('2d'), w, h); return c;
}
function tex(canvas, rx = 1, ry = 1, barvna = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (barvna) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function sum(g, w, h, n, a, svetlo = true, vel = 2) {
  for (let i = 0; i < n; i++) {
    const v = svetlo ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rnd() * a})`;
    g.fillRect(rnd() * w, rnd() * h, rnd() * vel + .5, rnd() * vel + .5);
  }
}
function lise(g, w, h, n, r, a, barva = '0,0,0') {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, rr = r * (.4 + rnd());
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(${barva},${a * rnd()})`); gr.addColorStop(1, `rgba(${barva},0)`);
    g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
}
// omet (zunanji / panel)
const cOmet = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 40, 90, .05); sum(g, w, h, 26000, .14, false, 1.6); sum(g, w, h, 12000, .2, true, 1.4);
});
// groba notranja stena (neopleskana)
const cGrobo = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#8a8680'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 60, 70, .22); lise(g, w, h, 30, 60, .12, '255,255,255');
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,255,255,${rnd() * .08})`; g.lineWidth = 8 + rnd() * 20; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.arc(x, y, 30 + rnd() * 60, rnd() * 6, rnd() * 6); g.stroke(); }
  sum(g, w, h, 18000, .18, false, 1.5);
});
// beton
const cBeton = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#9a9894'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 80, 60, .16); lise(g, w, h, 40, 50, .1, '255,255,255');
  sum(g, w, h, 30000, .22, false, 1.5); sum(g, w, h, 8000, .15, true, 1.2);
});
// strešniki
const cStreha = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#2b2d31'; g.fillRect(0, 0, w, h);
  const vr = 16, st = 8;
  for (let r = 0; r < vr; r++) for (let s = 0; s < st + 1; s++) {
    const x = s * w / st + (r % 2 ? w / st / 2 : 0) - w / st / 2, y = r * h / vr;
    const gr = g.createLinearGradient(0, y, 0, y + h / vr);
    const l = 38 + rnd() * 10;
    gr.addColorStop(0, `rgb(${l - 14},${l - 12},${l - 10})`); gr.addColorStop(.85, `rgb(${l + 8},${l + 9},${l + 12})`); gr.addColorStop(1, `rgb(${l - 22},${l - 20},${l - 18})`);
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 2, y, w / st - 4, h / vr - 1, [0, 0, 8, 8]); g.fill();
  }
  sum(g, w, h, 8000, .08, true, 1.2);
});
// les (vrata)
const cLes = platnoTex(256, 512, (g, w, h) => {
  g.fillStyle = '#6a4329'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) { const x = rnd() * w; g.strokeStyle = `rgba(${rnd() > .5 ? '30,15,5' : '160,110,70'},${rnd() * .25})`; g.lineWidth = rnd() * 3 + .5; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * .02 + i) * 4, y); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(28, 30, w - 56, h * .42); g.strokeRect(28, h * .5, w - 56, h * .44);
});
// opeka
const cOpeka = platnoTex(128, 64, (g, w, h) => {
  g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 20, 20, .25); sum(g, w, h, 3000, .3, false, 1.4); sum(g, w, h, 1000, .2, true, 1);
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2);
});
// keramika (svetel marmor)
const cKer = platnoTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f2efe9'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 18, 60, .06);
  for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(120,115,110,${.05 + rnd() * .12})`; g.lineWidth = .6 + rnd() * 1.2; g.beginPath(); let x = rnd() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (rnd() - .5) * 30; y += 12 + rnd() * 20; g.lineTo(x, y); } g.stroke(); }
});
// trava
const cTrava = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#4f5f33'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 80, 70, .25); lise(g, w, h, 60, 60, .12, '200,190,110');
  for (let i = 0; i < 30000; i++) { const l = rnd(); g.fillStyle = `rgba(${l > .5 ? '140,160,80' : '30,45,20'},${rnd() * .5})`; g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3); }
});
// gramoz/zemlja parcele
const cZemlja = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6b6156'; g.fillRect(0, 0, w, h);
  lise(g, w, h, 70, 60, .2); for (let i = 0; i < 14000; i++) { const l = 80 + rnd() * 120; g.fillStyle = `rgba(${l},${l - 6},${l - 14},${.4 + rnd() * .5})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 2.2 + .4, 0, 7); g.fill(); }
});
// EPS
const cEPS = platnoTex(256, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) { g.strokeStyle = `rgba(0,0,0,${rnd() * .06})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 2 + rnd() * 3, 0, 7); g.stroke(); }
});

// ---------- materiali ----------
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, metalness: 0, ...o });
const tOmet = tex(cOmet, 2, 1), bOmet = tex(cOmet, 2, 1, false);
const mat = {
  trava: M(0xffffff, { map: tex(cTrava, 60, 60), roughness: 1 }),
  zemlja: M(0xffffff, { map: tex(cZemlja, 5, 4), bumpMap: tex(cZemlja, 5, 4, false), bumpScale: 1.2, roughness: 1 }),
  plosca: M(0xffffff, { map: tex(cBeton, 3, 3), bumpMap: tex(cBeton, 3, 3, false), bumpScale: .6 }),
  stena: M(0xd9d3c8, { map: tOmet, bumpMap: bOmet, bumpScale: .8 }),
  streha: M(0xffffff, { map: tex(cStreha, 3, 2), bumpMap: tex(cStreha, 3, 2, false), bumpScale: 2.5, roughness: .7, metalness: .1 }),
  okvir: M(0x2a2c30, { roughness: .45, metalness: .3 }),
  steklo: new THREE.MeshPhysicalMaterial({ color: 0x8aa3b5, roughness: .04, metalness: .1, transparent: true, opacity: .42, envMapIntensity: 1.6 }),
  vrata: M(0xffffff, { map: tex(cLes), roughness: .55 }),
  kljuka: M(0xd8d8d8, { metalness: .9, roughness: .25 }),
  omet: M(0xffffff, { map: tex(cGrobo, 3, 1.2), bumpMap: tex(cGrobo, 3, 1.2, false), bumpScale: 2, roughness: 1 }),
  barva: M(0xf1ece2, { roughness: .95 }),
  rum: M(0xf5b820, { roughness: .5 }),
  estrih: M(0xffffff, { map: tex(cBeton, 4, 3), transparent: true, opacity: 0, roughness: .95 }),
  strop: M(0xece8df),
  oder: M(0xe0a816, { roughness: .4, metalness: .55 }),
  les: M(0xa98454, { roughness: .9 }),
  letev: M(0xe9e4da, { roughness: .6 }),
};
const FASADA = new THREE.Color(0xe9dcc2);
const PANEL = new THREE.Color(0xd9d3c8);

// ---------- okolica ----------
const tla = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat.trava);
tla.rotation.x = -Math.PI / 2; tla.receiveShadow = true; scene.add(tla);
const parcela = new THREE.Mesh(new THREE.PlaneGeometry(24, 22), mat.zemlja);
parcela.rotation.x = -Math.PI / 2; parcela.position.y = .01; parcela.receiveShadow = true; scene.add(parcela);

// dimenzije hiše
const W = 10, D = 8, H = 3, T = .3;
const plosca = new THREE.Mesh(new THREE.BoxGeometry(W + .8, .3, D + .8), mat.plosca);
plosca.position.y = .15; plosca.receiveShadow = true; plosca.castShadow = true; scene.add(plosca);
const Y0 = .3;

// drevesa
const deblo = M(0x4a3626), krosnje = [M(0x3f5a2a, { flatShading: true }), M(0x50692f, { flatShading: true }), M(0x34502a, { flatShading: true })];
for (let i = 0; i < 46; i++) {
  const a = rnd() * Math.PI * 2, r = 19 + rnd() * 40;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (z > 10 && Math.abs(x) < 16) continue;            // pogled od spredaj ostane odprt
  const g = new THREE.Group(), s = .8 + rnd() * .9;
  const d = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 2.4, 6), deblo); d.position.y = 1.2; g.add(d);
  const k = krosnje[i % 3];
  if (rnd() > .45) {                                    // listavec
    for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + rnd() * .6, 1), k); c.position.set((rnd() - .5) * 1.2, 3 + rnd() * 1.2, (rnd() - .5) * 1.2); g.add(c); }
  } else {                                               // iglavec
    for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.5 - j * .35, 2, 7), k); c.position.y = 2.2 + j * 1.1; g.add(c); }
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rnd() * 6;
  g.traverse(o => { if (o.isMesh) { o.castShadow = r < 26; } });
  scene.add(g);
}

// stena z odprtinami (lokalno: dolžina po x, debelina po z)
function stena(len, h, t, odprtine, material = mat.stena) {
  const g = new THREE.Group();
  const kos = (x0, x1, y0, y1) => {
    if (x1 - x0 < .001 || y1 - y0 < .001) return;
    const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, t);
    const uv = geo.attributes.uv;                          // UV po metrih, da omet ni raztegnjen
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 4, uv.getY(i) * (y1 - y0) / 3);
    const m = new THREE.Mesh(geo, material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    m.castShadow = m.receiveShadow = true; g.add(m);
  };
  const o = [...odprtine].sort((a, b) => a.x - b.x);
  let x = -len / 2;
  for (const op of o) {
    const a = op.x - op.w / 2, b = op.x + op.w / 2;
    kos(x, a, 0, h); kos(a, b, 0, op.y); kos(a, b, op.y + op.h, h);
    if (op.okno) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(op.w, op.h, .02), mat.steklo);
      s.position.set(op.x, op.y + op.h / 2, 0); g.add(s);
      const okv = (w, hh, x, y) => { const f = new THREE.Mesh(new THREE.BoxGeometry(w, hh, .12), mat.okvir); f.position.set(x, y, 0); f.castShadow = true; g.add(f); };
      okv(op.w, .07, op.x, op.y + .035); okv(op.w, .07, op.x, op.y + op.h - .035);
      okv(.07, op.h, a + .035, op.y + op.h / 2); okv(.07, op.h, b - .035, op.y + op.h / 2); okv(.05, op.h, op.x, op.y + op.h / 2);
      const pol = new THREE.Mesh(new THREE.BoxGeometry(op.w + .1, .04, t + .16), mat.letev); pol.position.set(op.x, op.y - .02, 0); g.add(pol);
    }
    x = b;
  }
  kos(x, len / 2, 0, h);
  return g;
}
const okno = (x, w = 1.4) => ({ x, w, y: .95, h: 1.3, okno: true });
const sprednja = stena(W + T, H, T, [{ x: 0, w: 1.2, y: 0, h: 2.25 }, okno(-3), okno(3)]);
const zadnja = stena(W + T, H, T, [{ x: -2, w: 1.1, y: 0, h: 2.25 }, okno(2.6)]);
const leva = stena(D - T, H, T, []);
const desna = stena(D - T, H, T, [okno(-1.8, 1.6), okno(1.8, 1.6)]);

const RH = 2.1;
function zatrep() {
  const s = new THREE.Shape();
  s.moveTo(-D / 2 - T / 2, 0); s.lineTo(D / 2 + T / 2, 0); s.lineTo(0, RH); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
  g.translate(0, 0, -T / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 3);
  const m = new THREE.Mesh(g, mat.stena); m.castShadow = m.receiveShadow = true; m.position.y = H;
  return m;
}
leva.add(zatrep()); desna.add(zatrep());

const panele = [];
function postavi(g, x, z, rotY, red) {
  const p = new THREE.Group(); p.add(g);
  p.userData = { cilj: V(x, Y0, z), rotY, red };
  p.rotation.y = rotY; scene.add(p); panele.push(p);
  return p;
}
postavi(zadnja, 0, -D / 2, 0, 0);
postavi(leva, -W / 2, 0, Math.PI / 2, 1);
postavi(desna, W / 2, 0, -Math.PI / 2, 2);
postavi(sprednja, 0, D / 2, 0, 3);
const strop = new THREE.Mesh(new THREE.BoxGeometry(W, .12, D), mat.strop);
strop.receiveShadow = strop.castShadow = true;
postavi(strop, 0, 0, 0, 4); strop.position.set(0, H - .06, 0);
// stropna luč
const luc = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .06, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe6c0, emissiveIntensity: 0 }));
luc.position.set(0, -.09, .5); strop.add(luc);

const nag = Math.atan2(RH, D / 2);
const dolz = Math.hypot(RH, D / 2) + .55;
function polStrehe(znak) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(W + 1.1, .18, dolz), mat.streha);
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  m.position.z = znak * dolz / 2;
  // žleb
  const zleb = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, W + 1.1, 10, 1, true, 0, Math.PI), mat.okvir);
  zleb.rotation.z = Math.PI / 2; zleb.position.set(0, -.05, znak * dolz); g.add(zleb);
  g.rotation.x = znak * nag; g.position.y = H + RH + .05;
  return g;
}
postavi(polStrehe(1), 0, 0, 0, 5);
const streha2 = postavi(polStrehe(-1), 0, 0, 0, 6);
const sleme = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, W + 1.1, 12), mat.streha);
sleme.rotation.z = Math.PI / 2; sleme.position.y = H + RH + .12; streha2.add(sleme);
const dimnik = new THREE.Mesh(new THREE.BoxGeometry(.55, 1.3, .55), M(0x8b4a36, { map: tex(cOpeka, 2, 4) }));
dimnik.castShadow = true; streha2.add(dimnik); dimnik.position.set(2.8, H + RH - .5, -1.3);

// ---------- vrata ----------
function vrataKrilo(w, h) {
  const tecaj = new THREE.Group();
  const k = new THREE.Mesh(new THREE.BoxGeometry(w - .04, h - .02, .06), mat.vrata);
  k.position.set(w / 2, h / 2, 0); k.castShadow = true; tecaj.add(k);
  for (const z of [.05, -.05]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(.16, .025, .03), mat.kljuka); r.position.set(w - .16, 1.05, z); tecaj.add(r);
  }
  const okv = new THREE.Mesh(new THREE.BoxGeometry(.06, h, .14), mat.okvir); okv.position.set(0, h / 2, 0); tecaj.add(okv);
  return tecaj;
}
const vrata1 = vrataKrilo(1.2, 2.25); vrata1.position.set(-.6, 0, 0); sprednja.add(vrata1);
const vrata2 = vrataKrilo(1.1, 2.25); vrata2.position.set(-2.55, 0, 0); zadnja.add(vrata2);

// ---------- notranjost ----------
const notranje = new THREE.Group(); scene.add(notranje);
const LX = -W / 2 + T / 2 + .012;
const ometL = new THREE.Mesh(new THREE.PlaneGeometry(D - T - .02, H - .14), mat.omet);
ometL.rotation.y = Math.PI / 2; ometL.position.set(LX, Y0 + (H - .14) / 2, 0); notranje.add(ometL);
const barvaG = new THREE.PlaneGeometry(D - T - .02, H - .14); barvaG.translate((D - T - .02) / 2, 0, 0);
const barvaL = new THREE.Mesh(barvaG, mat.barva);
barvaL.rotation.y = Math.PI / 2; barvaL.position.set(LX + .004, Y0 + (H - .14) / 2, (D - T - .02) / 2);
barvaL.scale.x = .0001; barvaL.receiveShadow = true; notranje.add(barvaL);
// mokri rob barve
const rob = new THREE.Mesh(new THREE.PlaneGeometry(.12, H - .14), M(0xfaf6ee, { roughness: .3 }));
rob.rotation.y = Math.PI / 2; notranje.add(rob);
// valjček (glava) + ročaj, ki ga drži delavec
const valj = new THREE.Group();
const vRoll = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, .4, 20), M(0xf3efe6, { roughness: 1 }));
vRoll.rotation.x = Math.PI / 2; valj.add(vRoll);
const vNos = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .44), mat.okvir); vNos.position.x = .06; valj.add(vNos);
notranje.add(valj);
const rocaj = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1, 8), mat.rum); notranje.add(rocaj);
const vedro = new THREE.Mesh(new THREE.CylinderGeometry(.18, .15, .32, 24), M(0xf2f2f2, { roughness: .4 }));
vedro.position.set(-4.0, Y0 + .16, 2.9); vedro.castShadow = true; notranje.add(vedro);
const vedroB = new THREE.Mesh(new THREE.CircleGeometry(.17, 24), mat.barva); vedroB.rotation.x = -Math.PI / 2; vedroB.position.y = .15; vedro.add(vedroB);

// estrih + ploščice
const estrih = new THREE.Mesh(new THREE.BoxGeometry(W - T, .06, D - T), mat.estrih);
estrih.position.set(0, Y0 + .03, 0); estrih.receiveShadow = true; notranje.add(estrih);
const TS = .6, TC = Math.floor((W - T) / TS), TR = Math.floor((D - T) / TS);
const ploscice = new THREE.InstancedMesh(new THREE.BoxGeometry(TS - .02, .025, TS - .02), M(0xffffff, { map: tex(cKer), roughness: .22, metalness: 0 }), TC * TR);
ploscice.receiveShadow = true;
const pData = [];
const ox = -(TC * TS) / 2 + TS / 2, oz = -(TR * TS) / 2 + TS / 2;
const PSTART = V(-4.6, 0, 3.6), PDIR = V(9, 0, -7).normalize();
for (let i = 0; i < TC; i++) for (let j = 0; j < TR; j++) {
  const x = ox + i * TS, z = oz + j * TS;
  pData.push({ x, z, d: Math.hypot(x - PSTART.x, z - PSTART.z), rot: Math.floor(rnd() * 4) });
  ploscice.setColorAt(pData.length - 1, new THREE.Color().setHSL(.09, .08, .9 + rnd() * .06));
}
const pMax = Math.max(...pData.map(p => p.d));
notranje.add(ploscice);
// fugirna masa pod ploščicami
const fuga = new THREE.Mesh(new THREE.PlaneGeometry(TC * TS, TR * TS), M(0x8d8a85));
fuga.rotation.x = -Math.PI / 2; fuga.position.y = Y0 + .062; fuga.visible = false; notranje.add(fuga);
// talne letve
for (const [w, x, z, r] of [[W - T, 0, D / 2 - T / 2 - .01, 0], [W - T, 0, -D / 2 + T / 2 + .01, 0], [D - T, W / 2 - T / 2 - .01, 0, Math.PI / 2]]) {
  const l = new THREE.Mesh(new THREE.BoxGeometry(w, .08, .015), mat.letev); l.position.set(x, Y0 + .1, z); l.rotation.y = r; notranje.add(l);
}

// predelna stena iz opeke
const BX = 2.3, BZ0 = -D / 2 + T / 2, BZ1 = .4;
const BL = .25, BH = .125, BRows = Math.floor((H - .14) / BH), BCols = Math.ceil((BZ1 - BZ0) / BL);
const opeka = new THREE.InstancedMesh(new THREE.BoxGeometry(.115, BH - .014, BL - .014), M(0xffffff, { map: tex(cOpeka), bumpMap: tex(cOpeka, 1, 1, false), bumpScale: 2, roughness: .95 }), BRows * BCols);
opeka.castShadow = opeka.receiveShadow = true;
const oData = [];
for (let r = 0; r < BRows; r++) for (let c = 0; c < BCols; c++) {
  let z = BZ0 + BL / 2 + c * BL + (r % 2 ? BL / 2 : 0);
  if (z > BZ1 - BL / 2 + .01) z = BZ1 - BL / 2;
  oData.push({ x: BX, y: Y0 + BH / 2 + r * BH, z, r });
  opeka.setColorAt(oData.length - 1, new THREE.Color().setHSL(.035 + rnd() * .015, .55, .4 + rnd() * .08));
}
notranje.add(opeka);
const malta = new THREE.Mesh(new THREE.BoxGeometry(.1, 1, BZ1 - BZ0 - .02), M(0xb7b2a8)); // malta med opeko
malta.position.set(BX, 0, (BZ0 + BZ1) / 2); notranje.add(malta);

// fasada: EPS plošče na zadnji steni
const FZ = -D / 2 - T / 2 - .06;
const fPlosce = [];
for (let r = 0; r < Math.ceil(H / .5); r++) {
  const off = r % 2 ? .5 : 0;
  for (let x = -(W + T) / 2 - off; x < (W + T) / 2; x += 1) {
    const x0 = Math.max(x, -(W + T) / 2), x1 = Math.min(x + 1, (W + T) / 2);
    const y0 = r * .5, y1 = Math.min(y0 + .5, H);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if ((cx > -2.55 && cx < -1.45 && cy < 2.25) || (cx > 1.9 && cx < 3.3 && cy > .95 && cy < 2.25)) continue;
    fPlosce.push({ x: cx, y: cy, w: x1 - x0 - .012, h: y1 - y0 - .012, r, o: (r * 13 + (cx + 6) * 1.7) / 98 });
  }
}
const eps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .12), M(0xffffff, { map: tex(cEPS), roughness: .95 }), fPlosce.length);
eps.castShadow = eps.receiveShadow = true;
const C_EPS = new THREE.Color(0xf4f3ef), C_MRE = new THREE.Color(0xc8d3bd);
scene.add(eps);

// gradbeni oder
const oderG = new THREE.Group(); scene.add(oderG);
const cevi = [];
const cev = (a, b, r = .028) => {
  const v = new THREE.Vector3().subVectors(b, a), len = v.length();
  const g = new THREE.CylinderGeometry(r, r, len, 8);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()), V(1, 1, 1));
  g.applyMatrix4(m); cevi.push(g);
};
const OZ1 = FZ - .45, OZ2 = FZ - 1.35;
for (let x = -5; x <= 5; x += 2.5) { cev(V(x, 0, OZ1), V(x, 4.2, OZ1)); cev(V(x, 0, OZ2), V(x, 4.2, OZ2)); }
for (const y of [1.3, 2.6, 3.9]) {
  cev(V(-5, y, OZ1), V(5, y, OZ1)); cev(V(-5, y, OZ2), V(5, y, OZ2));
  for (let x = -5; x <= 5; x += 2.5) cev(V(x, y, OZ1), V(x, y, OZ2), .022);
  for (let x = -5; x < 5; x += 1.25) { const d = new THREE.Mesh(new THREE.BoxGeometry(1.2, .045, .85), mat.les); d.position.set(x + .625, y + .045, (OZ1 + OZ2) / 2); d.castShadow = d.receiveShadow = true; oderG.add(d); }
}
for (let x = -5; x < 5; x += 2.5) cev(V(x, .1, OZ2), V(x + 2.5, 2.5, OZ2), .02);
const oderM = new THREE.Mesh(THREE.mergeGeometries(cevi), mat.oder); oderM.castShadow = true; oderG.add(oderM);
oderG.position.y = Y0;

// ---------- žerjav (rešetkast) ----------
const zerjav = new THREE.Group(); scene.add(zerjav);
{
  const gs = [], c = (a, b, r = .04) => { const v = new THREE.Vector3().subVectors(b, a), len = v.length(); const g = new THREE.CylinderGeometry(r, r, len, 5); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()), V(1, 1, 1))); gs.push(g); };
  const s = .35, HT = 14;
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) c(V(x, 0, z), V(x, HT, z), .05);
  for (let y = 0; y < HT; y += .9) { c(V(-s, y, -s), V(s, y + .9, -s)); c(V(s, y, s), V(-s, y + .9, s)); c(V(s, y, -s), V(s, y + .9, s)); c(V(-s, y, s), V(-s, y + .9, -s)); }
  for (let x = -12; x < 4; x += 1) { c(V(x, HT, -.3), V(x + 1, HT, -.3)); c(V(x, HT, .3), V(x + 1, HT, .3)); c(V(x, HT + .6, 0), V(x + 1, HT + .6, 0)); c(V(x, HT, -.3), V(x + .5, HT + .6, 0)); c(V(x + 1, HT, .3), V(x + .5, HT + .6, 0)); }
  const m = new THREE.Mesh(THREE.mergeGeometries(gs), mat.oder); m.castShadow = true; zerjav.add(m);
  const utez = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, .9), mat.plosca); utez.position.set(3.2, HT - .3, 0); zerjav.add(utez);
  const kab = new THREE.Mesh(new THREE.BoxGeometry(1, .9, .9), M(0x2c3036, { roughness: .4 })); kab.position.set(.9, HT - .6, 0); zerjav.add(kab);
}
const vrv = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 6), M(0x111111)); zerjav.add(vrv);
const kavelj = new THREE.Mesh(new THREE.BoxGeometry(.3, .25, .2), mat.rum); zerjav.add(kavelj);
zerjav.position.set(-11, 0, -9);

// ---------- gradbiščna oprema ----------
function mesalec() {
  const g = new THREE.Group();
  const boben = new THREE.Mesh(new THREE.CylinderGeometry(.32, .45, .8, 20), M(0xd8442e, { roughness: .45, metalness: .3 }));
  boben.rotation.z = .9; boben.position.y = .95; g.add(boben);
  const ust = new THREE.Mesh(new THREE.CylinderGeometry(.2, .32, .3, 20), M(0xd8442e, { roughness: .45, metalness: .3 }));
  ust.rotation.z = .9; ust.position.set(-.42, 1.23, 0); g.add(ust);
  const nog = new THREE.Mesh(new THREE.BoxGeometry(.08, .9, .9), mat.okvir); nog.position.y = .45; g.add(nog);
  for (const z of [-.42, .42]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .08, 16), M(0x1a1a1a)); k.rotation.x = Math.PI / 2; k.position.set(.2, .18, z); g.add(k); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const mes = mesalec(); mes.position.set(-7.4, 0, 6.2); mes.rotation.y = .6; scene.add(mes);
// paleta z EPS ploščami in vreče
const paleta = new THREE.Group();
const pal = new THREE.Mesh(new THREE.BoxGeometry(1.2, .14, 1), mat.les); pal.position.y = .07; paleta.add(pal);
const kup = new THREE.Mesh(new THREE.BoxGeometry(1.15, .9, .95), M(0xffffff, { map: tex(cEPS, 1, 4) })); kup.position.y = .6; paleta.add(kup);
const folija = new THREE.Mesh(new THREE.BoxGeometry(1.17, .25, .97), M(0x3d6fb8, { roughness: .4 })); folija.position.y = .8; paleta.add(folija);
paleta.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
paleta.position.set(-7.6, 0, -6.8); paleta.rotation.y = .3; scene.add(paleta);
const vrece = new THREE.Group();
for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(.7, .16, .45), M(0xcfc4ac)); v.position.set((i % 2) * .1, .08 + i * .16, (i % 2) * .1); v.rotation.y = (rnd() - .5) * .3; v.castShadow = true; vrece.add(v); }
vrece.position.set(7.4, 0, 6); scene.add(vrece);
// samokolnica
const sam = new THREE.Group();
{ const k = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .08, 16), M(0x1a1a1a)); k.rotation.z = Math.PI / 2; k.position.set(0, .22, .7); sam.add(k);
  const kor = new THREE.Mesh(new THREE.CylinderGeometry(.42, .28, .32, 4, 1, true), M(0x2f6e3b, { metalness: .5, roughness: .4, side: THREE.DoubleSide })); kor.rotation.y = Math.PI / 4; kor.scale.z = 1.4; kor.position.y = .55; sam.add(kor);
  for (const x of [-.25, .25]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6), mat.okvir); r.rotation.x = Math.PI / 2 - .25; r.position.set(x, .5, .05); sam.add(r); }
  sam.traverse(o => { if (o.isMesh) o.castShadow = true; }); }
sam.position.set(6.4, 0, 7.4); sam.rotation.y = -2.4; scene.add(sam);

// ---------- več detajlov okolice ----------
const XP = 12, ZP = 11;                                   // rob parcele
// lesena ograja z odprtino za dovoz
{
  const gs = [];
  const steb = (x, z) => { const g = new THREE.BoxGeometry(.09, 1.15, .09); g.translate(x, .575, z); gs.push(g); };
  const letev = (x1, z1, x2, z2, y) => { const len = Math.hypot(x2 - x1, z2 - z1); const g = new THREE.BoxGeometry(len, .07, .035); g.rotateY(-Math.atan2(z2 - z1, x2 - x1)); g.translate((x1 + x2) / 2, y, (z1 + z2) / 2); gs.push(g); };
  for (const [x1, z1, x2, z2] of [[-XP, -ZP, XP, -ZP], [XP, -ZP, XP, ZP], [XP, ZP, 2.2, ZP], [-2.2, ZP, -XP, ZP], [-XP, ZP, -XP, -ZP]]) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(len / 2);
    for (let i = 0; i <= n; i++) steb(lerp(x1, x2, i / n), lerp(z1, z2, i / n));
    letev(x1, z1, x2, z2, .45); letev(x1, z1, x2, z2, .95);
  }
  const ograja = new THREE.Mesh(THREE.mergeGeometries(gs), M(0x7a5c3e, { roughness: .95 }));
  ograja.castShadow = ograja.receiveShadow = true; scene.add(ograja);
}
// cesta in tlakovan dovoz
const cAsf = platnoTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3a3b3d'; g.fillRect(0, 0, w, h); sum(g, w, h, 40000, .25, true, 1.4); sum(g, w, h, 20000, .3, false, 1.4); lise(g, w, h, 30, 60, .15);
});
const cesta = new THREE.Mesh(new THREE.PlaneGeometry(260, 6), M(0xffffff, { map: tex(cAsf, 60, 1.4), roughness: .85 }));
cesta.rotation.x = -Math.PI / 2; cesta.position.set(0, .012, 15.5); cesta.receiveShadow = true; scene.add(cesta);
for (let x = -120; x < 120; x += 6) { const c = new THREE.Mesh(new THREE.PlaneGeometry(3, .14), M(0xe8e4d8, { roughness: .6 })); c.rotation.x = -Math.PI / 2; c.position.set(x, .016, 15.5); scene.add(c); }
const cTlak = platnoTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7d776f'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const l = 150 + rnd() * 40; g.fillStyle = `rgb(${l},${l - 6},${l - 14})`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
  sum(g, w, h, 6000, .2, false, 1.2);
});
const dovoz = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.4), M(0xffffff, { map: tex(cTlak, 2, 7), roughness: .9 }));
dovoz.rotation.x = -Math.PI / 2; dovoz.position.set(0, .018, 8.6); dovoz.receiveShadow = true; scene.add(dovoz);
// kup peska
const cPesek = platnoTex(256, 256, (g, w, h) => { g.fillStyle = '#b39a72'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const l = 120 + rnd() * 100; g.fillStyle = `rgba(${l},${l - 20},${l - 50},.7)`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } });
const pesek = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1, 28, 4), M(0xffffff, { map: tex(cPesek, 3, 1), bumpMap: tex(cPesek, 3, 1, false), bumpScale: 2, roughness: 1 }));
{ const pos = pesek.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < .49) { pos.setX(i, pos.getX(i) * (1 + (rnd() - .5) * .18)); pos.setZ(i, pos.getZ(i) * (1 + (rnd() - .5) * .18)); } } pesek.geometry.computeVertexNormals(); }
pesek.position.set(8.8, .5, -2.6); pesek.scale.set(1, .75, 1.2); pesek.castShadow = pesek.receiveShadow = true; scene.add(pesek);
const lopata = new THREE.Group();
{ const r = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1.1, 6), mat.les); r.position.y = .55; lopata.add(r);
  const l = new THREE.Mesh(new THREE.BoxGeometry(.22, .28, .02), mat.kljuka); l.position.y = -.05; lopata.add(l); }
lopata.position.set(8.0, .55, -2.2); lopata.rotation.set(.3, .4, .5); lopata.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(lopata);
// palete opeke
function paletaOpeke(x, z, r) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, .13, 1.1), mat.les); p.position.y = .065; g.add(p);
  const k = new THREE.Mesh(new THREE.BoxGeometry(1.0, .9, 1.0), M(0xb4603d, { map: tex(cOpeka, 4, 7), bumpMap: tex(cOpeka, 4, 7, false), bumpScale: 1.5 })); k.position.y = .58; g.add(k);
  const f = new THREE.Mesh(new THREE.BoxGeometry(1.02, .2, 1.02), M(0xdfe4e8, { transparent: true, opacity: .45, roughness: .2 })); f.position.y = .95; g.add(f);
  g.position.set(x, 0, z); g.rotation.y = r; g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(g);
}
paletaOpeke(8.6, -6.3, .1); paletaOpeke(9.9, -6.0, -.15); paletaOpeke(9.2, -7.5, .3);
// lestev ob desni steni
{
  const gs = [], a = .04;
  for (const z of [-.24, .24]) { const g = new THREE.BoxGeometry(a, 3.6, a * 1.6); g.translate(0, 1.8, z); gs.push(g); }
  for (let y = .3; y < 3.5; y += .3) { const g = new THREE.CylinderGeometry(.015, .015, .48, 6); g.rotateX(Math.PI / 2); g.translate(0, y, 0); gs.push(g); }
  const l = new THREE.Mesh(THREE.mergeGeometries(gs), M(0xc9ced3, { metalness: .8, roughness: .35 }));
  l.position.set(W / 2 + .95, Y0, 3.0); l.rotation.z = .26; l.castShadow = true; scene.add(l);
}
// zaboj z orodjem
const zaboj = new THREE.Group();
{ const z = new THREE.Mesh(new THREE.BoxGeometry(.55, .28, .28), M(0xc0352a, { roughness: .4, metalness: .3 })); z.position.y = .14; zaboj.add(z);
  const r = new THREE.Mesh(new THREE.TorusGeometry(.08, .012, 6, 12, Math.PI), mat.okvir); r.position.y = .3; zaboj.add(r); }
zaboj.position.set(3.9, Y0, 5.9); zaboj.rotation.y = .4; zaboj.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(zaboj);
// gradbiščna tabla ob vhodu
const risiTablo = (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#F5B820'; g.fillRect(0, 0, w, 96);
  for (let x = -40; x < w; x += 40) { g.fillStyle = '#0d0e10'; g.beginPath(); g.moveTo(x, h - 26); g.lineTo(x + 20, h - 26); g.lineTo(x + 46, h); g.lineTo(x + 26, h); g.fill(); }
  g.fillStyle = '#F5B820'; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, h - 26, w, 26); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#0d0e10'; g.font = '700 54px "Space Grotesk", sans-serif'; g.fillText('GRADBIŠČE', 34, 68);
  g.font = '700 64px "Space Grotesk", sans-serif'; g.fillText('PŠAJD', 34, 190);
  g.font = '500 30px "Space Grotesk", sans-serif'; g.fillStyle = '#444'; g.fillText('GRADBENA DELA', 36, 232);
  g.font = '500 26px Inter, sans-serif'; g.fillText('Montažne hiše · Fasade · Adaptacije', 36, 292);
  g.fillStyle = '#0d0e10'; g.font = '700 50px "Space Grotesk", sans-serif'; g.fillText('041 371 077', 34, 372);
};
const cTabla = platnoTex(640, 440, risiTablo);
const tabla = new THREE.Group();
{ const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, .04), [mat.okvir, mat.okvir, mat.okvir, mat.okvir, M(0xffffff, { map: tex(cTabla), roughness: .6 }), mat.okvir]);
  t.position.y = 1.55; tabla.add(t);
  for (const x of [-.7, .7]) { const s = new THREE.Mesh(new THREE.BoxGeometry(.07, 2.1, .07), mat.okvir); s.position.set(x, 1.05, -.05); tabla.add(s); } }
tabla.position.set(4.1, 0, ZP + .35); tabla.rotation.y = -.25; tabla.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(tabla);
Promise.all([document.fonts.load('700 50px "Space Grotesk"'), document.fonts.load('500 26px Inter')]).then(() => { risiTablo(cTabla.getContext('2d'), 640, 440); tabla.children[0].material[4].map.needsUpdate = true; }).catch(() => {});
// prah, ki lebdi v svetlobi
const cPika = platnoTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,215,1)'); gr.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const NPR = mobi ? 260 : 600, prPos = new Float32Array(NPR * 3), prOsn = new Float32Array(NPR * 3);
for (let i = 0; i < NPR; i++) {
  const notr = i < NPR * .45;                              // del delcev v hiši
  prOsn[i * 3] = notr ? (rnd() - .5) * 9 : (rnd() - .5) * 26;
  prOsn[i * 3 + 1] = notr ? Y0 + rnd() * 2.6 : rnd() * 6;
  prOsn[i * 3 + 2] = notr ? (rnd() - .5) * 7 : (rnd() - .5) * 24;
}
prPos.set(prOsn);
const prGeo = new THREE.BufferGeometry(); prGeo.setAttribute('position', new THREE.BufferAttribute(prPos, 3));
const prah = new THREE.Points(prGeo, new THREE.PointsMaterial({ map: tex(cPika, 1, 1), size: .045, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe2b5 }));
scene.add(prah);
function prahPremik(t) {
  for (let i = 0; i < NPR; i++) {
    const s = i * .37;
    prPos[i * 3] = prOsn[i * 3] + Math.sin(t * .13 + s) * .6;
    prPos[i * 3 + 1] = prOsn[i * 3 + 1] + Math.sin(t * .21 + s * 1.7) * .35;
    prPos[i * 3 + 2] = prOsn[i * 3 + 2] + Math.cos(t * .11 + s) * .6;
  }
  prGeo.attributes.position.needsUpdate = true;
}

// ---------- delavca ----------
const kozaM = M(0xc99674, { roughness: .7 }), hlaceM = M(0x2b3445, { roughness: .95 }), majicaM = M(0x3a3d42, { roughness: .95 }),
  cevljiM = M(0x3a2a1c, { roughness: .8 }), trakM = M(0xd9dcd5, { roughness: .3, metalness: .6, emissive: 0x333333 });
function delavec(jopic, celada) {
  const d = { root: new THREE.Group() };
  const jM = M(jopic, { roughness: .8 }), cM = M(celada, { roughness: .35 });
  const mesh = (geo, m, p, parent) => { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); o.castShadow = true; parent.add(o); return o; };
  d.boki = new THREE.Group(); d.boki.position.y = .95; d.root.add(d.boki);
  mesh(new THREE.CapsuleGeometry(.15, .1, 4, 10), hlaceM, [0, .02, 0], d.boki).scale.set(1.35, 1, .9);
  d.trup = new THREE.Group(); d.boki.add(d.trup);
  const tr = mesh(new THREE.CapsuleGeometry(.17, .32, 6, 14), jM, [0, .33, 0], d.trup); tr.scale.set(1.25, 1, .78);
  for (const y of [.22, .4]) { const t = mesh(new THREE.CylinderGeometry(.176, .176, .035, 18, 1, true), trakM, [0, y, 0], d.trup); t.scale.set(1.27, 1, .8); }
  mesh(new THREE.CylinderGeometry(.05, .06, .08, 10), kozaM, [0, .64, 0], d.trup);
  d.glava = new THREE.Group(); d.glava.position.y = .7; d.trup.add(d.glava);
  mesh(new THREE.SphereGeometry(.11, 18, 14), kozaM, [0, .09, .005], d.glava).scale.set(.92, 1.05, 1);
  mesh(new THREE.SphereGeometry(.128, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), cM, [0, .13, 0], d.glava);
  mesh(new THREE.CylinderGeometry(.155, .155, .016, 22), cM, [0, .135, .02], d.glava).scale.set(1, 1, 1.12);
  mesh(new THREE.BoxGeometry(.03, .008, .02), M(0x222222), [-.04, .1, .1], d.glava); mesh(new THREE.BoxGeometry(.03, .008, .02), M(0x222222), [.04, .1, .1], d.glava);
  const roka = (s) => {
    const r = { ram: new THREE.Group() }; r.ram.position.set(s * .25, .55, 0); d.trup.add(r.ram);
    mesh(new THREE.CapsuleGeometry(.055, .22, 4, 10), majicaM, [0, -.14, 0], r.ram);
    r.kom = new THREE.Group(); r.kom.position.y = -.29; r.ram.add(r.kom);
    mesh(new THREE.CapsuleGeometry(.047, .2, 4, 10), majicaM, [0, -.12, 0], r.kom);
    r.dlan = new THREE.Group(); r.dlan.position.y = -.27; r.kom.add(r.dlan);
    mesh(new THREE.SphereGeometry(.048, 10, 8), kozaM, [0, 0, 0], r.dlan);
    return r;
  };
  const noga = (s) => {
    const n = { kolk: new THREE.Group() }; n.kolk.position.set(s * .1, 0, 0); d.boki.add(n.kolk);
    mesh(new THREE.CapsuleGeometry(.072, .34, 4, 10), hlaceM, [0, -.22, 0], n.kolk);
    n.kol = new THREE.Group(); n.kol.position.y = -.45; n.kolk.add(n.kol);
    mesh(new THREE.CapsuleGeometry(.062, .32, 4, 10), hlaceM, [0, -.2, 0], n.kol);
    mesh(new THREE.BoxGeometry(.12, .1, .25), cevljiM, [0, -.44, .04], n.kol);
    return n;
  };
  d.rL = roka(-1); d.rR = roka(1); d.nL = noga(-1); d.nR = noga(1);
  d.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(d.root);
  return d;
}
const A = delavec(0xff7a1a, 0xf5b820);   // Dušan – oranžen jopič, rumena čelada
const B = delavec(0xd8e830, 0xf2f2f2);   // Jaka – rumeno-zelen jopič, bela čelada
// orodje v rokah
const glet = new THREE.Mesh(new THREE.BoxGeometry(.28, .01, .12), mat.kljuka); glet.position.set(0, -.06, .06); A.rR.dlan.add(glet);
const opekaRoka = new THREE.Mesh(new THREE.BoxGeometry(.25, .12, .115), M(0xa2502f)); opekaRoka.position.set(0, -.04, .08); B.rR.dlan.add(opekaRoka);
const plRoka = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .03), M(0xffffff, { map: tex(cKer) })); B.rL.dlan.add(plRoka);
const epsRoka = new THREE.Mesh(new THREE.BoxGeometry(1, .5, .1), M(0xffffff, { map: tex(cEPS) })); B.rL.dlan.add(epsRoka);
[glet, opekaRoka, plRoka, epsRoka].forEach(o => { o.castShadow = true; o.visible = false; });

// poze
const OSN = { crouch: 0, bend: 0, gx: 0, gy: 0, rL: .05, rR: .05, rLz: .08, rRz: .08, kL: -.1, kR: -.1, nL: 0, nR: 0, koL: 0, koR: 0 };
function poza(d, x, y, z, ry, o) {
  const p = { ...OSN, ...o };
  d.root.position.set(x, y, z); d.root.rotation.y = ry;
  d.boki.position.y = .95 - p.crouch; d.trup.rotation.x = p.bend;
  d.glava.rotation.set(p.gx, p.gy, 0);
  d.rL.ram.rotation.set(p.rL, 0, -p.rLz); d.rR.ram.rotation.set(p.rR, 0, p.rRz);
  d.rL.kom.rotation.x = p.kL; d.rR.kom.rotation.x = p.kR;
  d.nL.kolk.rotation.x = p.nL; d.nR.kolk.rotation.x = p.nR;
  d.nL.kol.rotation.x = p.koL; d.nR.kol.rotation.x = p.koR;
}
const hoja = (f, a = 1) => ({
  nL: -Math.sin(f) * .5 * a, nR: Math.sin(f) * .5 * a,
  koL: Math.max(0, Math.sin(f + 1.4)) * .8 * a, koR: Math.max(0, Math.sin(f + 1.4 + Math.PI)) * .8 * a,
  rL: Math.sin(f) * .45 * a, rR: -Math.sin(f) * .45 * a, kL: -.25, kR: -.25, crouch: Math.abs(Math.cos(f)) * .03 * a,
});
// kot rame, da dlan seže do višine h na vodoravni razdalji dist
const seg2 = (h, sh, dist) => -Math.atan2(dist, sh - h);
const kotY = (dx, dz) => Math.atan2(dx, dz);

// scenarij za vsakega delavca: odseki [od, do, fn(p,t) → {x,y,z,ry,o}], v vmesnih delih hodi
const v0 = (z) => (z < D / 2 + .4 && z > -D / 2 - .4) ? Y0 : 0;   // tla ali plošča
function sredi(a, b, t) { return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }; }
let tileFront = 0, brickI = 0, fasX = 0, fasY = 0, fasFaza = 0, rollerY = 1.5, rollerZ = 0;

const scenA = [
  { od: 0, do: .15, fn: (p, t) => ({ x: 2.6, y: 0, z: 7, ry: kotY(-1, -2), o: { gx: -.5, rR: -2.7 + Math.sin(t * 2) * .2, rRz: .3, kR: -.4, rL: .1 } }) },
  { od: .15, do: .235, fn: (p, t) => { const s = seg(p, .15, .235), a = { x: 2.6, z: 7 }, b = { x: .25, z: 5.2 }, c = { x: .2, z: 2.4 }; const q = s < .5 ? sredi(a, b, s * 2) : sredi(b, c, s * 2 - 1); return { x: q.x, y: v0(q.z), z: q.z, ry: s < .5 ? kotY(b.x - a.x, b.z - a.z) : Math.PI, o: hoja(t * 7) }; } },
  { od: .28, do: .395, fn: (p, t) => {
      const h = rollerY, sh = Y0 + 1.47, dist = .72;
      const ang = seg2(h, sh, dist);
      return { x: LX + .82, y: Y0, z: rollerZ + .05, ry: -Math.PI / 2, o: { rL: ang, rR: ang + .1, kL: -.25, kR: -.3, rLz: -.05, rRz: -.05, gx: (sh - h) * .4, bend: h < Y0 + .9 ? .45 : 0, crouch: h < Y0 + .9 ? .25 : 0, koL: h < Y0 + .9 ? .5 : 0, koR: h < Y0 + .9 ? .5 : 0, nL: h < Y0 + .9 ? -.4 : 0, nR: h < Y0 + .9 ? -.4 : 0 } };
    } },
  { od: .405, do: .55, fn: (p, t) => {
      if (p < .44) return { x: -1.5, y: Y0, z: 2.6, ry: kotY(-1, -.2), o: { gx: .3 } };
      const f = cl(tileFront - .55, .3, pMax - .4);
      const x = PSTART.x + PDIR.x * f, z = PSTART.z + PDIR.z * f;
      const k = Math.sin(t * 3);
      return { x, y: Y0, z, ry: kotY(PDIR.x, PDIR.z), o: { crouch: .5, bend: .7 + k * .05, nL: -1.45, koL: 1.5, nR: .15, koR: 1.65, rL: -.9 + k * .2, rR: -1.1 - k * .2, kL: -.3, kR: -.2, gx: .5 } };
    } },
  { od: .565, do: .69, fn: (p, t) => {
      const b = oData[brickI], h = b.y, sh = Y0 + 1.47;
      const low = h < Y0 + .8, k = Math.sin(t * 5) * .08;
      return { x: BX - .62, y: Y0, z: b.z, ry: Math.PI / 2, o: { rR: seg2(h, low ? sh - .45 : sh, .45) + k, rL: seg2(h, low ? sh - .45 : sh, .5) - .2, kR: -.3, kL: -.5, bend: low ? .6 : 0, crouch: low ? .35 : 0, nL: low ? -.7 : 0, nR: low ? -.7 : 0, koL: low ? 1 : 0, koR: low ? 1 : 0, gx: (sh - h) * .35 } };
    } },
  { od: .815, do: .955, skok: true, fn: (p, t) => {
      const sh = fasY < 1.9 ? 0 : fasY < 3.2 ? Y0 + 1.39 : Y0 + 2.69;
      const k = Math.sin(t * (fasFaza ? 6 : 4)) * .12;
      return { x: fasX, y: sh, z: (OZ1 + OZ2) / 2 + .05, ry: 0, o: { rR: seg2(fasY, sh + 1.47, .55) + k, rL: seg2(fasY, sh + 1.47, .55) - k * .5 - .1, kR: -.35, kL: -.35, gx: (sh + 1.47 - fasY) * .35 } };
    } },
  { od: .962, do: 1, skok: true, fn: (p, t) => ({ x: 4.6, y: 0, z: 6.7, ry: kotY(15 - 4.6, 11 - 6.7), o: { rR: -2.9, rRz: .5 + Math.sin(t * 6) * .35, kR: -.3 } }) },
];
const scenB = [
  { od: 0, do: .15, fn: (p, t) => ({ x: -2.4, y: 0, z: 7.4, ry: kotY(1, -2), o: { gx: -.45, rL: -.3, rR: -.3, kL: -1.6, kR: -1.6, rLz: .25, rRz: .25 } }) },
  { od: .16, do: .245, fn: (p, t) => { const s = seg(p, .16, .245), a = { x: -2.4, z: 7.4 }, b = { x: -.25, z: 5.4 }, c = { x: -1.8, z: 1.4 }; const q = s < .5 ? sredi(a, b, s * 2) : sredi(b, c, s * 2 - 1); return { x: q.x, y: v0(q.z), z: q.z, ry: s < .5 ? kotY(b.x - a.x, b.z - a.z) : kotY(c.x - b.x, c.z - b.z), o: hoja(t * 7 + 1) }; } },
  { od: .28, do: .395, fn: (p, t) => ({ x: -3.6, y: Y0, z: 2.95, ry: -Math.PI / 2, o: { crouch: .42, bend: .55, nL: -1.3, nR: -1.3, koL: 1.9, koR: 1.9, rR: -.9 + Math.sin(t * 4) * .15, kR: -.6, rL: -.4, gx: .5 } }) },
  { od: .405, do: .55, fn: (p, t) => ({ x: -3.3 + Math.sin(t * .8) * .25, y: Y0, z: 2.2, ry: kotY(1, -.8), o: { rL: -1.15, rR: -1.15, kL: -.5, kR: -.5, rLz: -.15, rRz: -.15, gx: .25, ...(p > .44 ? {} : {}) } }) },
  { od: .565, do: .69, fn: (p, t) => { const b = oData[brickI]; return { x: BX - 1.25, y: Y0, z: cl(b.z + .9, -3, 1.6), ry: kotY(.6, -.9), o: { rR: -1.1 + Math.sin(t * 5) * .1, kR: -.7, rL: -.2, gx: .2 } }; } },
  { od: .815, do: .955, skok: true, fn: (p, t) => ({ x: cl(fasX - 1.6, -4.5, 4.5), y: 0, z: OZ2 - .9, ry: Math.PI * .1, o: { ...hoja(t * 3, .25), rL: -1.2, rR: -1.2, kL: -.4, kR: -.4, rLz: -.3, rRz: -.3 } }) },
  { od: .962, do: 1, skok: true, fn: (p, t) => ({ x: 5.8, y: 0, z: 5.9, ry: kotY(15 - 5.8, 11 - 5.9), o: { rL: -.25, rR: -.25, kL: -1.7, kR: -1.7, rLz: .3, rRz: .3, gx: .05 } }) },
];
function izvedi(d, scen, p, t) {
  let i = scen.findIndex(s => p >= s.od && p <= s.do);
  let r;
  if (i >= 0) r = scen[i].fn(p, t);
  else {
    const n = scen.findIndex(s => s.od > p), pr = n - 1;
    if (n < 0) { r = scen[scen.length - 1].fn(1, t); }
    else if (scen[n].skok || pr < 0 || (p > .705 && p < .815)) { d.root.visible = false; return; }
    else {
      const a = scen[pr].fn(scen[pr].do, t), b = scen[n].fn(scen[n].od, t), s = seg(p, scen[pr].do, scen[n].od);
      const x = lerp(a.x, b.x, s), z = lerp(a.z, b.z, s);
      r = { x, y: lerp(a.y, b.y, s), z, ry: kotY(b.x - a.x, b.z - a.z), o: hoja(t * 7) };
      if (Math.hypot(b.x - a.x, b.z - a.z) < .2) r.ry = b.ry;
    }
  }
  d.root.visible = !(p > .705 && p < .815);
  // živost: dihanje, rahlo pozibavanje in ozira
  const f = d === A ? 0 : 2.1, o = { ...r.o };
  o.bend = (o.bend || 0) + Math.sin(t * 1.6 + f) * .018;
  o.gy = (o.gy || 0) + Math.sin(t * .45 + f) * .22 + Math.sin(t * 1.3 + f) * .04;
  o.rLz = (o.rLz ?? .08) + Math.sin(t * 1.6 + f) * .015;
  o.rRz = (o.rRz ?? .08) + Math.sin(t * 1.6 + f) * .015;
  poza(d, r.x, r.y, r.z, r.ry, o);
}

// ---------- kamera ----------
const K = [
  [0.00, V(16, 7.5, 18),   V(-3.6, 1.6, 1)],
  [0.13, V(11, 4.6, 15),  V(-2.2, 1.8, 2)],
  [0.21, V(0, 1.75, 9.4), V(0, 1.45, 0)],
  [0.27, V(0, 1.65, 2.6), V(-1.5, 1.5, 0)],
  [0.39, V(.9, 1.7, 1.6), V(-5, 1.45, -.2)],
  [0.47, V(.4, 2.7, 3.0), V(-.8, Y0, -.4)],
  [0.55, V(.6, 2.7, 1.6), V(-.4, Y0, -1.6)],
  [0.68, V(-1.4, 1.7, 2.2), V(2.3, 1.4, -1.6)],
  [0.75, V(-2, 1.65, -1.2), V(-2, 1.5, -6)],
  [0.81, V(-2, 1.65, -7.2), V(-1.5, 1.6, -11)],
  [0.86, V(1.8, 2.4, -12.8), V(0, 1.9, -4)],
  [0.95, V(5.5, 3.2, -14.8), V(0, 1.9, -4)],
  [1.00, V(15, 6.2, 11),   V(0, -.6, 0)],
];
const tP = new THREE.Vector3(), tL = new THREE.Vector3();
function kamera(p, t) {
  let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
  const [p0, a0, l0] = K[i], [p1, a1, l1] = K[i + 1];
  const s = ease(seg(p, p0, p1));
  tP.lerpVectors(a0, a1, s); tL.lerpVectors(l0, l1, s);
  tP.y += Math.sin(t * .8) * .012; tP.x += Math.sin(t * .5) * .01;
  camera.position.copy(tP); camera.lookAt(tL);
}

// ---------- posodobitev scene ----------
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), os = V(0, 1, 0);
const col = new THREE.Color();
function scena(p) {
  for (const g of panele) {
    const { cilj, rotY, red } = g.userData;
    const a = .015 + red * .016, t = easeOut(seg(p, a, a + .045));
    g.position.set(cilj.x, cilj.y + (1 - t) * 16, cilj.z);
    g.rotation.set((1 - t) * .25 * (red % 2 ? 1 : -1), rotY + (1 - t) * .4, 0);
    g.visible = t > 0.002;
  }
  // žerjav nosi trenutni panel
  const zr = seg(p, .01, .14);
  zerjav.rotation.y = lerp(2.2, 3.0, zr);
  const hk = 14 - 3 - Math.abs(Math.sin(zr * Math.PI * 3.5)) * 6;
  vrv.scale.y = 14 - hk; vrv.position.set(-8, (14 + hk) / 2, 0); kavelj.position.set(-8, hk, 0);
  zerjav.position.y = -seg(p, .18, .26) * 16;
  zerjav.visible = p < .27;

  vrata1.rotation.y = ease(seg(p, .175, .225)) * 1.75;
  vrata2.rotation.y = ease(seg(p, .7, .76)) * 1.75;

  const noter = seg(p, .2, .26) * (1 - seg(p, .79, .83));
  notri.intensity = noter * 5.5; notri2.intensity = noter * 4;
  luc.material.emissiveIntensity = noter * 2.5;

  // pleskanje
  const b = seg(p, .285, .385);
  barvaL.scale.x = Math.max(.0001, b);
  rollerZ = (D - T) / 2 - b * (D - T - .02);
  rollerY = Y0 + 1.45 + Math.sin(b * Math.PI * 14) * .95;
  valj.position.set(LX + .07, rollerY, rollerZ);
  rob.position.set(LX + .006, Y0 + (H - .14) / 2, rollerZ + .06);
  valj.visible = rocaj.visible = b > 0 && b < 1; rob.visible = b > 0 && b < 1;

  // estrih in ploščice
  mat.estrih.opacity = seg(p, .405, .44);
  estrih.visible = mat.estrih.opacity > 0;
  const pt = seg(p, .44, .545);
  tileFront = pt * (pMax + 1.6) - .8;
  fuga.visible = pt > 0;
  pData.forEach((d, i) => {
    const t = easeOut(cl((pt * (pMax + 1.6) - d.d) / 1.6));
    sv.setScalar(Math.max(.0001, t));
    pv.set(d.x, Y0 + .075 + (1 - t) * .45, d.z);
    q.setFromAxisAngle(os, d.rot * Math.PI / 2 + (1 - t) * .6);
    m4.compose(pv, q, sv); ploscice.setMatrixAt(i, m4);
  });
  ploscice.instanceMatrix.needsUpdate = true;

  // opeka
  const ot = seg(p, .57, .68) * (oData.length + 8);
  brickI = cl(Math.floor(ot) - 2, 0, oData.length - 1);
  let vrh = Y0;
  oData.forEach((d, i) => {
    const t = easeOut(cl((ot - i) / 8));
    if (t > .5) vrh = d.y + BH / 2;
    sv.setScalar(Math.max(.0001, t));
    pv.set(d.x, d.y + (1 - t) * .3, d.z);
    m4.compose(pv, q.identity(), sv); opeka.setMatrixAt(i, m4);
  });
  opeka.instanceMatrix.needsUpdate = true;
  malta.scale.y = Math.max(.0001, vrh - Y0 - .02); malta.position.y = Y0 + (vrh - Y0) / 2; malta.visible = vrh > Y0 + .05;

  // fasada
  const f1 = seg(p, .835, .885), f2 = seg(p, .885, .91), f3 = seg(p, .91, .955);
  const front = f1 * 1.35 - .17;
  let najb = fPlosce[0], nd = 9;
  fPlosce.forEach((d, i) => {
    const t = easeOut(cl((f1 * 1.35 - d.o) / .35));
    if (Math.abs(d.o - front) < nd) { nd = Math.abs(d.o - front); najb = d; }
    sv.set(d.w * Math.max(.0001, t), d.h * Math.max(.0001, t), 1);
    pv.set(d.x, Y0 + d.y, FZ - (1 - t) * .6);
    m4.compose(pv, q.identity(), sv); eps.setMatrixAt(i, m4);
    const fx = cl((f3 * 1.4 - (d.x + 5.2) / 10.4) / .4);
    col.copy(C_EPS).lerp(C_MRE, f2).lerp(FASADA, fx);
    eps.setColorAt(i, col);
  });
  eps.instanceMatrix.needsUpdate = true; eps.instanceColor.needsUpdate = true;
  if (f2 > 0) { fasFaza = 1; fasX = -5 + (f3 > 0 ? f3 : f2) * 10; fasY = Y0 + .6 + (Math.sin(p * 900) * .5 + .5) * .9; }
  else { fasFaza = 0; fasX = cl(najb.x, -4.6, 4.6); fasY = Y0 + najb.y; }
  oderG.position.y = Y0 - (1 - seg(p, .8, .84)) * 6 - seg(p, .955, .99) * 6;
  oderG.visible = p > .78 && p < .995;

  // sonce se zavrti, da je zadnja fasada osvetljena
  const sz = ease(seg(p, .76, .86)) * (1 - ease(seg(p, .96, 1)));
  sonce.position.set(lerp(14, 9, sz), 16, lerp(12, -15, sz));
  nebo.material.uniforms.son.value.copy(sonce.position).normalize();
  mat.stena.color.copy(PANEL).lerp(FASADA, seg(p, .93, .99));
  [glet].forEach(o => o.visible = p > .815 && p < .955 && fasFaza === 1);
  opekaRoka.visible = p > .55 && p < .7;
  plRoka.visible = p > .44 && p < .56;
  epsRoka.visible = p > .815 && p < .9;
}

// ročaj valjčka od valjčka do dlani delavca
const dl = new THREE.Vector3();
function rocajValjcka() {
  if (!rocaj.visible || !A.root.visible) return;
  A.root.updateMatrixWorld(true);
  A.rR.dlan.getWorldPosition(dl);
  const a = valj.position, v = new THREE.Vector3().subVectors(dl, a), len = v.length();
  rocaj.position.copy(a).addScaledVector(v, .5);
  rocaj.scale.y = len; rocaj.quaternion.setFromUnitVectors(os, v.normalize());
}

// ---------- velikost ----------
function velikost() {
  const w = oder.clientWidth, h = oder.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < .8 ? 66 : 48;
  camera.updateProjectionMatrix();
}
addEventListener('resize', velikost); velikost();

// ---------- drsenje ----------
let cilj = 0, trenutni = 0;
let napredek = function () {
  const r = tura.getBoundingClientRect();
  return cl(-r.top / (r.height - innerHeight));
};
const qs = new URLSearchParams(location.search);
const fiksen = qs.has('p') ? +qs.get('p') : null;   // za preverjanje: ?p=0.5 (brez drsenja)
if (fiksen !== null) napredek = () => fiksen;
cilj = trenutni = napredek();

const poglavja = [...document.querySelectorAll('[data-od]')];
const tirnica = document.querySelectorAll('.tirnica li');
const polnilo = document.querySelector('.tirnica i');
const koraki = document.querySelectorAll('.fas-koraki span');
function ui(p) {
  poglavja.forEach(el => el.classList.toggle('akt', p >= +el.dataset.od && p <= +el.dataset.do));
  tirnica.forEach(li => li.classList.toggle('akt', p >= +li.dataset.p));
  if (polnilo) polnilo.style.transform = `scaleY(${p})`;
  const fk = [p > .835, p > .885, p > .91];
  koraki.forEach((s, i) => s.classList.toggle('akt', fk[i]));
  oder.classList.toggle('konec', p > .965);
  oder.classList.toggle('zacetek', p < .03);
}

let vidno = true;
new IntersectionObserver(e => { vidno = e[0].isIntersecting; }, { rootMargin: '100px' }).observe(tura);
let zadnjiP = -1;
const t0 = performance.now();
function zanka() {
  requestAnimationFrame(zanka);
  if (!vidno) return;
  const t = (performance.now() - t0) / 1000;
  cilj = napredek();
  trenutni += (cilj - trenutni) * .085;
  if (Math.abs(cilj - trenutni) < .00005) trenutni = cilj;
  kamera(trenutni, t);
  if (Math.abs(trenutni - zadnjiP) > .00001) { scena(trenutni); ui(trenutni); zadnjiP = trenutni; }
  izvedi(A, scenA, trenutni, t); izvedi(B, scenB, trenutni, t);
  prahPremik(t);
  rocajValjcka();
  renderer.render(scene, camera);
}
scena(trenutni); ui(trenutni);
document.documentElement.classList.add('ima-3d');
zanka();
