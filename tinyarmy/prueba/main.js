// TinyArmy · prueba de batalla 3D (three.js). La lógica está en sim.js (determinista); aquí solo se dibuja y se toca.
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { mergeGeometries } from './lib/utils/BufferGeometryUtils.js';
import { crearBatalla, paso, ordenar, contar, altura, DT, SOLDIER, ARCHER, PLAYER, ENEMY, CFG } from './sim.js';

const Q = new URLSearchParams(location.search);
const MODO = Q.get('modo') === 'defender' ? 'defender' : 'atacar';
const POR_BLOQUE = Math.max(10, Math.min(100, +(Q.get('n') || 100)));
const SEMILLA = +(Q.get('semilla') || 7);
const COLOR = { [PLAYER]: new THREE.Color('#5B9BF2'), [ENEMY]: new THREE.Color('#F06A5C') };
const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

// ------------------------------------------------------------------ escena
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('captura') });
let PR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(PR);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#BFE6FA');
scene.fog = new THREE.Fog('#BFE6FA', 150, 300);
const camera = new THREE.PerspectiveCamera(36, 1, 1, 600);
scene.add(new THREE.HemisphereLight('#D8EEFF', '#8CC46A', 1.55));
const sol = new THREE.DirectionalLight('#FFE7C2', 2.3);       // una sola luz cálida, arriba a la izquierda
sol.position.set(-40, 70, 25); sol.castShadow = true;
Object.assign(sol.shadow.camera, { left: -80, right: 80, top: 100, bottom: -100, near: 10, far: 220 });
sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 4; sol.shadow.bias = -0.0008;
scene.add(sol);

// material AC: colores de vértice + el color del bando donde el modelo lleva magenta
function matAC() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTeam;')
      .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vColor.xyz = mix(vColor.xyz, instanceColor.xyz, aTeam);'));
  };
  return m;
}
const MAT = matAC();

function colorDeBlender(g) { // Blender 5 exporta COLOR_0 blanco y nuestros colores en COLOR_1
  if (g.getAttribute('color_1')) { g.setAttribute('color', g.getAttribute('color_1')); g.deleteAttribute('color_1'); }
  return g;
}
function prepGeo(g) {
  g = colorDeBlender(g.clone());
  const c = g.getAttribute('color'), n = g.getAttribute('position').count;
  const team = new Float32Array(n);
  if (c) for (let i = 0; i < n; i++) {
    const r = c.getX(i), gg = c.getY(i), b = c.getZ(i);
    if (r > 0.9 && gg < 0.1 && b > 0.9) { team[i] = 1; c.setXYZ(i, 1, 1, 1); }
  }
  g.setAttribute('aTeam', new THREE.BufferAttribute(team, 1));
  return g;
}

// ------------------------------------------------------------------ carga de modelos (.glb de Blender)
const loader = new GLTFLoader();
const cargar = (u) => new Promise((ok, ko) => loader.load(u, ok, undefined, ko));
const [glbS, glbA, glbC] = await Promise.all(['modelos/soldado.glb', 'modelos/arquero.glb', 'modelos/campo.glb'].map(cargar));

for (const o of glbC.scene.children) {
  o.traverse((m) => { if (m.isMesh) {
    colorDeBlender(m.geometry);
    m.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.receiveShadow = true; m.castShadow = m.name === 'deco';
  } });
}
scene.add(glbC.scene);
const suelo = glbC.scene.getObjectByName('suelo');

const MAXU = 1400;
const PARTES = ['core', 'hat', 'leg', 'armR', 'armL'];
const tipos = [glbS, glbA].map((glb, t) => {
  const p = {};
  for (const k of PARTES) {
    const node = glb.scene.getObjectByName((t === 0 ? 'soldier_' : 'archer_') + k);
    const im = new THREE.InstancedMesh(prepGeo(node.geometry), MAT, k === 'leg' ? MAXU * 2 : MAXU);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((k === 'leg' ? MAXU * 2 : MAXU) * 3), 3);
    im.frustumCulled = false; im.count = 0;
    scene.add(im);
    p[k] = { im, piv: node.position.clone() };
  }
  // gorros que salen volando al caer
  const hat = new THREE.InstancedMesh(p.hat.im.geometry, MAT, 300);
  hat.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(300 * 3), 3);
  hat.frustumCulled = false; hat.count = 0; scene.add(hat);
  p.volando = hat;
  return p;
});

// sombras de contacto (una por muñeco) y aro de selección
const sombraIM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#2E4A1E', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAXU);
sombraIM.frustumCulled = false; scene.add(sombraIM);
const aroIM = new THREE.InstancedMesh(new THREE.RingGeometry(0.36, 0.5, 16).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 200);
aroIM.frustumCulled = false; aroIM.count = 0; scene.add(aroIM);

// flechas
function geoFlecha() {
  const parts = [
    [new THREE.CylinderGeometry(0.018, 0.018, 0.72, 4).rotateX(Math.PI / 2), '#C8965A'],
    [new THREE.ConeGeometry(0.045, 0.12, 4).rotateX(Math.PI / 2).translate(0, 0, 0.42), '#EEF3F7'],
    [new THREE.BoxGeometry(0.1, 0.012, 0.14).translate(0, 0, -0.3), '#FAEED6'],
    [new THREE.BoxGeometry(0.012, 0.1, 0.14).translate(0, 0, -0.3), '#FAEED6'],
  ].map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(parts);
}
const flechaIM = new THREE.InstancedMesh(geoFlecha(), new THREE.MeshLambertMaterial({ vertexColors: true }), 2500);
flechaIM.frustumCulled = false; flechaIM.count = 0; scene.add(flechaIM);

// partículas: confeti y estrellitas (sin sangre)
const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 3000);
confIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3000 * 3), 3); confIM.frustumCulled = false; confIM.count = 0; scene.add(confIM);
function geoEstrella() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.07 : 0.17, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ShapeGeometry(s);
}
const estIM = new THREE.InstancedMesh(geoEstrella(), new THREE.MeshBasicMaterial({ color: '#FFD94A', side: THREE.DoubleSide }), 600);
estIM.frustumCulled = false; estIM.count = 0; scene.add(estIM);

// flecha de orden dibujada en el suelo
function geoFlechaOrden() {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.82); s.lineTo(1.3, 0.82); s.lineTo(0, 1); s.lineTo(-1.3, 0.82); s.lineTo(-0.5, 0.82); s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI); // apunta a +Z, de 0 a 1
}
const GFO = geoFlechaOrden();

// ------------------------------------------------------------------ estado
let S, flechasClavadas, conf, est, volando, fase, ordenFlechas, sel, ultimoToque, lentoHasta, ultimoLento, finMostrado, finEn, acc, velocidad, pausado;
function nueva() {
  S = crearBatalla({ modo: MODO, semilla: SEMILLA, porBloque: POR_BLOQUE });
  flechasClavadas = []; conf = []; est = []; volando = [[], []]; fase = new Float32Array(MAXU);
  for (const f of (ordenFlechas || [])) scene.remove(f.mesh);
  ordenFlechas = {}; sel = -1; ultimoToque = { t: 0, b: -1 }; lentoHasta = 0; ultimoLento = -99; finMostrado = false; finEn = 0;
  acc = 0; velocidad = 1; pausado = false;
  document.getElementById('fin').classList.remove('ver');
  construirUI();
  aviso(MODO === 'atacar' ? '¡A la batalla!' : '¡Defiende el prado!', '', 2200);
  ayuda(MODO === 'atacar' ? 'Toca un bloque tuyo y luego uno rival para lanzarlo. El rival espera unos segundos.' : 'Llegan por oleadas: elige qué bloque para cada una.');
}

// ------------------------------------------------------------------ cámara (3/4 desde arriba, zoom con dos dedos)
const cam = { tx: 0, tz: 2, dist: 100, min: 16, max: 150 };
function encuadreInicial() {
  const asp = innerWidth / innerHeight, vf = THREE.MathUtils.degToRad(camera.fov);
  const ancho = 50, alto = 70;
  const dW = ancho / 2 / (Math.tan(vf / 2) * asp), dH = alto / 2 / Math.tan(vf / 2) * 0.62;
  cam.dist = THREE.MathUtils.clamp(Math.max(dW, dH), 40, 140); cam.max = cam.dist * 1.25;
  cam.tx = 0; cam.tz = MODO === 'atacar' ? 1 : -4;
}
function ponerCamara() {
  const k = (cam.dist - cam.min) / (cam.max - cam.min);
  const polar = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(58, 40, THREE.MathUtils.clamp(k, 0, 1))); // de cerca, más tumbada (más 3D)
  const ty = altura(cam.tx, cam.tz);
  camera.position.set(cam.tx, ty + Math.cos(polar) * cam.dist, cam.tz + Math.sin(polar) * cam.dist);
  camera.lookAt(cam.tx, ty, cam.tz);
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', () => { resize(); });
resize(); encuadreInicial();

// ------------------------------------------------------------------ toques: seleccionar, ordenar, mover cámara
const punteros = new Map();
let gesto = null;
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
function sueloEn(cx, cy) {
  v2.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(v2, camera);
  const h = ray.intersectObject(suelo, false)[0];
  return h ? h.point : null;
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  if (punteros.size === 2) gesto = { tipo: 'pinza', d0: distP(), dist0: cam.dist, m0: medioP(), tx0: cam.tx, tz0: cam.tz };
  else if (punteros.size === 1) gesto = { tipo: 'uno', tx0: cam.tx, tz0: cam.tz, movido: false };
});
canvas.addEventListener('pointermove', (e) => {
  const p = punteros.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  const esc = cam.dist * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
  if (gesto && gesto.tipo === 'uno') {
    const dx = p.x - p.x0, dy = p.y - p.y0;
    if (Math.hypot(dx, dy) > 9) gesto.movido = true;
    if (gesto.movido) { cam.tx = clampCam(gesto.tx0 - dx * esc, 'x'); cam.tz = clampCam(gesto.tz0 - dy * esc * 1.35, 'z'); }
  } else if (gesto && gesto.tipo === 'pinza' && punteros.size >= 2) {
    const k = gesto.d0 / Math.max(20, distP());
    cam.dist = THREE.MathUtils.clamp(gesto.dist0 * k, cam.min, cam.max);
    const m = medioP();
    cam.tx = clampCam(gesto.tx0 - (m.x - gesto.m0.x) * esc, 'x'); cam.tz = clampCam(gesto.tz0 - (m.y - gesto.m0.y) * esc * 1.35, 'z');
  }
});
const finPuntero = (e) => {
  const p = punteros.get(e.pointerId); punteros.delete(e.pointerId);
  if (!p) return;
  if (gesto && gesto.tipo === 'uno' && !gesto.movido && performance.now() - p.t0 < 450) toque(p.x, p.y);
  if (punteros.size === 0) gesto = null;
  else if (punteros.size === 1) { const q = [...punteros.values()][0]; q.x0 = q.x; q.y0 = q.y; gesto = { tipo: 'uno', tx0: cam.tx, tz0: cam.tz, movido: true }; }
};
canvas.addEventListener('pointerup', finPuntero); canvas.addEventListener('pointercancel', finPuntero);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), cam.min, cam.max); }, { passive: false });
function distP() { const [a, b] = [...punteros.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
function medioP() { const [a, b] = [...punteros.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function clampCam(v, eje) { return eje === 'x' ? THREE.MathUtils.clamp(v, -32, 32) : THREE.MathUtils.clamp(v, -55, 45); }

function bloqueEn(px, pz, r = 2.4) {
  let best = -1, bd = r * r;
  for (let i = 0; i < S.n; i++) {
    if (!S.alive[i]) continue;
    const d = (S.x[i] - px) ** 2 + (S.z[i] - pz) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (best >= 0) return S.blocks[S.blk[best]];
  for (const b of S.blocks) if (b.vivos && Math.hypot(b.cx - px, b.cz - pz) < 5) return b;
  return null;
}

function toque(cx, cy) {
  if (S.resultado) return;
  const p = sueloEn(cx, cy); if (!p) return;
  const b = bloqueEn(p.x, p.z);
  if (b) tocarBloque(b); else if (sel >= 0) dar(sel, { k: 'mover', x: p.x, z: p.z });
}
function tocarBloque(b) {
  if (S.resultado) return;
  const ahora = performance.now();
  if (b.team === PLAYER) {
    if (!b.vivos) return;
    if (ultimoToque.b === b.id && ahora - ultimoToque.t < 380) { dar(b.id, { k: 'quieto' }); ultimoToque = { t: 0, b: -1 }; return; }
    ultimoToque = { t: ahora, b: b.id };
    sel = b.id; vibrar(8);
    ayuda('Ahora toca un bloque rival (¡a por ellos!) o un sitio del prado. Doble toque = quieto.');
  } else {
    if (sel < 0) { ayuda('Primero toca uno de tus bloques (las cartas de abajo o tus muñecos azules).'); vibrar(5); return; }
    dar(sel, { k: 'atacar', b: b.id });
  }
  pintarUI();
}
function dar(bid, cmd) {
  if (S.cp <= 0) { const m = document.getElementById('mando'); m.classList.remove('temblor'); void m.offsetWidth; m.classList.add('temblor'); vibrar([10, 40, 10]); ayuda('No te quedan órdenes: tus bloques siguen con la última.'); return; }
  if (!ordenar(S, bid, cmd)) return;
  vibrar(cmd.k === 'atacar' ? [18, 30, 25] : 15);
  const txt = { atacar: '¡A por ellos!', mover: '¡Allá vamos!', quieto: '¡Quietos!' }[cmd.k];
  aviso(txt, '', 900);
  ayuda(S.cp ? `Te quedan ${S.cp} órdenes. Úsalas en los momentos clave.` : 'Ya no te quedan órdenes. ¡Que luchen!');
  if (cmd.k === 'quieto') sel = -1;
  pintarUI();
}

// ------------------------------------------------------------------ interfaz
const ICON = {
  [SOLDIER]: '<svg viewBox="0 0 40 40"><circle cx="15" cy="23" r="11" fill="#5B9BF2" stroke="#9A6B48" stroke-width="2.5"/><circle cx="15" cy="23" r="3.2" fill="#F0C75E"/><path d="M33 4 L36 7 L22 21 L19 18 Z" fill="#EEF3F7" stroke="#8a9aa8" stroke-width="1.2"/><path d="M17 17 L23 23" stroke="#F0C75E" stroke-width="3.5" stroke-linecap="round"/><path d="M18.5 22 L15 25.5" stroke="#9A6B48" stroke-width="3.5" stroke-linecap="round"/></svg>',
  [ARCHER]: '<svg viewBox="0 0 40 40"><path d="M12 4 Q34 20 12 36" fill="none" stroke="#B0845A" stroke-width="3.5" stroke-linecap="round"/><path d="M12 4 L12 36" stroke="#FAEED6" stroke-width="1.6"/><path d="M6 20 L33 20" stroke="#C8965A" stroke-width="2.4"/><path d="M33 20 L27 16 L27 24 Z" fill="#EEF3F7"/><path d="M6 20 L3 17 M6 20 L3 23" stroke="#F08CB4" stroke-width="2.4" stroke-linecap="round"/></svg>',
};
const ICONW = { [SOLDIER]: ICON[SOLDIER].replace(/#5B9BF2/, '#fff'), [ARCHER]: ICON[ARCHER] };
const ORD = { auto: 'En guardia', atacar: 'Atacando', mover: 'En marcha', quieto: 'Quietos' };
let cartas = [], chapas = [];
function construirUI() {
  const cc = document.getElementById('cartas'); cc.innerHTML = ''; cartas = [];
  S.blocks.filter((b) => b.team === PLAYER).forEach((b, k) => {
    const d = document.createElement('div'); d.className = 'carta';
    d.innerHTML = `<span class="n">${k + 1}</span>${ICON[b.type]}<span class="num"></span><span class="barra"><i></i></span><span class="ord"></span>`;
    d.addEventListener('pointerup', (e) => { e.stopPropagation(); tocarBloque(b); });
    cc.appendChild(d); cartas.push({ d, b });
  });
  document.getElementById('modo').textContent = MODO === 'atacar' ? 'ATACAR' : 'DEFENDER';
  document.getElementById('chapas').innerHTML = ''; chapas = [];
  pintarUI();
}
function asegurarChapas() {
  const cont = document.getElementById('chapas');
  while (chapas.length < S.blocks.length) {
    const b = S.blocks[chapas.length], d = document.createElement('div');
    d.className = 'chapa ' + (b.team === PLAYER ? 'yo' : 'rival');
    d.addEventListener('pointerup', (e) => { e.stopPropagation(); tocarBloque(b); });
    cont.appendChild(d); chapas.push({ d, b, html: '' });
  }
}
function pintarUI() {
  for (const { d, b } of cartas) {
    d.classList.toggle('sel', b.id === sel); d.classList.toggle('muerta', !b.vivos);
    d.querySelector('.num').textContent = b.vivos;
    d.querySelector('.barra i').style.width = (b.vivos / b.total * 100) + '%';
    d.querySelector('.ord').textContent = b.vivos ? ORD[b.orden.k] : 'Caído';
  }
  const pts = document.querySelector('#mando .pts');
  pts.innerHTML = Array.from({ length: CFG.cpInicial }, (_, i) => `<span class="pt ${i < S.cp ? '' : 'gastado'}"></span>`).join('');
  document.getElementById('pausa').innerHTML = pausado ? '▶' : '<svg width="16" height="16" viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" rx="1.5" fill="#6B4E3D"/><rect x="9.5" y="2" width="3.5" height="12" rx="1.5" fill="#6B4E3D"/></svg>';
  document.getElementById('vel').textContent = '×' + velocidad;
}
document.getElementById('pausa').addEventListener('pointerup', () => { pausado = !pausado; vibrar(8); pintarUI(); ayuda(pausado ? 'En pausa: puedes dar órdenes con calma.' : ''); });
document.getElementById('vel').addEventListener('pointerup', () => { velocidad = velocidad === 1 ? 2 : 1; vibrar(8); pintarUI(); });
let avisoT = 0;
function aviso(txt, cls = '', ms = 1600) {
  const a = document.getElementById('aviso'); a.textContent = txt; a.className = 'pill ver ' + cls; clearTimeout(avisoT);
  avisoT = setTimeout(() => a.classList.remove('ver'), ms);
}
function ayuda(t) { const a = document.getElementById('ayuda'); a.textContent = t; a.style.opacity = t ? 1 : 0; }

// ------------------------------------------------------------------ dibujar
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), L = new THREE.Matrix4(), T2 = new THREE.Matrix4();
const pos = new THREE.Vector3(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new THREE.Vector3(0, 1, 0);
const piv = tipos.map((p) => Object.fromEntries(PARTES.map((k) => [k, new THREE.Matrix4().makeTranslation(p[k].piv.x, p[k].piv.y, p[k].piv.z)])));
const legOff = tipos.map((p) => [new THREE.Matrix4().makeTranslation(-0.085, 0, 0), new THREE.Matrix4().makeTranslation(0.085, 0, 0)]);

function parte(t, k, idx, rx, rz = 0, extra = null) {
  L.makeRotationFromEuler(eu.set(rx, 0, rz, 'XYZ'));
  T2.multiplyMatrices(R, piv[t][k]);
  if (extra) T2.multiply(extra);
  T2.multiply(L);
  tipos[t][k].im.setMatrixAt(idx, T2);
}

function dibujarUnidades(alpha, dtR, tSim) {
  const cnt = [0, 0], lcnt = [0, 0];
  let ns = 0, na = 0;
  for (let i = 0; i < S.n; i++) {
    const vivo = S.alive[i];
    let muerteK = 1;
    if (!vivo) { const dt = tSim - S.dead[i]; if (S.dead[i] < 0 || dt > 0.35) continue; muerteK = 1 - dt / 0.35; }
    const t = S.type[i];
    const x = S.px[i] + (S.x[i] - S.px[i]) * alpha, z = S.pz[i] + (S.z[i] - S.pz[i]) * alpha;
    const y = altura(x, z);
    const mv = S.mov[i];
    fase[i] += dtR * 9 * mv * (S.type[i] ? 0.95 : 1);
    const ph = fase[i];
    const bob = Math.abs(Math.sin(ph)) * 0.06 * mv;
    const hit = S.hit[i] < 0.22 ? (1 - S.hit[i] / 0.22) : 0;
    const k = muerteK;
    eu.set(-0.35 * hit, S.a[i] + (vivo ? 0 : (1 - k) * 6), 0, 'YXZ');
    qu.setFromEuler(eu); pos.set(x, y + bob + (vivo ? 0 : (1 - k) * 0.4), z); sc.setScalar(k);
    R.compose(pos, qu, sc);
    const idx = cnt[t]++;
    const tm = S.team[i];
    // piernas
    const sw = Math.sin(ph) * 0.65 * mv;
    for (let l = 0; l < 2; l++) {
      const li = lcnt[t]++;
      L.makeRotationX(l ? -sw : sw);
      T2.multiplyMatrices(R, piv[t].leg); T2.multiply(legOff[t][l]); T2.multiply(L);
      tipos[t].leg.im.setMatrixAt(li, T2);
      tipos[t].leg.im.setColorAt(li, COLOR[tm]);
    }
    tipos[t].core.im.setMatrixAt(idx, R); tipos[t].core.im.setColorAt(idx, COLOR[tm]);
    // gorro (de muerto sale volando: se dibuja aparte)
    if (vivo) { T2.multiplyMatrices(R, piv[t].hat); tipos[t].hat.im.setMatrixAt(idx, T2); }
    else { T2.makeScale(0, 0, 0); tipos[t].hat.im.setMatrixAt(idx, T2); }
    tipos[t].hat.im.setColorAt(idx, COLOR[tm]);
    // brazos
    const at = S.atk[i];
    let rR, rL, zR = 0, zL = 0;
    if (t === SOLDIER) {
      if (at < 0.34) { const u = at / 0.34; rR = u < 0.35 ? -2.4 * (u / 0.35) : -2.4 + 3.1 * ((u - 0.35) / 0.65); }
      else rR = -0.25 + Math.sin(ph) * 0.35 * mv;
      rL = -0.15 - Math.sin(ph) * 0.25 * mv;
    } else {
      const apunta = at < 0.9 && S.tgt[i] >= 0;
      if (apunta) { const u = Math.min(1, at / 0.12); rL = -1.35 * (at < 0.12 ? u : 1); rR = at < 0.06 ? -1.2 : -1.35 + Math.min(0.4, (at - 0.06) * 2); zR = 0.25; }
      else { rL = -0.2 - Math.sin(ph) * 0.3 * mv; rR = Math.sin(ph) * 0.35 * mv; }
    }
    parte(t, 'armR', idx, rR, zR); tipos[t].armR.im.setColorAt(idx, COLOR[tm]);
    parte(t, 'armL', idx, rL, zL); tipos[t].armL.im.setColorAt(idx, COLOR[tm]);
    // sombra de contacto
    M.makeTranslation(x, y + 0.04, z); M.scale(sc.setScalar(k));
    sombraIM.setMatrixAt(ns++, M);
    if (vivo && S.blk[i] === sel && na < 200) { M.makeTranslation(x, y + 0.05, z); aroIM.setMatrixAt(na++, M); }
  }
  for (let t = 0; t < 2; t++) {
    for (const k of PARTES) { const im = tipos[t][k].im; im.count = k === 'leg' ? lcnt[t] : cnt[t]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }
  sombraIM.count = ns; sombraIM.instanceMatrix.needsUpdate = true;
  aroIM.count = na; aroIM.instanceMatrix.needsUpdate = true;
  aroIM.material.opacity = 0.55 + 0.35 * Math.sin(performance.now() / 160);
}

const fwd = new THREE.Vector3(), ZERO = new THREE.Vector3();
function dibujarFlechas(alpha) {
  let n = 0;
  for (const f of S.arrows) {
    const u = Math.min(1, (f.t + DT * alpha) / f.T), u2 = Math.min(1, u + 0.03);
    const p = (w) => [f.sx + (f.tx - f.sx) * w, f.sy + (f.ty - f.sy) * w + Math.sin(w * Math.PI) * (1.2 + f.T * 3.2), f.sz + (f.tz - f.sz) * w];
    const a = p(u), b = p(u2);
    pos.set(a[0], a[1], a[2]); fwd.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    M.lookAt(ZERO, fwd.negate(), UP); qu.setFromRotationMatrix(M);
    M.compose(pos, qu, sc.setScalar(1));
    flechaIM.setMatrixAt(n++, M);
    if (n >= 2400) break;
  }
  for (const c of flechasClavadas) {
    if (n >= 2500) break;
    M.compose(pos.set(c.x, c.y, c.z), c.q, sc.setScalar(c.life < 0.5 ? c.life * 2 : 1));
    flechaIM.setMatrixAt(n++, M);
  }
  flechaIM.count = n; flechaIM.instanceMatrix.needsUpdate = true;
}

const CONF = ['#FFFFFF', '#FFD45E', '#F08CB4', '#9FDCC4'];
function eventos() {
  for (const e of S.ev) {
    if (e.k === 'muere') {
      const i = e.i, x = S.x[i], z = S.z[i], y = altura(x, z), t = S.type[i];
      for (let k = 0; k < 9; k++) {
        const c = k < 3 ? COLOR[S.team[i]] : new THREE.Color(CONF[k % 4]);
        if (conf.length < 2900) conf.push({ x, y: y + 0.6, z, vx: (Math.random() - 0.5) * 3, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 1.3 + Math.random() * 0.5, c });
      }
      if (volando[t].length < 290) volando[t].push({ x, y: y + 0.9, z, vx: (Math.random() - 0.5) * 2.5, vy: 4.5 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2.5, r: 0, vr: 8 + Math.random() * 6, life: 1.6, c: COLOR[S.team[i]] });
      if (S.team[i] === PLAYER && S.blk[i] === sel && !S.blocks[sel].vivos) { sel = -1; }
    } else if (e.k === 'golpe' || e.k === 'escudo') {
      if (est.length < 590 && Math.random() < (e.k === 'escudo' ? 0.5 : 0.7)) {
        const i = e.i, x = S.x[i], z = S.z[i];
        est.push({ x: x + (Math.random() - 0.5) * 0.4, y: altura(x, z) + 1.25, z, vy: 1.4, life: 0.55, r: Math.random() * 6, escudo: e.k === 'escudo' });
      }
    } else if (e.k === 'clavada') {
      const y = altura(e.x, e.z);
      const dir = new THREE.Vector3(e.x - e.sx, -1.1, e.z - e.sz).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir.clone().negate(), UP));
      const back = dir.clone().multiplyScalar(-0.22);
      if (flechasClavadas.length > 500) flechasClavadas.shift();
      flechasClavadas.push({ x: e.x + back.x, y: y + back.y + 0.05, z: e.z + back.z, q, life: 3 });
    }
  }
  S.ev.length = 0;
}

function particulas(dt) {
  const g = 9;
  let n = 0;
  for (let k = conf.length - 1; k >= 0; k--) {
    const c = conf[k]; c.life -= dt; if (c.life <= 0) { conf.splice(k, 1); continue; }
    c.vy -= g * dt * 0.55; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.vr * dt;
    const fl = altura(c.x, c.z) + 0.03; if (c.y < fl) { c.y = fl; c.vx *= 0.6; c.vz *= 0.6; c.vy = 0; c.vr *= 0.8; }
    qu.setFromEuler(eu.set(c.r, c.r * 0.7, 0, 'XYZ'));
    M.compose(pos.set(c.x, c.y, c.z), qu, sc.setScalar(Math.min(1, c.life * 2)));
    confIM.setMatrixAt(n, M); confIM.setColorAt(n, c.c); n++;
  }
  confIM.count = n; confIM.instanceMatrix.needsUpdate = true; if (confIM.instanceColor) confIM.instanceColor.needsUpdate = true;
  n = 0;
  for (let k = est.length - 1; k >= 0; k--) {
    const s = est[k]; s.life -= dt; if (s.life <= 0) { est.splice(k, 1); continue; }
    s.y += s.vy * dt; s.r += dt * 5;
    qu.copy(camera.quaternion); M.compose(pos.set(s.x, s.y, s.z), qu, sc.setScalar((s.escudo ? 0.7 : 1) * Math.min(1, s.life * 4)));
    estIM.setMatrixAt(n++, M);
  }
  estIM.count = n; estIM.instanceMatrix.needsUpdate = true;
  for (let t = 0; t < 2; t++) {
    const im = tipos[t].volando; n = 0;
    for (let k = volando[t].length - 1; k >= 0; k--) {
      const h = volando[t][k]; h.life -= dt; if (h.life <= 0) { volando[t].splice(k, 1); continue; }
      h.vy -= g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.r += h.vr * dt;
      const fl = altura(h.x, h.z) + 0.1; if (h.y < fl) { h.y = fl; h.vy *= -0.35; h.vx *= 0.5; h.vz *= 0.5; h.vr *= 0.5; }
      qu.setFromEuler(eu.set(h.r, h.r * 0.5, h.r * 0.3, 'XYZ'));
      M.compose(pos.set(h.x, h.y, h.z), qu, sc.setScalar(Math.min(1, h.life * 2.5)));
      M.multiply(T2.makeTranslation(0, -0.1, 0));
      im.setMatrixAt(n, M); im.setColorAt(n, h.c); n++;
    }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  for (let k = flechasClavadas.length - 1; k >= 0; k--) { flechasClavadas[k].life -= dt; if (flechasClavadas[k].life <= 0) flechasClavadas.splice(k, 1); }
}

function flechasOrden(tReal) {
  for (const b of S.blocks) {
    if (b.team !== PLAYER) continue;
    let f = ordenFlechas[b.id];
    const o = b.orden;
    let tx = null, tz = null;
    if (b.vivos && o.k === 'atacar') { const t = S.blocks[o.b]; if (t.vivos) { tx = t.cx; tz = t.cz; } }
    else if (b.vivos && o.k === 'mover') { tx = o.x; tz = o.z; }
    if (tx === null) { if (f) f.mesh.visible = false; continue; }
    if (!f) {
      const mesh = new THREE.Mesh(GFO, new THREE.MeshBasicMaterial({ color: o.k === 'atacar' ? '#FFFFFF' : '#FFF3C4', transparent: true, opacity: 0.85, depthTest: false }));
      mesh.renderOrder = 10; scene.add(mesh); f = ordenFlechas[b.id] = { mesh };
    }
    const dx = tx - b.cx, dz = tz - b.cz, d = Math.hypot(dx, dz);
    const ini = Math.min(5, d * 0.3), largo = Math.max(1, d - ini - 4);
    f.mesh.visible = d > 6;
    f.mesh.position.set(b.cx + dx / d * ini, Math.max(altura(b.cx, b.cz), altura(tx, tz)) + 0.3, b.cz + dz / d * ini);
    f.mesh.rotation.set(0, Math.atan2(dx, dz), 0);
    f.mesh.scale.set(1.4, 1, largo);
    f.mesh.material.color.set(o.k === 'atacar' ? '#FFFFFF' : '#FFF3C4');
    f.mesh.material.opacity = 0.6 + 0.25 * Math.sin(tReal * 6);
  }
}

const vp = new THREE.Vector3();
function pintarChapas() {
  asegurarChapas();
  const marco = document.getElementById('marco').getBoundingClientRect();
  for (const c of chapas) {
    const b = c.b;
    if (!b.vivos) { c.d.style.display = 'none'; continue; }
    vp.set(b.cx, altura(b.cx, b.cz) + 3.2, b.cz).project(camera);
    if (vp.z > 1) { c.d.style.display = 'none'; continue; }
    c.d.style.display = 'flex';
    c.d.style.left = ((vp.x + 1) / 2 * innerWidth - marco.left) + 'px';
    c.d.style.top = ((1 - vp.y) / 2 * innerHeight) + 'px';
    const html = (b.team === PLAYER ? ICONW[b.type] : ICONW[b.type]) + b.vivos;
    if (html !== c.html) { c.d.innerHTML = html; c.html = html; }
    c.d.classList.toggle('sel', b.id === sel);
  }
}

function momentos(tReal) {
  for (const m of S.momentos) {
    const cls = m.k === 'peligro' || m.k === 'aviso' ? 'peligro' : 'bien';
    if (m.lento && tReal - ultimoLento > 7) {
      lentoHasta = tReal + 2.0; ultimoLento = tReal;           // 2 s al 25 %
      vibrar(m.k === 'peligro' ? [30, 50, 30, 50, 30] : [20, 40, 20]);
      aviso(m.txt, cls, 2300);
      if (m.k === 'peligro') ayuda('¡Reacciona! Toca un bloque tuyo y lánzalo contra ellos.');
      if (m.b !== undefined && chapas[m.b]) { const d = chapas[m.b].d; d.classList.add('latido'); setTimeout(() => d.classList.remove('latido'), 2400); }
    } else if (!m.lento || tReal - ultimoLento > 2.5) aviso(m.txt, cls, 1500);
  }
  S.momentos.length = 0;
}

function mostrarFin() {
  finMostrado = true;
  const yo = contar(S, PLAYER), riv = contar(S, ENEMY);
  const totalYo = S.blocks.filter((b) => b.team === PLAYER).reduce((a, b) => a + b.total, 0);
  const totalRiv = S.blocks.filter((b) => b.team === ENEMY).reduce((a, b) => a + b.total, 0) + (S.oleadas.slice(S.oleada).reduce((a, o) => a + o.b.length * S.porBloque, 0));
  const v = S.resultado === 'victoria';
  const mm = Math.floor(S.t / 60), ss = String(Math.floor(S.t % 60)).padStart(2, '0');
  const caja = document.querySelector('#fin .caja');
  caja.innerHTML = `<h1 class="${v ? 'v' : 'd'}">${v ? '¡Victoria!' : 'Derrota'}</h1>
    <div class="linea">Sobreviven <b>${yo[0]}</b> soldados y <b>${yo[1]}</b> arqueros tuyos <span style="opacity:.6">(de ${totalYo})</span></div>
    <div class="linea">Al rival le quedan <b>${riv[0]}</b> soldados y <b>${riv[1]}</b> arqueros <span style="opacity:.6">(de ${totalRiv})</span></div>
    <div class="linea">Órdenes usadas: <b>${CFG.cpInicial - S.cp}</b> de ${CFG.cpInicial} · ${mm}:${ss}</div>
    <div class="botones"><button id="otra">Repetir batalla</button><button class="sec" id="cambio">Probar ${MODO === 'atacar' ? 'DEFENDER' : 'ATACAR'}</button></div>`;
  document.getElementById('fin').classList.add('ver');
  vibrar(v ? [30, 60, 30, 60, 80] : [80, 80, 40]);
  document.getElementById('otra').onclick = () => { vibrar(10); nueva(); };
  document.getElementById('cambio').onclick = () => { const q = new URLSearchParams(location.search); q.set('modo', MODO === 'atacar' ? 'defender' : 'atacar'); location.search = q.toString(); };
}

// ------------------------------------------------------------------ bucle
let nFrame = 0, tPrev = performance.now(), tReal = 0, fpsAcc = 0, fpsN = 0, fpsMal = 0, calidad = 2;
nueva();
const adelantar = +(Q.get('t') || 0);           // solo para pruebas: ?t=40 adelanta la batalla
if (adelantar) { for (let k = 0; k < adelantar / DT && !S.resultado; k++) { paso(S); eventos(); S.momentos.length = 0; } }
if (Q.has('zoom')) cam.dist = Math.max(cam.min, cam.dist / +Q.get('zoom'));
if (Q.has('cx')) cam.tx = +Q.get('cx'); if (Q.has('cz')) cam.tz = +Q.get('cz');
if (Q.has('sel')) sel = +Q.get('sel');
renderer.shadowMap.needsUpdate = true;
document.getElementById('carga').remove();

function frame(now) {
  const dtR = Math.min(0.1, (now - tPrev) / 1000); tPrev = now; tReal += dtR;
  let escala = pausado ? 0 : velocidad;
  const lento = tReal < lentoHasta;
  document.getElementById('lento').classList.toggle('ver', lento);
  if (lento) escala = 0.25;
  if (S.resultado && !finMostrado) { if (!finEn) finEn = tReal + 1.6; escala = 0.3; if (tReal > finEn) mostrarFin(); }
  if (Q.has('congelar')) escala = 0;
  acc += dtR * escala;
  let pasos = 0;
  while (acc >= DT && pasos < 8) { paso(S); acc -= DT; pasos++; eventos(); momentos(tReal); }
  if (pasos === 8) acc = 0;
  const alpha = acc / DT;
  dibujarUnidades(alpha, dtR * escala, S.t + acc);
  dibujarFlechas(alpha);
  particulas(dtR * (escala > 0 ? Math.max(escala, 0.25) : 0));
  ponerCamara();
  flechasOrden(tReal);
  pintarChapas();
  if ((++nFrame & 7) === 0) pintarUI();
  renderer.render(scene, camera);
  // rendimiento: si va lento, se baja la calidad y se anota
  fpsAcc += dtR; fpsN++;
  if (fpsAcc > 1) {
    const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    const vivos = contar(S, 0)[0] + contar(S, 0)[1] + contar(S, 1)[0] + contar(S, 1)[1];
    document.getElementById('fps').textContent = `${Math.round(fps)} fps · ${vivos} en el campo`;
    window.__fps = fps;
    if (fps < 40 && !pausado) fpsMal++; else fpsMal = 0;
    if (fpsMal >= 3 && calidad > 0) {
      fpsMal = 0; calidad--;
      if (calidad === 1) { PR = 1; renderer.setPixelRatio(1); resize(); }
      else { sol.castShadow = false; renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__ta = { get S() { return S; }, cam, toque, tocarBloque, dar };
