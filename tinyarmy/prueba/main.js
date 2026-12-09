// TinyArmy v2 · batalla «a lo Food Hunt»: tocas un montón y tus tropas salen y pelean solas.
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { mergeGeometries } from './lib/utils/BufferGeometryUtils.js';
import { crearPartida, tocar, NIVELES, SOLDIER, ARCHER, GANA_A } from './juego.js';

const Q = new URLSearchParams(location.search);
let guardado = 1; try { guardado = +localStorage.getItem('ta_nivel') || 1; } catch (e) {}
let NIVEL = Math.min(NIVELES.length, Math.max(1, +(Q.get('nivel') || guardado)));
const AZUL = new THREE.Color('#5B9BF2'), ROJO = new THREE.Color('#F06A5C');
const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let ultVib = 0; const tic = () => { const n = performance.now(); if (n - ultVib > 70) { ultVib = n; vibrar(6); } };

// ------------------------------------------------------------------ escena (luz cálida AC)
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('captura') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#BFE6FA'); scene.fog = new THREE.Fog('#BFE6FA', 90, 220);
const camera = new THREE.PerspectiveCamera(44, 1, 1, 500);
scene.add(new THREE.HemisphereLight('#D8EEFF', '#8CC46A', 1.55));
const sol = new THREE.DirectionalLight('#FFE7C2', 2.3);
sol.position.set(-40, 70, 25); sol.castShadow = true;
Object.assign(sol.shadow.camera, { left: -80, right: 80, top: 100, bottom: -100, near: 10, far: 220 });
sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0008; scene.add(sol);

function matAC() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTeam;')
      .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vColor.xyz = mix(vColor.xyz, instanceColor.xyz, aTeam);'));
  };
  return m;
}
const MAT = matAC();
function colorDeBlender(g) { if (g.getAttribute('color_1')) { g.setAttribute('color', g.getAttribute('color_1')); g.deleteAttribute('color_1'); } return g; }
function prepGeo(g) {
  g = colorDeBlender(g.clone());
  const c = g.getAttribute('color'), n = g.getAttribute('position').count, team = new Float32Array(n);
  for (let i = 0; i < n; i++) if (c.getX(i) > 0.9 && c.getY(i) < 0.1 && c.getZ(i) > 0.9) { team[i] = 1; c.setXYZ(i, 1, 1, 1); }
  g.setAttribute('aTeam', new THREE.BufferAttribute(team, 1)); return g;
}
const loader = new GLTFLoader();
const cargar = (u) => new Promise((ok, ko) => loader.load(u, ok, undefined, ko));
const [glbS, glbA, glbC] = await Promise.all(['modelos/soldado.glb', 'modelos/arquero.glb', 'modelos/campo.glb'].map(cargar));
glbC.scene.traverse((m) => { if (m.isMesh) { colorDeBlender(m.geometry); m.material = new THREE.MeshLambertMaterial({ vertexColors: true }); m.receiveShadow = true; m.castShadow = m.name === 'deco'; } });
scene.add(glbC.scene);
const suelo = glbC.scene.getObjectByName('suelo');

// altura del prado (misma fórmula que Blender)
function altura(x, z) {
  let h = 2.6 * Math.exp(-((x - 15) ** 2 + (z + 31) ** 2) / 230);
  h += 1.6 * Math.exp(-((x + 27) ** 2 + (z - 36) ** 2) / 170);
  h += 0.12 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
  const rx = -36 + 4 * Math.sin(z * 0.07), d = Math.abs(x - rx);
  if (d < 6) h -= 1.1 * (1 - (d / 6) ** 2);
  return h;
}

const MAXU = 700, PARTES = ['core', 'hat', 'leg', 'armR', 'armL'];
const tipos = [glbS, glbA].map((glb, t) => {
  const p = {};
  for (const k of PARTES) {
    const node = glb.scene.getObjectByName((t === 0 ? 'soldier_' : 'archer_') + k);
    const cap = k === 'leg' ? MAXU * 2 : MAXU;
    const im = new THREE.InstancedMesh(prepGeo(node.geometry), MAT, cap);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.frustumCulled = false; im.count = 0; scene.add(im);
    p[k] = { im, piv: node.position.clone() };
  }
  const hat = new THREE.InstancedMesh(p.hat.im.geometry, MAT, 200);
  hat.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600), 3); hat.frustumCulled = false; hat.count = 0; scene.add(hat);
  p.volando = hat; return p;
});
const sombraIM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 12).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#2E4A1E', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAXU);
sombraIM.frustumCulled = false; scene.add(sombraIM);
function geoFlecha() {
  const parts = [
    [new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4).rotateX(Math.PI / 2), '#C8965A'],
    [new THREE.ConeGeometry(0.05, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.47), '#EEF3F7'],
    [new THREE.BoxGeometry(0.12, 0.012, 0.16).translate(0, 0, -0.33), '#FAEED6'],
    [new THREE.BoxGeometry(0.012, 0.12, 0.16).translate(0, 0, -0.33), '#FAEED6'],
  ].map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(parts);
}
const flechaIM = new THREE.InstancedMesh(geoFlecha(), new THREE.MeshLambertMaterial({ vertexColors: true }), 800);
flechaIM.frustumCulled = false; flechaIM.count = 0; scene.add(flechaIM);
const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 2500);
confIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(7500), 3); confIM.frustumCulled = false; confIM.count = 0; scene.add(confIM);
function geoEstrella() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.07 : 0.17, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); }
const estIM = new THREE.InstancedMesh(geoEstrella(), new THREE.MeshBasicMaterial({ color: '#FFD94A', side: THREE.DoubleSide }), 400);
estIM.frustumCulled = false; estIM.count = 0; scene.add(estIM);
// banderines de los huecos del campamento (en el suelo)
const huecoIM = new THREE.InstancedMesh(new THREE.RingGeometry(1.25, 1.5, 28).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#FFF8EA', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 8);
huecoIM.frustumCulled = false; scene.add(huecoIM);

// ------------------------------------------------------------------ estado de la partida
let P, NV, L, S, U, esc, flechas, conf, est, volando, campV, fin, finEn, tReal = 0, enemigoT = 0, toquesHechos = 0;
const xCarril = (c) => (c - (L - 1) / 2) * 4.5;
const zFila = (r) => -1 - r * 4.6;
const xHueco = (i) => (i - (NV.huecos - 1) / 2) * 3.4, Z_CAMP = 10;
const xMonton = (m) => (m - (S - 1) / 2) * 3.8, Z_SALIDA = 17;

function nuevaPartida() {
  NV = NIVELES[NIVEL - 1]; P = crearPartida(NV); L = NV.rival.length; S = NV.tuyos.length;
  U = []; esc = []; flechas = []; conf = []; est = []; volando = [[], []]; campV = new Map(); fin = false; finEn = 0; toquesHechos = 0;
  // ejército rival: escuadrones en filas por carril
  for (let c = 0; c < L; c++) {
    esc[c] = NV.rival[c].map(([t, n], f) => {
      const sq = { t, c, f, units: [] };
      for (let k = 0; k < n; k++) {
        const col = k % 3, row = Math.floor(k / 3);
        const u = nueva(1, t, 0, 0); u.sx = (col - 1) * 0.95 + (row % 2 ? 0.2 : 0); u.sz = -row * 0.95; u.sq = sq;
        u.x = xCarril(c) + u.sx; u.z = zFila(f) + u.sz; u.a = 0; u.st = 'fila';
        sq.units.push(u);
      }
      return sq;
    });
  }
  for (let i = 0; i < 8; i++) huecoIM.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
  for (let i = 0; i < NV.huecos; i++) huecoIM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(xHueco(i), altura(xHueco(i), Z_CAMP) + 0.05, Z_CAMP));
  huecoIM.count = 0;
  document.getElementById('fin').classList.remove('ver');
  encuadre(); construirUI();
  ayuda(NIVEL === 1 ? 'Tus ⚔ soldados ganan a los 🏹 arqueros, y tus 🏹 arqueros a los ⚔ soldados. Toca un montón.' :
        NIVEL === 2 ? 'Si no tienen a quién atacar, esperan en el campamento. ¡Que no se llene!' : '');
  renderer.shadowMap.needsUpdate = true;
}
let sigU = 0;
function nueva(team, t, x, z) { const u = { id: sigU++, team, t, x, z, a: team ? 0 : Math.PI, st: '', vivo: true, muerto: -1, atk: 9, hit: 9, mov: 0, fase: Math.random() * 6, vic: null, marcado: false }; U.push(u); return u; }

// enemigo: fila visible de su escuadrón (cuántos vivos van delante en su carril)
function filaVisible(sq) { let r = 0; for (let f = 0; f < sq.f; f++) if (esc[sq.c][f].units.some((u) => u.vivo)) r++; return r; }
const enFrente = (sq) => filaVisible(sq) === 0;

// ------------------------------------------------------------------ tocar un montón
function tocarMonton(m) {
  if (P.resultado) return;
  const r = tocar(P, m);
  if (!r) return;
  toquesHechos++;
  vibrar(r.alCampamento ? [14, 30, 20] : 14);
  const x0 = xMonton(m);
  const total = r.trabajos.reduce((a, j) => a + j.k, 0) + (r.alCampamento ? r.alCampamento.n : 0) + (r.sobraSinSitio || 0);
  const nuevos = [];
  for (let k = 0; k < total; k++) {
    const u = nueva(0, r.t, x0 + ((k % 4) - 1.5) * 0.8, Z_SALIDA + Math.floor(k / 4) * 0.8);
    nuevos.push(u);
  }
  let i = 0;
  for (const j of r.trabajos) for (let k = 0; k < j.k; k++) mandar(nuevos[i++], j);
  if (r.alCampamento) { const cs = { id: r.alCampamento.id, t: r.t, units: [] }; campV.set(cs.id, cs); for (let k = 0; k < r.alCampamento.n; k++) { const u = nuevos[i++]; u.st = 'camp'; cs.units.push(u); } }
  for (; i < nuevos.length; i++) { nuevos[i].st = 'camp'; nuevos[i].sinSitio = true; }
  salidasCampamento(r.salidas);
  if (P.resultado === 'derrota') { aviso(P.motivo, 'peligro', 2500); vibrar([60, 60, 60]); }
  else if (P.campamento.length === NV.huecos - 1 && r.alCampamento) aviso('¡Solo queda un hueco en el campamento!', 'peligro', 1600);
  if (NIVEL <= 2 && toquesHechos === 1) ayuda(NIVEL === 1 ? 'Cada muñeco tuyo tumba a un rival. ¡Sigue!' : '');
  pintarUI();
}
function salidasCampamento(salidas) {
  for (const s of salidas) {
    const cs = campV.get(s.desde); if (!cs) continue;
    for (const j of s.trabajos) for (let k = 0; k < j.k; k++) { const u = cs.units.shift(); if (u) mandar(u, j); }
    if (!cs.units.length) campV.delete(s.desde);
    aviso('¡Salen del campamento!', 'bien', 900);
  }
}
// asignar un muñeco tuyo a un rival concreto de ese escuadrón
function mandar(u, j) {
  const sq = esc[j.carril][j.fila];
  const libres = sq.units.filter((e) => e.vivo && !e.marcado).sort((a, b) => b.sz - a.sz);
  const v = libres[0]; if (!v) { u.st = 'volver'; return; }
  v.marcado = true; u.vic = v; u.sq = sq;
  if (u.t === SOLDIER) u.st = 'ir';
  else { u.st = 'ir'; u.fx = xCarril(j.carril) + (Math.random() - 0.5) * 3.6; u.fz = 4.5 + Math.random() * 2; }
}

// ------------------------------------------------------------------ comportamiento (cada frame)
const VEL = [5.2, 4.4];
function andarHacia(u, tx, tz, v, dt) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
  if (d < 0.05) { u.mov = 0; return d; }
  const s = Math.min(d, v * dt); u.x += dx / d * s; u.z += dz / d * s; u.mov = 1;
  u.a = angLerp(u.a, Math.atan2(dx, dz), Math.min(1, dt * 12)); return d;
}
function angLerp(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }

function morir(e) {
  if (!e.vivo) return;
  e.vivo = false; e.muerto = tReal; tic();
  const y = altura(e.x, e.z);
  for (let k = 0; k < 10; k++) conf.push({ x: e.x, y: y + 0.7, z: e.z, vx: (Math.random() - 0.5) * 3, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 1.4, c: k < 3 ? (e.team ? ROJO : AZUL) : new THREE.Color(['#FFFFFF', '#FFD45E', '#F08CB4', '#9FDCC4'][k % 4]) });
  volando[e.t].push({ x: e.x, y: y + 0.9, z: e.z, vx: (Math.random() - 0.5) * 2.5, vy: 4.5 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2.5, r: 0, vr: 8 + Math.random() * 6, life: 1.6, c: e.team ? ROJO : AZUL });
  est.push({ x: e.x, y: y + 1.3, z: e.z, vy: 1.4, life: 0.55 });
}

function pensar(dt) {
  // rivales: cada uno camina a su sitio en la formación (al caer los de delante, avanzan)
  for (const fila of esc) for (const sq of fila) {
    const r = filaVisible(sq);
    for (const e of sq.units) {
      if (!e.vivo) continue;
      e.atk += dt; e.hit += dt;
      const tx = xCarril(sq.c) + e.sx, tz = zFila(r) + e.sz;
      if (e.atacante && e.atacante.st === 'pegar' && Math.hypot(e.atacante.x - e.x, e.atacante.z - e.z) < 2) { e.mov = 0; e.a = angLerp(e.a, Math.atan2(e.atacante.x - e.x, e.atacante.z - e.z), dt * 10); }
      else { andarHacia(e, tx, tz, 3.2, dt); if (e.mov === 0) e.a = angLerp(e.a, 0, dt * 6); }
    }
  }
  // tus tropas
  for (const u of U) {
    if (u.team !== 0 || !u.vivo) continue;
    u.atk += dt;
    const v = u.vic;
    if (u.st === 'ir' && v && !v.vivo) { u.st = 'volver'; }
    if (u.st === 'ir') {
      if (u.t === SOLDIER) {
        if (!enFrente(v.sq)) { const d = andarHacia(u, xCarril(v.sq.c) + (u.id % 5 - 2) * 0.9, 0.5 + (u.id % 3) * 0.9, VEL[0], dt); if (d < 0.05) u.a = Math.PI; }
        else {
          v.atacante = u;
          const d = andarHacia(u, v.x, v.z + 0.85, VEL[0], dt);
          if (d < 0.12) { u.st = 'pegar'; u.atk = 0; u.mov = 0; u.a = angLerp(u.a, Math.atan2(v.x - u.x, v.z - u.z), 1); }
        }
      } else {
        const d = andarHacia(u, u.fx, u.fz, VEL[1], dt);
        if (d < 0.1) { u.a = angLerp(u.a, Math.atan2(v.x - u.x, v.z - u.z), dt * 10); if (enFrente(v.sq)) { u.st = 'apuntar'; u.atk = 0; u.espera = 0.35 + Math.random() * 0.6; } }
      }
    } else if (u.st === 'pegar') {
      if (u.atk > 0.17 && v.vivo) { morir(v); }
      if (u.atk > 0.45) u.st = 'volver';
    } else if (u.st === 'apuntar') {
      u.a = angLerp(u.a, Math.atan2(v.x - u.x, v.z - u.z), dt * 10);
      if (u.atk > u.espera) {
        const d = Math.hypot(v.x - u.x, v.z - u.z);
        flechas.push({ sx: u.x, sy: altura(u.x, u.z) + 0.8, sz: u.z, tx: v.x, ty: altura(v.x, v.z) + 0.6, tz: v.z, t: 0, T: 0.55 + d / 26, v });
        u.st = 'volver'; u.atk = 0;
      }
    } else if (u.st === 'volver') {
      if (u.atk < 0.5 && u.t === ARCHER) { u.mov = 0; continue; }       // se queda un momento mirando la flecha
      const d = andarHacia(u, u.x * 0.6, Z_SALIDA + 3, VEL[u.t] * 0.9, dt);
      if (d < 0.3) { u.vivo = false; u.muerto = -2; }                     // vuelve al campamento de atrás
    } else if (u.st === 'camp') {
      // a su hueco del campamento
      let idx = 0, cs = null, pos = 0;
      for (const c of P.campamento) { const v2 = campV.get(c.id); if (v2 && v2.units.includes(u)) { cs = v2; pos = v2.units.indexOf(u); break; } idx++; }
      if (u.sinSitio) { andarHacia(u, (u.id % 5 - 2) * 0.8, Z_CAMP + 4, 3, dt); continue; }
      if (!cs) continue;
      const tx = xHueco(idx) + ((pos % 4) - 1.5) * 0.7, tz = Z_CAMP + (Math.floor(pos / 4) - 0.5) * 0.7;
      const d = andarHacia(u, tx, tz, VEL[u.t], dt);
      if (d < 0.05) u.a = angLerp(u.a, Math.PI, dt * 6);
    }
  }
  // flechas tuyas: al llegar, el rival cae
  for (let k = flechas.length - 1; k >= 0; k--) { const f = flechas[k]; f.t += dt; if (f.t >= f.T) { if (f.v && f.v.vivo) morir(f.v); if (f.adorno) est.push({ x: f.tx, y: f.ty + 0.3, z: f.tz, vy: 1, life: 0.4, chico: true }); flechas.splice(k, 1); } }
  // adorno: sus arqueros de delante disparan a tus soldados que se acercan (rebotan en el escudo)
  enemigoT -= dt;
  if (enemigoT <= 0) {
    enemigoT = 0.35;
    const corriendo = U.filter((u) => u.team === 0 && u.vivo && u.t === SOLDIER && u.st === 'ir' && u.z < 8);
    const tiradores = [];
    for (const fila of esc) for (const sq of fila) if (sq.t === ARCHER && enFrente(sq)) for (const e of sq.units) if (e.vivo && !e.marcado) tiradores.push(e);
    if (corriendo.length && tiradores.length) {
      const e = tiradores[Math.floor(Math.random() * tiradores.length)], u = corriendo[Math.floor(Math.random() * corriendo.length)];
      e.atk = 0; e.a = Math.atan2(u.x - e.x, u.z - e.z);
      flechas.push({ sx: e.x, sy: altura(e.x, e.z) + 0.8, sz: e.z, tx: u.x, ty: altura(u.x, u.z) + 0.55, tz: u.z - 0.4, t: 0, T: 0.5 + Math.hypot(u.x - e.x, u.z - e.z) / 26, adorno: true });
    }
  }
  for (let k = U.length - 1; k >= 0; k--) { const u = U[k]; if (!u.vivo && (u.muerto === -2 || tReal - u.muerto > 0.4)) U.splice(k, 1); }
}

// ------------------------------------------------------------------ cámara
const cam = { tx: 0, tz: 0, dist: 60, min: 14, max: 120 };
function encuadre() {
  // la zona de juego (del rival a tu línea de arqueros) ocupa la parte de arriba; abajo van el campamento y los montones
  const asp = innerWidth / innerHeight, vf = THREE.MathUtils.degToRad(camera.fov);
  const ancho = L * 4.5 + 1.5, zTop = zFila(NV.rival[0].length - 1) - 2.5, zBot = Z_CAMP + 1.5;
  const alto = zBot - zTop;
  cam.tz = (zTop + zBot) / 2; cam.tx = 0;
  const dW = ancho / 2 / (Math.tan(vf / 2) * asp), dH = alto / (0.6 * 2 * Math.tan(vf / 2)) * 0.9;
  cam.dist = Math.max(dW, dH, 22); cam.max = cam.dist * 1.8;
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.16, innerWidth, innerHeight);
}
function ponerCamara() {
  const polar = THREE.MathUtils.degToRad(46), ty = altura(cam.tx, cam.tz);
  camera.position.set(cam.tx, ty + Math.cos(polar) * cam.dist, cam.tz + Math.sin(polar) * cam.dist);
  camera.lookAt(cam.tx, ty, cam.tz);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (NV) encuadre(); }
addEventListener('resize', resize);
// zoom con dos dedos y arrastrar para mirar (lo que gustó)
const punteros = new Map(); let gesto = null;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (punteros.size === 2) { const [a, b] = [...punteros.values()]; gesto = { d0: Math.hypot(a.x - b.x, a.y - b.y), dist0: cam.dist }; }
  else gesto = { x0: e.clientX, y0: e.clientY, tx0: cam.tx, tz0: cam.tz }; });
canvas.addEventListener('pointermove', (e) => { const p = punteros.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
  if (punteros.size >= 2 && gesto.d0) { const [a, b] = [...punteros.values()]; cam.dist = THREE.MathUtils.clamp(gesto.dist0 * gesto.d0 / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cam.min, cam.max); }
  else if (gesto && gesto.x0 !== undefined) { const k = cam.dist * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
    cam.tx = THREE.MathUtils.clamp(gesto.tx0 - (p.x - gesto.x0) * k, -25, 25); cam.tz = THREE.MathUtils.clamp(gesto.tz0 - (p.y - gesto.y0) * k * 1.3, -40, 30); } });
const soltar = (e) => { punteros.delete(e.pointerId); if (!punteros.size) gesto = null; };
canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), cam.min, cam.max); }, { passive: false });

// ------------------------------------------------------------------ interfaz
const ICO = {
  [SOLDIER]: '<svg viewBox="0 0 40 40"><circle cx="15" cy="23" r="11" fill="#5B9BF2" stroke="#9A6B48" stroke-width="2.5"/><circle cx="15" cy="23" r="3.2" fill="#F0C75E"/><path d="M33 4 L36 7 L22 21 L19 18 Z" fill="#EEF3F7" stroke="#8a9aa8" stroke-width="1.2"/><path d="M17 17 L23 23" stroke="#F0C75E" stroke-width="3.5" stroke-linecap="round"/><path d="M18.5 22 L15 25.5" stroke="#9A6B48" stroke-width="3.5" stroke-linecap="round"/></svg>',
  [ARCHER]: '<svg viewBox="0 0 40 40"><path d="M12 3 Q36 20 12 37" fill="none" stroke="#B0845A" stroke-width="4" stroke-linecap="round"/><path d="M12 3 L12 37" stroke="#FAEED6" stroke-width="1.6"/><path d="M5 20 L34 20" stroke="#C8965A" stroke-width="2.4"/><path d="M34 20 L27 15.5 L27 24.5 Z" fill="#EEF3F7"/><path d="M5 20 L2 17 M5 20 L2 23" stroke="#FAEED6" stroke-width="2.4" stroke-linecap="round"/></svg>',
};
const icoRojo = (t) => ICO[t].replace('#5B9BF2', '#F06A5C');
let chapas = [];
function construirUI() {
  document.getElementById('nivel').textContent = 'Nivel ' + NIVEL;
  const ch = document.getElementById('chapas'); ch.innerHTML = ''; chapas = [];
  for (const fila of esc) for (const sq of fila) { const d = document.createElement('div'); d.className = 'chapa rival'; ch.appendChild(d); chapas.push({ d, sq, html: '' }); }
  pintarUI();
}
function pintarUI() {
  // montones
  const mm = document.getElementById('montones');
  mm.style.gridTemplateColumns = `repeat(${S}, 1fr)`;
  mm.innerHTML = P.montones.map((m, i) => {
    if (!m.length) return `<div class="monton vacio"></div>`;
    const [a, ...resto] = m;
    const puede = puedeAtacar(a.t);
    return `<div class="monton" data-m="${i}">
      ${resto.slice(0, 2).reverse().map((s, k) => `<div class="asoma" style="--k:${resto.slice(0, 2).length - k}">${ICO[s.t]}<b>${s.n}</b></div>`).join('')}
      <div class="carta ${NIVEL <= 2 && puede ? 'brilla' : ''}">${ICO[a.t]}<b>${a.n}</b><span class="gana">gana a ${a.t === SOLDIER ? '🏹' : '⚔️'}</span></div>
      ${m.length > 3 ? `<span class="mas">+${m.length - 3}</span>` : ''}</div>`;
  }).join('');
  mm.querySelectorAll('.monton[data-m]').forEach((el) => el.addEventListener('pointerup', (e) => { e.stopPropagation(); tocarMonton(+el.dataset.m); el.classList.add('pulsado'); }));
  // campamento
  const cc = document.getElementById('campamento');
  let html = '';
  for (let i = 0; i < NV.huecos; i++) { const s = P.campamento[i]; html += s ? `<div class="hueco lleno">${ICO[s.t]}<b>${s.n}</b></div>` : `<div class="hueco"></div>`; }
  cc.innerHTML = `<span class="titulo">Campamento</span><div class="huecos">${html}</div>`;
  cc.classList.toggle('apurado', P.campamento.length >= NV.huecos - 1);
}
function puedeAtacar(t) {
  return P.carriles.some((f) => { let i = 0; while (i < f.length && f[i].res >= f[i].n) i++; return f[i] && f[i].t === GANA_A[t]; });
}
const vp = new THREE.Vector3();
function pintarChapas() {
  let quedan = 0;
  const ml = document.getElementById('marco').getBoundingClientRect().left;
  for (const c of chapas) {
    const vivos = c.sq.units.filter((u) => u.vivo).length; quedan += vivos;
    if (!vivos) { c.d.style.display = 'none'; continue; }
    const fr = enFrente(c.sq);
    vp.set(xCarril(c.sq.c), altura(xCarril(c.sq.c), zFila(filaVisible(c.sq))) + 2.6, zFila(filaVisible(c.sq)) - 0.8).project(camera);
    c.d.style.display = 'flex'; c.d.style.left = ((vp.x + 1) / 2 * innerWidth - ml) + 'px'; c.d.style.top = ((1 - vp.y) / 2 * innerHeight) + 'px';
    c.d.style.opacity = fr ? 1 : 0.75; c.d.classList.toggle('frente', fr);
    const h = ICO[c.sq.t].replace('#5B9BF2', '#fff') + vivos;
    if (h !== c.html) { c.d.innerHTML = h; c.html = h; }
  }
  document.getElementById('rival').innerHTML = `Rival <b>${quedan}</b>`;
  return quedan;
}
let avisoT = 0;
function aviso(txt, cls = '', ms = 1500) { const a = document.getElementById('aviso'); a.textContent = txt; a.className = 'pill ver ' + cls; clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('ver'), ms); }
function ayuda(t) { const a = document.getElementById('ayuda'); a.textContent = t; a.style.opacity = t ? 1 : 0; }
document.getElementById('otra').addEventListener('pointerup', () => { vibrar(10); nuevaPartida(); });

function mostrarFin() {
  fin = true;
  const v = P.resultado === 'victoria';
  if (v) { try { localStorage.setItem('ta_nivel', String(Math.min(NIVELES.length, NIVEL + 1))); } catch (e) {} }
  const ultimo = NIVEL >= NIVELES.length;
  document.querySelector('#fin .caja').innerHTML = `<h1 class="${v ? 'v' : 'd'}">${v ? '¡Victoria!' : 'Derrota'}</h1>
    <div class="linea">${v ? `Has ganado el nivel ${NIVEL} con ${toquesHechos} toques.` : P.motivo}</div>
    ${!v ? '<div class="linea suave">Piensa el orden: lanza primero a los que tienen a quién atacar.</div>' : ''}
    <div class="botones">${v && !ultimo ? '<button id="sig">Siguiente nivel</button>' : ''}<button class="${v && !ultimo ? 'sec' : ''}" id="rep">${v ? 'Repetir' : 'Reintentar'}</button>
    ${v && ultimo ? '<div class="linea suave">¡Has acabado los niveles de la prueba!</div>' : ''}</div>`;
  document.getElementById('fin').classList.add('ver');
  vibrar(v ? [30, 60, 30, 60, 80] : [80, 80, 40]);
  const sig = document.getElementById('sig'); if (sig) sig.onclick = () => { NIVEL++; nuevaPartida(); };
  document.getElementById('rep').onclick = () => nuevaPartida();
}

// ------------------------------------------------------------------ dibujar muñecos (instancias)
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), Lm = new THREE.Matrix4(), T2 = new THREE.Matrix4();
const pos = new THREE.Vector3(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3(), fwd = new THREE.Vector3();
const piv = tipos.map((p) => Object.fromEntries(PARTES.map((k) => [k, new THREE.Matrix4().makeTranslation(p[k].piv.x, p[k].piv.y, p[k].piv.z)])));
const legOff = [new THREE.Matrix4().makeTranslation(-0.085, 0, 0), new THREE.Matrix4().makeTranslation(0.085, 0, 0)];
function dibujar(dt) {
  const cnt = [0, 0], lc = [0, 0]; let ns = 0;
  for (const u of U) {
    let k = 1;
    if (!u.vivo) { if (u.muerto < 0) continue; const d = tReal - u.muerto; if (d > 0.35) continue; k = 1 - d / 0.35; }
    const t = u.t, col = u.team ? ROJO : AZUL, y = altura(u.x, u.z);
    u.fase += dt * 10 * u.mov; const ph = u.fase, mv = u.mov;
    const hit = 0;
    eu.set(-0.35 * hit, u.a + (u.vivo ? 0 : (1 - k) * 6), 0, 'YXZ'); qu.setFromEuler(eu);
    pos.set(u.x, y + Math.abs(Math.sin(ph)) * 0.07 * mv + (u.vivo ? 0 : (1 - k) * 0.4), u.z); sc.setScalar(k);
    R.compose(pos, qu, sc);
    const i = cnt[t]++;
    const sw = Math.sin(ph) * 0.7 * mv;
    for (let l = 0; l < 2; l++) { const li = lc[t]++; Lm.makeRotationX(l ? -sw : sw); T2.multiplyMatrices(R, piv[t].leg).multiply(legOff[l]).multiply(Lm); tipos[t].leg.im.setMatrixAt(li, T2); tipos[t].leg.im.setColorAt(li, col); }
    tipos[t].core.im.setMatrixAt(i, R); tipos[t].core.im.setColorAt(i, col);
    if (u.vivo) T2.multiplyMatrices(R, piv[t].hat); else T2.makeScale(0, 0, 0);
    tipos[t].hat.im.setMatrixAt(i, T2); tipos[t].hat.im.setColorAt(i, col);
    let rR, rL, zR = 0;
    const at = u.atk;
    if (t === SOLDIER) {
      if (u.team === 0 && at < 0.4 && u.st !== 'ir') { const q = at / 0.4; rR = q < 0.35 ? -2.4 * (q / 0.35) : -2.4 + 3.1 * ((q - 0.35) / 0.65); }
      else rR = -0.25 + Math.sin(ph) * 0.4 * mv;
      rL = (u.team === 1 ? -0.5 : -0.15) - Math.sin(ph) * 0.25 * mv;     // los rivales con el escudo arriba
    } else {
      const apunta = u.st === 'apuntar' || (u.team === 0 && u.st === 'volver' && at < 0.5) || (u.team === 1 && at < 0.6);
      if (apunta) { rL = -1.4; rR = (u.st === 'apuntar') ? -1.2 - Math.min(0.35, at * 0.8) : -1.0; zR = 0.25; }
      else { rL = -0.25 - Math.sin(ph) * 0.3 * mv; rR = Math.sin(ph) * 0.4 * mv; }
    }
    Lm.makeRotationFromEuler(eu.set(rR, 0, zR, 'XYZ')); T2.multiplyMatrices(R, piv[t].armR).multiply(Lm); tipos[t].armR.im.setMatrixAt(i, T2); tipos[t].armR.im.setColorAt(i, col);
    Lm.makeRotationFromEuler(eu.set(rL, 0, 0, 'XYZ')); T2.multiplyMatrices(R, piv[t].armL).multiply(Lm); tipos[t].armL.im.setMatrixAt(i, T2); tipos[t].armL.im.setColorAt(i, col);
    M.makeTranslation(u.x, y + 0.04, u.z); M.scale(sc.setScalar(k)); sombraIM.setMatrixAt(ns++, M);
  }
  for (let t = 0; t < 2; t++) for (const k of PARTES) { const im = tipos[t][k].im; im.count = k === 'leg' ? lc[t] : cnt[t]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  sombraIM.count = ns; sombraIM.instanceMatrix.needsUpdate = true;
  // flechas en parábola
  let n = 0;
  for (const f of flechas) {
    const p = (w) => [f.sx + (f.tx - f.sx) * w, f.sy + (f.ty - f.sy) * w + Math.sin(w * Math.PI) * (1 + f.T * 3), f.sz + (f.tz - f.sz) * w];
    const u1 = Math.min(1, f.t / f.T), a = p(u1), b = p(Math.min(1, u1 + 0.03));
    fwd.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); M.lookAt(ZERO, fwd.negate(), UP); qu.setFromRotationMatrix(M);
    M.compose(pos.set(a[0], a[1], a[2]), qu, sc.setScalar(1)); flechaIM.setMatrixAt(n++, M);
  }
  flechaIM.count = n; flechaIM.instanceMatrix.needsUpdate = true;
  // confeti, estrellas, gorros volando
  n = 0;
  for (let k = conf.length - 1; k >= 0; k--) { const c = conf[k]; c.life -= dt; if (c.life <= 0) { conf.splice(k, 1); continue; }
    c.vy -= 5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.vr * dt; const fl = altura(c.x, c.z) + 0.03; if (c.y < fl) { c.y = fl; c.vx *= 0.6; c.vz *= 0.6; c.vy = 0; }
    qu.setFromEuler(eu.set(c.r, c.r * 0.7, 0, 'XYZ')); M.compose(pos.set(c.x, c.y, c.z), qu, sc.setScalar(Math.min(1, c.life * 2))); confIM.setMatrixAt(n, M); confIM.setColorAt(n, c.c); n++; }
  confIM.count = n; confIM.instanceMatrix.needsUpdate = true; confIM.instanceColor.needsUpdate = true;
  n = 0;
  for (let k = est.length - 1; k >= 0; k--) { const s = est[k]; s.life -= dt; if (s.life <= 0) { est.splice(k, 1); continue; } s.y += s.vy * dt;
    M.compose(pos.set(s.x, s.y, s.z), camera.quaternion, sc.setScalar((s.chico ? 0.6 : 1) * Math.min(1, s.life * 4))); estIM.setMatrixAt(n++, M); }
  estIM.count = n; estIM.instanceMatrix.needsUpdate = true;
  for (let t = 0; t < 2; t++) { const im = tipos[t].volando; n = 0;
    for (let k = volando[t].length - 1; k >= 0; k--) { const h = volando[t][k]; h.life -= dt; if (h.life <= 0) { volando[t].splice(k, 1); continue; }
      h.vy -= 9 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.r += h.vr * dt; const fl = altura(h.x, h.z) + 0.1; if (h.y < fl) { h.y = fl; h.vy *= -0.35; h.vx *= 0.5; h.vz *= 0.5; h.vr *= 0.5; }
      qu.setFromEuler(eu.set(h.r, h.r * 0.5, h.r * 0.3, 'XYZ')); M.compose(pos.set(h.x, h.y, h.z), qu, sc.setScalar(Math.min(1, h.life * 2.5))); im.setMatrixAt(n, M); im.setColorAt(n, h.c); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}

// ------------------------------------------------------------------ bucle
resize(); nuevaPartida();
document.getElementById('carga').remove();
let tPrev = performance.now(), fpsA = 0, fpsN = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now; tReal += dt;
  pensar(dt);
  dibujar(dt); ponerCamara();
  const quedan = pintarChapas();
  if ((Math.floor(tReal * 10) % 3) === 0) pintarUIsuave();
  if (P.resultado && !fin) {
    const quietos = !U.some((u) => u.team === 0 && u.vivo && (u.st === 'ir' || u.st === 'pegar' || u.st === 'apuntar')) && !flechas.some((f) => f.v);
    if (P.resultado === 'derrota' || (quietos && quedan === 0)) { if (!finEn) finEn = tReal + (P.resultado === 'derrota' ? 1.4 : 0.9); if (tReal > finEn) mostrarFin(); }
  }
  renderer.render(scene, camera);
  fpsA += dt; fpsN++; if (fpsA > 1) { window.__fps = fpsN / fpsA; document.getElementById('fps').textContent = Math.round(fpsN / fpsA) + ' fps'; fpsA = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}
let ultimoCamp = '';
function pintarUIsuave() { const k = JSON.stringify(P.campamento.map((c) => c.n)); if (k !== ultimoCamp) { ultimoCamp = k; pintarUI(); } }
requestAnimationFrame(frame);
window.__ta = { get P() { return P; }, tocarMonton, get U() { return U; }, cam };
