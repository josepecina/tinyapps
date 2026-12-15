// TinyArmy v4 · «Asedio de bolsillo»: preparar el ejército → sacar y meter escuadrones por la puerta → romper su muralla y tomar su bandera.
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { mergeGeometries } from './lib/utils/BufferGeometryUtils.js';
import * as J from './batalla.js';
const { SOLDADO, ARQUERO, CABALLO, ESCUDO, ANTORCHA, YO, RIVAL, TROPAS, NOMBRES, DT } = J;

const Q = new URLSearchParams(location.search);
const guardar = (k, v) => { try { localStorage.setItem('ta4_' + k, JSON.stringify(v)); } catch (e) {} };
const leer = (k, d) => { try { const v = localStorage.getItem('ta4_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
let NIVEL = +(Q.get('nivel') || leer('nivel', 1));
let monedero = leer('monedero', 20);
const estrellasNivel = leer('estrellas', {});
const AZUL = new THREE.Color('#5B9BF2'), ROJO = new THREE.Color('#F06A5C');
const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let ultVib = 0; const tic = (ms = 6) => { const n = performance.now(); if (n - ultVib > 60) { ultVib = n; vibrar(ms); } };

// ------------------------------------------------------------------ escena
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('captura') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#BFE6FA'); scene.fog = new THREE.Fog('#BFE6FA', 80, 200);
const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 500);
scene.add(new THREE.HemisphereLight('#D8EEFF', '#8CC46A', 1.55));
const sol = new THREE.DirectionalLight('#FFE7C2', 2.3); sol.position.set(-40, 70, 25); sol.castShadow = true;
Object.assign(sol.shadow.camera, { left: -60, right: 60, top: 70, bottom: -70, near: 10, far: 200 }); sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0008; scene.add(sol);
function matAC() { const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTeam;')
    .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vColor.xyz = mix(vColor.xyz, instanceColor.xyz, aTeam);')); }; return m; }
const MAT = matAC();
function colorDeBlender(g) { if (g.getAttribute('color_1')) { g.setAttribute('color', g.getAttribute('color_1')); g.deleteAttribute('color_1'); } return g; }
function prepGeo(g) { g = colorDeBlender(g.clone()); const c = g.getAttribute('color'), n = g.getAttribute('position').count, team = new Float32Array(n);
  for (let i = 0; i < n; i++) if (c.getX(i) > 0.9 && c.getY(i) < 0.1 && c.getZ(i) > 0.9) { team[i] = 1; c.setXYZ(i, 1, 1, 1); }
  g.setAttribute('aTeam', new THREE.BufferAttribute(team, 1)); return g; }
function tenir(g, col) { g = colorDeBlender(g.clone()); const c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) if (c.getX(i) > 0.9 && c.getY(i) < 0.1 && c.getZ(i) > 0.9) c.setXYZ(i, col.r, col.g, col.b); return g; }
const loader = new GLTFLoader(); const cargar = (u) => new Promise((ok, ko) => loader.load(u, ok, undefined, ko));
const NOMS = ['soldado', 'arquero', 'caballeria', 'escudero', 'antorchero'];
const glbs = await Promise.all([...NOMS, 'campo', 'fortaleza'].map((n) => cargar('modelos/' + n + '.glb')));
const glbC = glbs[5], glbF = glbs[6];
glbC.scene.traverse((m) => { if (m.isMesh) { colorDeBlender(m.geometry); m.material = new THREE.MeshLambertMaterial({ vertexColors: true }); m.receiveShadow = true; m.castShadow = m.name === 'deco'; } });
glbC.scene.scale.set(1, 0.35, 1); scene.add(glbC.scene);         // prado más llano para la batalla (misma fórmula ×0,35 en batalla.js)
const suelo = glbC.scene.getObjectByName('suelo');

const PREF = ['soldier_', 'archer_', 'cavalry_', 'shield_', 'torch_'], PARTES = ['core', 'hat', 'leg', 'armR', 'armL'], MAXU = 500, PATAS = [2, 2, 4, 2, 2];
const tipos = glbs.slice(0, 5).map((glb, t) => { const p = {};
  for (const k of PARTES) { const node = glb.scene.getObjectByName(PREF[t] + k), cap = k === 'leg' ? MAXU * PATAS[t] : MAXU;
    const im = new THREE.InstancedMesh(prepGeo(node.geometry), MAT, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.frustumCulled = false; im.count = 0; scene.add(im); p[k] = { im, piv: node.position.clone() }; }
  const hat = new THREE.InstancedMesh(p.hat.im.geometry, MAT, 120); hat.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(360), 3); hat.frustumCulled = false; hat.count = 0; scene.add(hat); p.volando = hat;
  return p; });
const piv = tipos.map((p) => Object.fromEntries(PARTES.map((k) => [k, new THREE.Matrix4().makeTranslation(p[k].piv.x, p[k].piv.y, p[k].piv.z)])));
const OFF = (x, z) => new THREE.Matrix4().makeTranslation(x, 0, z);
const HUM = [OFF(-0.085, 0), OFF(0.085, 0)];
const patas = [HUM, HUM, [OFF(-0.15, 0.3), OFF(0.15, 0.3), OFF(-0.15, -0.3), OFF(0.15, -0.3)], HUM, HUM];
const plano = (r, col, op, off) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: off });
const sombraIM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.36, 12).rotateX(-Math.PI / 2), plano(0, '#2E4A1E', 0.22, -2), MAXU); sombraIM.frustumCulled = false; scene.add(sombraIM);
function geoFlecha() { const parts = [[new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4).rotateX(Math.PI / 2), '#C8965A'], [new THREE.ConeGeometry(0.05, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.47), '#EEF3F7'],
  [new THREE.BoxGeometry(0.12, 0.012, 0.16).translate(0, 0, -0.33), '#FAEED6'], [new THREE.BoxGeometry(0.012, 0.12, 0.16).translate(0, 0, -0.33), '#FAEED6']]
  .map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(parts); }
const flechaIM = new THREE.InstancedMesh(geoFlecha(), new THREE.MeshLambertMaterial({ vertexColors: true }), 1200); flechaIM.frustumCulled = false; flechaIM.count = 0; scene.add(flechaIM);
const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 3000);
confIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(9000), 3); confIM.frustumCulled = false; confIM.count = 0; scene.add(confIM);
function geoEstrella() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.07 : 0.17, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); }
const estIM = new THREE.InstancedMesh(geoEstrella(), new THREE.MeshBasicMaterial({ color: '#FFD94A', side: THREE.DoubleSide }), 600); estIM.frustumCulled = false; estIM.count = 0; scene.add(estIM);
const polvoIM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: '#E8D2A6', transparent: true, opacity: 0.85 }), 600); polvoIM.frustumCulled = false; polvoIM.count = 0; scene.add(polvoIM);
const fuegoIM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), 900);
fuegoIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2700), 3); fuegoIM.frustumCulled = false; fuegoIM.count = 0; scene.add(fuegoIM);

// piezas del fuerte (teñidas del color de cada bando)
const pieza = (n) => glbF.scene.getObjectByName(n).geometry;
const matF = new THREE.MeshLambertMaterial({ vertexColors: true });
const geoBando = Object.fromEntries(['muro', 'torre', 'puerta', 'bandera'].map((n) => [n, [tenir(pieza(n), AZUL), tenir(pieza(n), ROJO)]]));
const geoPaja = colorDeBlender(pieza('paja').clone()), geoEscombro = colorDeBlender(pieza('escombro').clone());
const fuerte = new THREE.Group(); scene.add(fuerte);

// ------------------------------------------------------------------ estado del juego
let fase = 'preparar', N, B, ejercito = [], tReal = 0, acc = 0, finEn = 0, finVisto = false, conf = [], est = [], polvo = [], fuego = [], volando = [[], [], [], [], []], clavadas = [];
let piezasMuro = [[], []], piezasRotas = [[], []], piezasPaja = [], cuentaAtras = 0;
const yaSalieron = new Set();
function prepararNivel(n) {
  NIVEL = Math.max(1, Math.min(1000, n)); guardar('nivel', NIVEL); N = J.nivel(NIVEL); fase = 'preparar';
  const prev = leer('ejercito_' + NIVEL, null);
  ejercito = N.dados.map((tipo, i) => ({ tipo, dado: true, muro: prev?.[i]?.muro ?? false }));
  if (prev) prev.filter((e) => !e.dado).forEach((e) => ejercito.push({ tipo: e.tipo, dado: false, muro: e.muro }));
  ajustarExtras();
  B = J.crearBatalla(N, ejercito); finVisto = false; finEn = 0; clavadas = []; conf = []; polvo = []; fuego = [];
  document.getElementById('fin').classList.remove('ver');
  construirFuerte(); encuadre(); ui(); ayudaPrep();
}
function ajustarExtras() { // si no llegan las monedas, quita los extras del final
  while (costeExtras() > N.monedas + monedero) { const i = ejercito.map((e) => e.dado).lastIndexOf(false); if (i < 0) break; ejercito.splice(i, 1); }
}
const costeExtras = () => ejercito.filter((e) => !e.dado).reduce((a, e) => a + TROPAS[e.tipo].coste, 0);
function rehacer() { B = J.crearBatalla(N, ejercito); guardar('ejercito_' + NIVEL, ejercito); }
function comprar(t) {
  if (!N.tipos.includes(t)) return;
  if (ejercito.length >= 15) { aviso('El cuartel está lleno (15)', 'peligro'); return; }
  if (costeExtras() + TROPAS[t].coste > N.monedas + monedero) { temblar('monedas'); aviso('No te llegan las monedas', 'peligro', 1200); vibrar([10, 40, 10]); return; }
  ejercito.push({ tipo: t, dado: false, muro: false }); vibrar(12); rehacer(); ui();
}
function quitar(i) { if (ejercito[i].dado) return; ejercito.splice(i, 1); vibrar(10); rehacer(); ui(); }
function alMuro(i) {
  const e = ejercito[i]; if (e.tipo !== ARQUERO || !B.muros[YO].max) return;
  if (!e.muro && ejercito.filter((x) => x.muro).length >= 4) { aviso('Caben 4 escuadrones en la muralla', 'peligro'); return; }
  e.muro = !e.muro; vibrar(10); rehacer(); ui();
}
function empezar() {
  const gastoMonedero = Math.max(0, costeExtras() - N.monedas);
  if (gastoMonedero) { monedero -= gastoMonedero; guardar('monedero', monedero); }
  rehacer(); fase = 'batalla'; acc = 0; finVisto = false; finEn = 0; cuentaAtras = 1.2;
  vibrar([20, 40, 30]); aviso('¡A la batalla!', '', 1200);
  ayuda('Toca un escuadrón para que salga. Tócalo otra vez para que vuelva a casa a curarse.');
  ui();
}
function tocarEsc(id) {
  if (fase !== 'batalla' || B.resultado) return;
  const r = J.tocar(B, id); if (!r) return;
  const s = B.esc[id];
  vibrar(r === 'sale' ? [14, 25, 18] : [10, 20, 10]);
  aviso(r === 'sale' ? ['¡A por ellos!', '¡Arqueros, fuera!', '¡A la carga!', '¡Escudos!', '¡Fuego!'][s.tipo] : '¡Retirada!', r === 'sale' ? 'bien' : '', 800);
  ui();
}

// ------------------------------------------------------------------ fuerte (murallas, torres, puertas, banderas, paja)
function construirFuerte() {
  fuerte.clear(); piezasMuro = [[], []]; piezasRotas = [[], []]; piezasPaja = [];
  const add = (g, x, z, ry = 0, s = 1) => { const m = new THREE.Mesh(g, matF); m.position.set(x, J.altura(x, z), z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; fuerte.add(m); return m; };
  for (const team of [YO, RIVAL]) {
    const zm = J.zMuro(team), ry = team === YO ? Math.PI : 0;
    if (B.muros[team].max > 0) {
      for (const x of [-12, -8, -4, 4, 8, 12]) { piezasMuro[team].push(add(geoBando.muro[team], x, zm, ry)); const e = add(geoEscombro, x, zm, ry); e.visible = false; piezasRotas[team].push(e); }
      piezasMuro[team].push(add(geoBando.puerta[team], 0, zm, ry));
      for (const x of J.TORRES_X) piezasMuro[team].push(add(geoBando.torre[team], x, zm, ry, 0.85));
    }
    add(geoBando.bandera[team], 0, J.zBandera(team), ry, 0.9);
  }
  if (N.modo === 'bandera') { const m = add(geoBando.bandera[YO], 0, 0, 0, 0.7); m.material = new THREE.MeshLambertMaterial({ color: '#FFF3D6' }); }
  for (const p of B.paja) { const m = add(geoPaja, p.x, p.z, 0); piezasPaja.push({ m, p }); }
  renderer.shadowMap.needsUpdate = true;
}

// ------------------------------------------------------------------ cámara: libre (gira), cine y primera persona; vertical / horizontal
const cam = { tx: 0, tz: 0, dist: 50, yaw: 0, polar: 0.82, min: 8, max: 110, modo: 'libre', apaisado: false, foco: null, sigue: null };
const camVista = { pos: new THREE.Vector3(), mira: new THREE.Vector3() };
function encuadre() {
  const asp = innerWidth / innerHeight; cam.apaisado = asp > 1.15;
  const vf = THREE.MathUtils.degToRad(camera.fov);
  cam.yaw = cam.apaisado ? -Math.PI / 2 : 0;
  const ancho = cam.apaisado ? 62 : 32, alto = cam.apaisado ? 34 : 60;
  cam.dist = Math.max(ancho / 2 / (Math.tan(vf / 2) * asp), alto / (0.66 * 2 * Math.tan(vf / 2)) * 0.82, 20);
  cam.max = cam.dist * 1.6; cam.tx = 0; cam.tz = cam.apaisado ? 0 : 1.5; cam.polar = 0.82;
  camera.clearViewOffset();
  if (!cam.apaisado) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.1, innerWidth, innerHeight);
}
function objetivoCamara(dt) {
  const ty = 0;
  if (cam.modo === 'libre' || fase !== 'batalla') {
    const s = Math.sin(cam.polar);
    camVista.mira.set(cam.tx, ty, cam.tz);
    camVista.pos.set(cam.tx + Math.sin(cam.yaw) * s * cam.dist, ty + Math.cos(cam.polar) * cam.dist, cam.tz + Math.cos(cam.yaw) * s * cam.dist);
    return 1;
  }
  // centro de la pelea (los que han golpeado hace poco)
  let sx = 0, sz = 0, n = 0;
  for (const u of B.u) if (u.vivo && !u.dentro && u.atk < 1.2) { sx += u.x; sz += u.z; n++; }
  if (!n) for (const u of B.u) if (u.vivo && !u.dentro && u.esc.estado !== 'muro') { sx += u.x; sz += u.z; n++; }
  const fx = n ? sx / n : 0, fz = n ? sz / n : 0;
  cam.foco = cam.foco || new THREE.Vector3(fx, 0, fz); cam.foco.lerp(new THREE.Vector3(fx, 0, fz), Math.min(1, dt * 1.5));
  if (cam.modo === 'cine') {
    const yaw = cam.yaw + Math.sin(tReal * 0.18) * 0.7, polar = 0.95, dist = 24 + Math.sin(tReal * 0.11) * 5;
    camVista.mira.copy(cam.foco); camVista.pos.set(cam.foco.x + Math.sin(yaw) * Math.sin(polar) * dist, Math.cos(polar) * dist + 1, cam.foco.z + Math.cos(yaw) * Math.sin(polar) * dist);
    return 0.04;
  }
  // primera persona: detrás de la cabeza de uno de los tuyos que esté peleando
  if (!cam.sigue || !cam.sigue.vivo || cam.sigue.dentro) {
    let best = null, bd = 1e9; for (const u of B.u) if (u.vivo && u.team === YO && !u.dentro && u.esc.estado !== 'muro') { const d = (u.x - cam.foco.x) ** 2 + (u.z - cam.foco.z) ** 2; if (d < bd) { bd = d; best = u; } }
    cam.sigue = best;
  }
  const u = cam.sigue;
  if (!u) { cam.modo = 'cine'; return 0.04; }
  const fx2 = Math.sin(u.a), fz2 = Math.cos(u.a), alto = u.tipo === CABALLO ? 2.3 : 1.55;
  camVista.pos.set(u.x - fx2 * 2.8, (u.y || 0) + alto + 0.9, u.z - fz2 * 2.8); camVista.mira.set(u.x + fx2 * 8, (u.y || 0) + 0.8, u.z + fz2 * 8);
  return 0.12;
}
const camPos = new THREE.Vector3(0, 60, 40), camMira = new THREE.Vector3();
function ponerCamara(dt) {
  const k = objetivoCamara(dt);
  const kk = k >= 1 ? 1 : 1 - Math.pow(1 - k, dt * 60);
  camPos.lerp(camVista.pos, kk); camMira.lerp(camVista.mira, kk);
  camera.position.copy(camPos); camera.lookAt(camMira);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (N) encuadre(); }
addEventListener('resize', resize);
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
function sueloEn(cx, cy) { v2.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera); const h = ray.intersectObject(suelo, false)[0]; return h ? h.point : null; }
const punteros = new Map(); let gesto = null;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  if (punteros.size === 2) { const [a, b] = [...punteros.values()]; gesto = { dos: true, d0: Math.hypot(a.x - b.x, a.y - b.y), dist0: cam.dist, ang0: Math.atan2(b.y - a.y, b.x - a.x), yaw0: cam.yaw, my0: (a.y + b.y) / 2, polar0: cam.polar }; return; }
  gesto = { x0: e.clientX, y0: e.clientY, tx0: cam.tx, tz0: cam.tz, yaw0: cam.yaw, polar0: cam.polar, movido: false, girar: e.button === 2 || e.shiftKey }; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointermove', (e) => { const p = punteros.get(e.pointerId); if (!p || !gesto) return; p.x = e.clientX; p.y = e.clientY;
  if (gesto.dos && punteros.size >= 2) {
    const [a, b] = [...punteros.values()];
    cam.dist = THREE.MathUtils.clamp(gesto.dist0 * gesto.d0 / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cam.min, cam.max);
    cam.yaw = gesto.yaw0 - (Math.atan2(b.y - a.y, b.x - a.x) - gesto.ang0);                                  // girar con dos dedos
    cam.polar = THREE.MathUtils.clamp(gesto.polar0 + ((a.y + b.y) / 2 - gesto.my0) * 0.004, 0.25, 1.35);       // subir/bajar la vista
    libre(); return; }
  if (Math.hypot(p.x - gesto.x0, p.y - gesto.y0) > 8) gesto.movido = true;
  if (!gesto.movido) return;
  libre();
  if (gesto.girar) { cam.yaw = gesto.yaw0 - (p.x - gesto.x0) * 0.006; cam.polar = THREE.MathUtils.clamp(gesto.polar0 + (p.y - gesto.y0) * 0.004, 0.25, 1.35); return; }
  const k = cam.dist * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight, dx = (p.x - gesto.x0) * k, dy = (p.y - gesto.y0) * k * 1.3;
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  cam.tx = THREE.MathUtils.clamp(gesto.tx0 - dx * c - dy * s, -25, 25); cam.tz = THREE.MathUtils.clamp(gesto.tz0 + dx * s - dy * c, -32, 32); });
const soltar = (e) => { const p = punteros.get(e.pointerId); punteros.delete(e.pointerId); if (p && gesto && !gesto.dos && !gesto.movido && performance.now() - p.t0 < 450) toque(p.x, p.y); if (!punteros.size) gesto = null; };
canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); libre(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), cam.min, cam.max); }, { passive: false });
function libre() { if (cam.modo !== 'libre') { cam.modo = 'libre'; const d = camPos.clone().sub(camMira); cam.tx = camMira.x; cam.tz = camMira.z; cam.dist = Math.max(cam.min, Math.min(cam.max, d.length())); cam.yaw = Math.atan2(d.x, d.z); cam.polar = Math.acos(Math.max(-1, Math.min(1, d.y / d.length()))); pintarBotones(); } }
function toque(x, y) {
  if (fase !== 'batalla') return;
  const p = sueloEn(x, y); if (!p) return;
  let best = null, bd = 9;
  for (const u of B.u) if (u.vivo && u.team === YO) { const d = (u.x - p.x) ** 2 + (u.z - p.z) ** 2; if (d < bd) { bd = d; best = u; } }
  if (best) tocarEsc(best.esc.id);
}
const MODOS_CAM = ['libre', 'cine', 'primera'], NOMBRE_CAM = { libre: '🎥 Libre', cine: '🎬 Cine', primera: '👁 1.ª persona' };
document.getElementById('camara').addEventListener('pointerup', () => { cam.modo = MODOS_CAM[(MODOS_CAM.indexOf(cam.modo) + 1) % 3]; cam.sigue = null; vibrar(8); aviso(NOMBRE_CAM[cam.modo], '', 900); pintarBotones(); });
document.getElementById('girar').addEventListener('pointerup', async () => {
  vibrar(8);
  const ahora = cam.apaisado;
  try { if (!ahora) { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } else { await screen.orientation?.lock?.('portrait'); } } catch (e) {}
  setTimeout(() => { if ((innerWidth / innerHeight > 1.15) === ahora) { libre(); cam.yaw = Math.abs(cam.yaw) > 0.7 ? 0 : -Math.PI / 2; aviso(Math.abs(cam.yaw) > 0.7 ? 'Vista de lado' : 'Vista de frente', '', 900); } }, 450);
});

// ------------------------------------------------------------------ interfaz
const ICO = {
  [SOLDADO]: '<svg viewBox="0 0 40 40"><circle cx="15" cy="23" r="11" fill="#5B9BF2" stroke="#9A6B48" stroke-width="2.5"/><circle cx="15" cy="23" r="3.2" fill="#F0C75E"/><path d="M33 4 L36 7 L22 21 L19 18 Z" fill="#EEF3F7" stroke="#8a9aa8" stroke-width="1.2"/><path d="M17 17 L23 23" stroke="#F0C75E" stroke-width="3.5" stroke-linecap="round"/><path d="M18.5 22 L15 25.5" stroke="#9A6B48" stroke-width="3.5" stroke-linecap="round"/></svg>',
  [ARQUERO]: '<svg viewBox="0 0 40 40"><path d="M12 3 Q36 20 12 37" fill="none" stroke="#B0845A" stroke-width="4" stroke-linecap="round"/><path d="M12 3 L12 37" stroke="#FAEED6" stroke-width="1.6"/><path d="M5 20 L34 20" stroke="#C8965A" stroke-width="2.4"/><path d="M34 20 L27 15.5 L27 24.5 Z" fill="#EEF3F7"/></svg>',
  [CABALLO]: '<svg viewBox="0 0 40 40"><path d="M10 34 L12 22 Q12 12 20 9 L24 4 L26 9 Q33 12 33 19 L29 21 L25 17 L22 22 L24 34 Z" fill="#C8865A" stroke="#7A5A44" stroke-width="2" stroke-linejoin="round"/><path d="M20 9 Q15 14 14 22" stroke="#7A5A44" stroke-width="3" fill="none"/><circle cx="27" cy="13" r="1.6" fill="#4A3328"/><path d="M6 18 L18 26" stroke="#5B9BF2" stroke-width="3" stroke-linecap="round"/></svg>',
  [ESCUDO]: '<svg viewBox="0 0 40 40"><rect x="9" y="4" width="22" height="32" rx="5" fill="#5B9BF2" stroke="#9A6B48" stroke-width="3"/><path d="M20 8 L20 32 M12 17 L28 17" stroke="#FAEED6" stroke-width="3"/><circle cx="20" cy="17" r="3" fill="#F0C75E"/></svg>',
  [ANTORCHA]: '<svg viewBox="0 0 40 40"><path d="M18 37 L22 37 L23 16 L17 16 Z" fill="#B0845A" stroke="#7A5A44" stroke-width="1.5"/><path d="M20 3 C27 10 28 15 20 19 C12 15 13 10 20 3 Z" fill="#FF9B3D"/><path d="M20 9 C23 12 23 15 20 17 C17 15 17 12 20 9 Z" fill="#FFD45E"/><rect x="15" y="16" width="10" height="3" rx="1" fill="#5B9BF2"/></svg>',
};
const ICO_MODO = { batalla: '⚔️', asalto: '🏰', defensa: '🛡️', campo: '🌾', bandera: '🚩', arqueros: '🏹' };
function ui() {
  document.getElementById('nivel').innerHTML = `Nivel ${NIVEL}<span>${ICO_MODO[N.modo]} ${N.titulo}</span>`;
  document.getElementById('monedas').innerHTML = `🪙 <b>${monedero}</b>`;
  document.body.classList.toggle('prep', fase === 'preparar');
  const t = document.getElementById('tray');
  if (fase === 'preparar') {
    t.dataset.modo = 'prep';
    const libres = N.monedas + monedero - costeExtras();
    const su = {}; N.rival.forEach((x) => (su[x] = (su[x] || 0) + 1));
    t.innerHTML = `<div class="panel">
      <div class="fila-t"><b>${ICO_MODO[N.modo]} ${J.MODOS[N.modo].nombre}</b><span>${J.MODOS[N.modo].texto}</span></div>
      <div class="fila-t su">Su ejército: ${Object.entries(su).map(([k, v]) => `<span class="mini rojo">${ICO[k].replace(/#5B9BF2/g, '#fff')}</span>×${v}`).join(' ')} · ${N.habil < 0.35 ? 'novato' : N.habil < 0.7 ? 'listo' : 'muy listo'}</div>
      <div class="titulo-s">Tu ejército <small>(te lo dan + refuerzos)</small></div>
      <div class="ejercito">${ejercito.map((e, i) => `<div class="esc ${e.dado ? 'dado' : 'extra'} ${e.muro ? 'muro' : ''}" data-i="${i}">${ICO[e.tipo]}<b>${J.tamEscuadron(e.tipo, NIVEL)}</b>
        ${e.tipo === ARQUERO && B.muros[YO].max ? `<span class="torre" data-m="${i}" title="A la muralla">🏰</span>` : ''}${e.dado ? '' : '<span class="x">✕</span>'}</div>`).join('')}</div>
      <div class="titulo-s">Refuerzos <small>🪙 ${libres} para gastar</small></div>
      <div class="tienda">${[SOLDADO, ARQUERO, CABALLO, ESCUDO, ANTORCHA].map((ti) => { const ab = N.tipos.includes(ti), b = J.barras(ti), T = TROPAS[ti];
        if (!ab) return `<div class="tropa cerrada">${ICO[ti]}<b>${NOMBRES[ti]}</b><span class="cand">🔒 nivel ${[1, 1, 4, 7, 10][ti]}</span></div>`;
        return `<div class="tropa ${T.coste > libres ? 'cara' : ''}" data-t="${ti}">${ICO[ti]}<b>${NOMBRES[ti]}</b>
          <div class="stats">${Object.entries(b).map(([k, v]) => `<div class="st"><span>${k}</span><i>${'<em></em>'.repeat(v)}${'<s></s>'.repeat(5 - v)}</i></div>`).join('')}</div>
          <span class="coste">🪙${T.coste} · ${J.tamEscuadron(ti, NIVEL)} muñecos</span></div>`; }).join('')}</div>
      <button id="ya">¡A la batalla!</button></div>`;
    t.querySelectorAll('.tropa[data-t]').forEach((el) => el.addEventListener('pointerup', (e) => { e.stopPropagation(); comprar(+el.dataset.t); }));
    t.querySelectorAll('.esc').forEach((el) => el.addEventListener('pointerup', (e) => { e.stopPropagation(); const i = +el.dataset.i; if (e.target.closest('.torre')) alMuro(i); else if (!ejercito[i].dado) quitar(i); else if (ejercito[i].tipo === ARQUERO) alMuro(i); else aviso(J.QUE_HACE[ejercito[i].tipo], '', 1800); }));
    document.getElementById('ya').addEventListener('pointerup', (e) => { e.stopPropagation(); empezar(); });
  } else {
    const mis = B.esc.filter((s) => s.team === YO);
    if (t.dataset.modo !== 'batalla') {
      t.dataset.modo = 'batalla';
      t.innerHTML = '<div class="cartas">' + mis.map((s) => `<div class="carta" data-s="${s.id}"><div class="ico">${ICO[s.tipo]}</div><b class="n"></b><span class="barra"><i></i></span><span class="est"></span></div>`).join('') + '</div>';
      t.querySelectorAll('.carta[data-s]').forEach((el) => el.addEventListener('pointerdown', (e) => { e.stopPropagation(); tocarEsc(+el.dataset.s); }));
    }
    for (const s of mis) { const el = t.querySelector(`.carta[data-s="${s.id}"]`); if (!el) continue;
      const vidaTot = s.u.reduce((a, u) => a + (u.vivo ? u.vida : 0), 0) / (s.total * TROPAS[s.tipo].vida);
      el.className = 'carta ' + (s.vivos ? s.estado : 'muerta');
      el.querySelector('.n').textContent = s.vivos; el.querySelector('.barra i').style.width = Math.round(vidaTot * 100) + '%';
      el.querySelector('.est').textContent = !s.vivos ? 'Caídos' : { cuartel: 'Salir', saliendo: 'Saliendo', campo: 'Volver', volviendo: 'Volviendo', muro: 'Muralla' }[s.estado]; }
  }
  pintarBotones();
}
function pintarBotones() {
  document.getElementById('camara').textContent = NOMBRE_CAM[cam.modo].split(' ')[0];
  const hoy = new Date().toISOString().slice(0, 10);
  document.getElementById('regalo').classList.toggle('hay', leer('regalo', '') !== hoy);
}
// chapas: vida de las murallas y bandera que se está tomando (nada de números encima de los muñecos)
const chapas = {};
const vp = new THREE.Vector3();
function chapa(id, x, y, z, html, mostrar = true) {
  let c = chapas[id]; if (!c) { const d = document.createElement('div'); d.className = 'chapa'; document.getElementById('chapas').appendChild(d); c = chapas[id] = { d, html: '' }; }
  if (!mostrar) { c.d.style.display = 'none'; return; }
  vp.set(x, y, z).project(camera); if (vp.z > 1 || Math.abs(vp.x) > 1.2 || Math.abs(vp.y) > 1.2) { c.d.style.display = 'none'; return; }
  const ml = document.getElementById('marco').getBoundingClientRect().left;
  c.d.style.display = 'flex'; c.d.style.left = ((vp.x + 1) / 2 * innerWidth - ml) + 'px'; c.d.style.top = ((1 - vp.y) / 2 * innerHeight) + 'px';
  if (html !== c.html) { c.d.innerHTML = html; c.html = html; }
}
function pintarChapas() {
  const bat = fase === 'batalla';
  for (const team of [YO, RIVAL]) {
    const m = B.muros[team];
    chapa('muro' + team, 0, 5.2, J.zMuro(team), `<span class="b ${team ? 'r' : 'a'}"><i style="width:${m.max ? m.vida / m.max * 100 : 0}%"></i></span>`, m.max > 0 && !m.roto);
    const bd = B.banderas[team];
    chapa('band' + team, 0, 4.6, J.zBandera(team), `🚩<span class="b ${team ? 'a' : 'r'}"><i style="width:${bd.prog}%"></i></span>`, bat && bd.prog > 0.5);
  }
  if (N.modo === 'bandera') chapa('centro', 0, 4, 0, `<span class="b a"><i style="width:${B.captura[YO]}%"></i></span><span class="b r"><i style="width:${B.captura[RIVAL]}%"></i></span>`, true);
  const rv = J.contar(B, RIVAL), yo = J.contar(B, YO);
  document.getElementById('marcador').innerHTML = bat ? `<span class="a">${yo.total}</span> <small>vs</small> <span class="r">${rv.total}</span>` : '';
}
let avisoT = 0;
function aviso(txt, cls = '', ms = 1500) { const a = document.getElementById('aviso'); a.textContent = txt; a.className = 'pill ver ' + cls; clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('ver'), ms); }
function ayuda(t) { const a = document.getElementById('ayuda'); a.textContent = t || ''; a.style.opacity = t ? 1 : 0; }
function temblar(id) { const m = document.getElementById(id); m.classList.remove('temblor'); void m.offsetWidth; m.classList.add('temblor'); }
function ayudaPrep() { ayuda(NIVEL <= 2 ? 'Toca 🏰 en un arquero para subirlo a la muralla. Compra refuerzos abajo.' : ''); }
document.getElementById('otra').addEventListener('pointerup', () => { vibrar(10); prepararNivel(NIVEL); });
// regalo diario
document.getElementById('regalo').addEventListener('pointerup', () => {
  const hoy = new Date().toISOString().slice(0, 10);
  if (leer('regalo', '') === hoy) { aviso('Vuelve mañana a por otro regalo 🎁', '', 1500); return; }
  const ayer = new Date(Date.now() - 864e5).toISOString().slice(0, 10), racha = leer('regalo', '') === ayer ? leer('racha', 0) + 1 : 1;
  const premio = 10 + Math.min(6, racha - 1) * 5;
  monedero += premio; guardar('monedero', monedero); guardar('regalo', hoy); guardar('racha', racha);
  abrir(`<div class="regalo-caja">🎁</div><h1 class="v">¡Regalo del día!</h1><div class="linea">+${premio} 🪙 ${racha > 1 ? `· ${racha} días seguidos` : ''}</div><div class="linea suave">Cada día seguido, el regalo es más grande (hasta el día 7).</div><div class="botones"><button id="cerrar">¡Gracias!</button></div>`);
  document.getElementById('cerrar').onclick = cerrar; vibrar([20, 40, 20, 40, 60]); ui();
});
// selector de niveles (los 1000; todos abiertos en la prueba)
document.getElementById('nivel').addEventListener('pointerup', () => {
  let html = '<h1>Niveles</h1><div class="linea suave">En la prueba están todos abiertos. Del 1 al 12, hechos a mano.</div><div class="niveles">';
  for (let i = 1; i <= 1000; i++) { const m = J.nivel(i).modo, st = estrellasNivel[i] || 0; html += `<button class="nv ${i === NIVEL ? 'yo' : ''} ${i % 12 === 0 || m !== 'batalla' ? 'esp' : ''}" data-n="${i}"><b>${i}</b><span>${m === 'batalla' ? '' : ICO_MODO[m]}${'★'.repeat(st)}</span></button>`; }
  abrir(html + '</div><div class="botones"><button class="sec" id="cerrar">Cerrar</button></div>', true);
  document.querySelectorAll('.nv').forEach((b) => b.onclick = () => { cerrar(); prepararNivel(+b.dataset.n); });
  document.getElementById('cerrar').onclick = cerrar;
  document.querySelector('.nv.yo')?.scrollIntoView({ block: 'center' });
});
function abrir(html, alto = false) { const f = document.getElementById('fin'); f.querySelector('.caja').innerHTML = html; f.querySelector('.caja').classList.toggle('alta', alto); f.classList.add('ver'); }
function cerrar() { document.getElementById('fin').classList.remove('ver'); }
function mostrarFin() {
  finVisto = true; const v = B.resultado === 'victoria', st = J.estrellas(B);
  const premio = v ? 6 + st * 4 + Math.floor(NIVEL / 10) : 2;
  monedero += premio; guardar('monedero', monedero);
  if (v) { estrellasNivel[NIVEL] = Math.max(estrellasNivel[NIVEL] || 0, st); guardar('estrellas', estrellasNivel); guardar('nivel', Math.min(1000, NIVEL + 1)); }
  const yo = J.contar(B, YO).total, tot = B.u.filter((u) => u.team === YO).length;
  abrir(`<h1 class="${v ? 'v' : 'd'}">${v ? '¡Victoria!' : 'Derrota'}</h1>
    ${v ? `<div class="estrellas">${[1, 2, 3].map((k) => `<span class="${k <= st ? 'on' : ''}" style="animation-delay:${k * 0.18}s">★</span>`).join('')}</div>` : ''}
    <div class="linea">${B.motivo}</div><div class="linea suave">Vuelven a casa ${yo} de tus ${tot} · +${premio} 🪙</div>
    <div class="botones">${v && NIVEL < 1000 ? '<button id="sig">Siguiente nivel</button>' : ''}
    <button class="${v ? 'sec' : ''}" id="rep">Repetir con este ejército</button><button class="sec" id="camb">Cambiar el ejército</button></div>`);
  vibrar(v ? [30, 60, 30, 60, 80] : [80, 80, 40]);
  const sig = document.getElementById('sig'); if (sig) sig.onclick = () => { cerrar(); prepararNivel(NIVEL + 1); };
  document.getElementById('rep').onclick = () => { cerrar(); prepararNivel(NIVEL); empezar(); };
  document.getElementById('camb').onclick = () => { cerrar(); prepararNivel(NIVEL); };
  ui();
}

// ------------------------------------------------------------------ efectos
const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3();
function eventos() {
  for (const e of B.ev) {
    if (e.k === 'muere') { const u = B.u[e.u], y = (u.y || 0) + J.altura(u.x, u.z); tic(5);
      for (let k = 0; k < 10; k++) conf.push({ x: u.x, y: y + 0.7, z: u.z, vx: (Math.random() - 0.5) * 3, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 1.4, c: k < 3 ? (u.team ? ROJO : AZUL) : new THREE.Color(['#FFFFFF', '#FFD45E', '#F08CB4', '#9FDCC4'][k % 4]) });
      volando[u.tipo].push({ x: u.x, y: y + 1, z: u.z, vx: (Math.random() - 0.5) * 2.5, vy: 4.5 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2.5, r: 0, vr: 8 + Math.random() * 6, life: 1.6, c: u.team ? ROJO : AZUL }); }
    else if (e.k === 'golpe') { if (Math.random() < 0.5) { const u = B.u[e.u]; est.push({ x: u.x, y: (u.y || 0) + (u.tipo === CABALLO ? 1.8 : 1.3), z: u.z, vy: 1.3, life: 0.5, chico: e.escudo }); } }
    else if (e.k === 'carga' || e.k === 'paron') { const u = B.u[e.u]; vibrar(e.k === 'paron' ? [30, 20, 30] : 25); for (let k = 0; k < 8; k++) polvo.push({ x: u.x + (Math.random() - 0.5), y: 0.2, z: u.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 0.8 }); }
    else if (e.k === 'muro_golpe') { if (Math.random() < 0.3) polvo.push({ x: e.x, y: 1 + Math.random(), z: J.zMuro(e.team), vx: (Math.random() - 0.5), vy: 0.5, vz: 0, life: 0.6 }); if (e.fuego) for (let k = 0; k < 2; k++) fuego.push({ x: e.x + (Math.random() - 0.5) * 1.5, y: 0.6 + Math.random() * 1.2, z: J.zMuro(e.team), life: 0.9 }); }
    else if (e.k === 'muro_cae') { vibrar([60, 40, 90]); aviso(e.team === YO ? '¡Han roto tu muralla! Defiende la bandera' : '¡Muralla rota! ¡A por su bandera!', e.team === YO ? 'peligro' : 'bien', 2200);
      piezasMuro[e.team].forEach((m) => (m.visible = false)); piezasRotas[e.team].forEach((m) => (m.visible = true)); renderer.shadowMap.needsUpdate = true;
      for (let k = 0; k < 60; k++) polvo.push({ x: (Math.random() - 0.5) * 28, y: 0.5 + Math.random() * 2, z: J.zMuro(e.team) + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 1.2 }); }
    else if (e.k === 'paja_cae') { const pp = piezasPaja.find((q) => q.p === e.p); if (pp) { pp.m.visible = false; renderer.shadowMap.needsUpdate = true; } for (let k = 0; k < 20; k++) polvo.push({ x: e.p.x + (Math.random() - 0.5) * 3, y: 0.4, z: e.p.z, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: (Math.random() - 0.5), life: 1 }); }
    else if (e.k === 'clavada') { const dir = new THREE.Vector3(e.x - e.sx, -1.1, e.z - e.sz).normalize(); if (clavadas.length > 300) clavadas.shift();
      clavadas.push({ x: e.x - dir.x * 0.22, y: J.altura(e.x, e.z) + 0.05 - dir.y * 0.22, z: e.z - dir.z * 0.22, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ZERO, dir.clone().negate(), UP)), life: 3 }); }
    else if (e.k === 'sale' && B.esc[e.s].team === RIVAL && !yaSalieron.has(e.s)) { yaSalieron.add(e.s); const s = B.esc[e.s]; aviso(['¡Salen sus soldados!', '¡Salen sus arqueros!', '¡Sale su caballería!', '¡Salen sus escuderos!', '¡Salen sus antorcheros!'][s.tipo], 'peligro', 1100); vibrar(12); }
  }
  B.ev.length = 0;
}

// ------------------------------------------------------------------ dibujar
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), Lm = new THREE.Matrix4(), T2 = new THREE.Matrix4();
const pos = new THREE.Vector3(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), fwd = new THREE.Vector3(), colTmp = new THREE.Color();
const fases = new Map();
function dibujar(dt, alpha) {
  const cnt = [0, 0, 0, 0, 0], lc = [0, 0, 0, 0, 0]; let ns = 0;
  const pp = cam.modo === 'primera' && fase === 'batalla' ? cam.sigue : null;
  for (const u of B.u) {
    let k = 1; if (!u.vivo) { const d = B.t - u.muerto; if (d > 0.35) continue; k = 1 - d / 0.35; }
    if (u === pp) continue;                                  // en primera persona no te ves a ti mismo
    const t = u.tipo, col = u.team ? ROJO : AZUL;
    const x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha, y = J.altura(x, z) + (u.y || 0);
    const ph = (fases.get(u.id) || u.id) + dt * (t === CABALLO ? 13 : 10) * u.mov; fases.set(u.id, ph);
    const mv = u.mov, hit = u.golpe < 0.2 ? 1 - u.golpe / 0.2 : 0;
    eu.set(-0.3 * hit, u.a + (u.vivo ? 0 : (1 - k) * 6), 0, 'YXZ'); qu.setFromEuler(eu);
    pos.set(x, y + Math.abs(Math.sin(ph)) * (t === CABALLO ? 0.12 : 0.07) * mv + (u.vivo ? 0 : (1 - k) * 0.4), z); sc.setScalar(k); R.compose(pos, qu, sc);
    const i = cnt[t]++;
    for (let l = 0; l < PATAS[t]; l++) { const li = lc[t]++;
      const sw = t === CABALLO ? Math.sin(ph + (l < 2 ? 0 : Math.PI) + (l % 2) * 0.6) * 0.8 * mv : Math.sin(ph) * 0.7 * mv * (l ? -1 : 1);
      Lm.makeRotationX(sw); T2.multiplyMatrices(R, piv[t].leg).multiply(patas[t][l]).multiply(Lm); tipos[t].leg.im.setMatrixAt(li, T2); tipos[t].leg.im.setColorAt(li, col); }
    tipos[t].core.im.setMatrixAt(i, R); tipos[t].core.im.setColorAt(i, col);
    if (u.vivo) T2.multiplyMatrices(R, piv[t].hat); else T2.makeScale(0, 0, 0); tipos[t].hat.im.setMatrixAt(i, T2); tipos[t].hat.im.setColorAt(i, col);
    const at = u.atk; let rR = 0, rL = 0, zR = 0;
    if (t === SOLDADO) { if (at < 0.4) { const q = at / 0.4; rR = q < 0.35 ? -2.4 * (q / 0.35) : -2.4 + 3.1 * ((q - 0.35) / 0.65); } else rR = -0.25 + Math.sin(ph) * 0.4 * mv; rL = -0.15 - Math.sin(ph) * 0.25 * mv; }
    else if (t === ARQUERO) { if (at < 0.7) { rL = -1.4; rR = at < 0.08 ? -1.0 : -1.25 - Math.min(0.3, at); zR = 0.25; } else { rL = -0.25 - Math.sin(ph) * 0.3 * mv; rR = Math.sin(ph) * 0.4 * mv; } }
    else if (t === CABALLO) { rR = at < 0.3 ? -0.35 * Math.sin(at / 0.3 * Math.PI) : 0; }
    else if (t === ESCUDO) { rR = at < 0.3 ? -0.6 * Math.sin(at / 0.3 * Math.PI) : -0.1; rL = hit * 0.15; }
    else { rR = at < 0.35 ? -1.6 * Math.sin(at / 0.35 * Math.PI) : -0.3 + Math.sin(ph) * 0.2 * mv; rL = -0.1;
      if (u.vivo && Math.random() < dt * 6) fuego.push({ x: x + Math.sin(u.a) * 0.3 - Math.cos(u.a) * 0.24, y: y + 1.1, z: z + Math.cos(u.a) * 0.3 + Math.sin(u.a) * 0.24, life: 0.5, chico: true }); }
    Lm.makeRotationFromEuler(eu.set(rR, 0, zR, 'XYZ')); T2.multiplyMatrices(R, piv[t].armR).multiply(Lm); tipos[t].armR.im.setMatrixAt(i, T2); tipos[t].armR.im.setColorAt(i, col);
    Lm.makeRotationFromEuler(eu.set(rL, 0, 0, 'XYZ')); T2.multiplyMatrices(R, piv[t].armL).multiply(Lm); tipos[t].armL.im.setMatrixAt(i, T2); tipos[t].armL.im.setColorAt(i, col);
    M.makeTranslation(x, y + 0.04, z); M.scale(sc.set(k * (t === CABALLO ? 1.4 : 1), k, k * (t === CABALLO ? 2 : 1))); sombraIM.setMatrixAt(ns++, M);
  }
  for (let t = 0; t < 5; t++) for (const k of PARTES) { const im = tipos[t][k].im; im.count = k === 'leg' ? lc[t] : cnt[t]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  sombraIM.count = ns; sombraIM.instanceMatrix.needsUpdate = true;
  let n = 0;
  for (const f of B.flechas) { const p = (w) => [f.sx + (f.tx - f.sx) * w, f.sy + (f.ty - f.sy) * w + Math.sin(w * Math.PI) * (1 + f.T * 3), f.sz + (f.tz - f.sz) * w];
    const u1 = Math.min(1, (f.t + DT * alpha) / f.T), a = p(u1), b = p(Math.min(1, u1 + 0.03)); fwd.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); M.lookAt(ZERO, fwd.negate(), UP); qu.setFromRotationMatrix(M);
    M.compose(pos.set(a[0], a[1], a[2]), qu, sc.setScalar(1)); if (n < 1200) flechaIM.setMatrixAt(n++, M); }
  for (let k = clavadas.length - 1; k >= 0; k--) { const c = clavadas[k]; c.life -= dt; if (c.life <= 0) { clavadas.splice(k, 1); continue; } if (n < 1200) { M.compose(pos.set(c.x, c.y, c.z), c.q, sc.setScalar(Math.min(1, c.life * 2))); flechaIM.setMatrixAt(n++, M); } }
  flechaIM.count = n; flechaIM.instanceMatrix.needsUpdate = true;
  // paja ardiendo
  for (const p of B.paja) if (p.ardiendo > 0 && !p.caida && Math.random() < dt * 30) fuego.push({ x: p.x + (Math.random() - 0.5) * p.ancho, y: 0.3 + Math.random() * 0.8, z: p.z + (Math.random() - 0.5) * 0.6, life: 0.9 });
  n = 0;
  for (let k = conf.length - 1; k >= 0; k--) { const c = conf[k]; c.life -= dt; if (c.life <= 0) { conf.splice(k, 1); continue; } c.vy -= 5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.vr * dt; const fl = J.altura(c.x, c.z) + 0.03; if (c.y < fl) { c.y = fl; c.vx *= 0.6; c.vz *= 0.6; c.vy = 0; }
    qu.setFromEuler(eu.set(c.r, c.r * 0.7, 0, 'XYZ')); M.compose(pos.set(c.x, c.y, c.z), qu, sc.setScalar(Math.min(1, c.life * 2))); if (n < 3000) { confIM.setMatrixAt(n, M); confIM.setColorAt(n, c.c); n++; } }
  confIM.count = n; confIM.instanceMatrix.needsUpdate = true; confIM.instanceColor.needsUpdate = true;
  n = 0; for (let k = est.length - 1; k >= 0; k--) { const s = est[k]; s.life -= dt; if (s.life <= 0) { est.splice(k, 1); continue; } s.y += s.vy * dt; M.compose(pos.set(s.x, s.y, s.z), camera.quaternion, sc.setScalar((s.chico ? 0.6 : 1) * Math.min(1, s.life * 4))); if (n < 600) estIM.setMatrixAt(n++, M); }
  estIM.count = n; estIM.instanceMatrix.needsUpdate = true;
  n = 0; for (let k = polvo.length - 1; k >= 0; k--) { const s = polvo[k]; s.life -= dt; if (s.life <= 0) { polvo.splice(k, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; M.compose(pos.set(s.x, s.y, s.z), qu.identity(), sc.setScalar(0.6 + (1.2 - s.life) * 1.2)); if (n < 600) polvoIM.setMatrixAt(n++, M); }
  polvoIM.count = n; polvoIM.instanceMatrix.needsUpdate = true;
  n = 0; for (let k = fuego.length - 1; k >= 0; k--) { const f = fuego[k]; f.life -= dt; if (f.life <= 0) { fuego.splice(k, 1); continue; } f.y += dt * 1.6;
    M.compose(pos.set(f.x + Math.sin(f.y * 7) * 0.05, f.y, f.z), qu.identity(), sc.setScalar((f.chico ? 0.35 : 1) * Math.min(1, f.life * 1.8))); if (n < 900) { fuegoIM.setMatrixAt(n, M); fuegoIM.setColorAt(n, colTmp.set(f.life > 0.5 ? '#FFD45E' : '#FF8A3D')); n++; } }
  fuegoIM.count = n; fuegoIM.instanceMatrix.needsUpdate = true; fuegoIM.instanceColor.needsUpdate = true;
  for (let t = 0; t < 5; t++) { const im = tipos[t].volando; n = 0;
    for (let k = volando[t].length - 1; k >= 0; k--) { const h = volando[t][k]; h.life -= dt; if (h.life <= 0) { volando[t].splice(k, 1); continue; } h.vy -= 9 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.r += h.vr * dt; const fl = J.altura(h.x, h.z) + 0.1; if (h.y < fl) { h.y = fl; h.vy *= -0.35; h.vx *= 0.5; h.vz *= 0.5; h.vr *= 0.5; }
      qu.setFromEuler(eu.set(h.r, h.r * 0.5, h.r * 0.3, 'XYZ')); M.compose(pos.set(h.x, h.y, h.z), qu, sc.setScalar(Math.min(1, h.life * 2.5))); if (n < 120) { im.setMatrixAt(n, M); im.setColorAt(n, h.c); n++; } }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
}

// ------------------------------------------------------------------ bucle
resize(); prepararNivel(NIVEL);
document.getElementById('carga').remove();
let tPrev = performance.now(), fpsA = 0, fpsN = 0, uiT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now; tReal += dt;
  let alpha = 1;
  if (fase === 'batalla') {
    if (cuentaAtras > 0) cuentaAtras -= dt;
    else {
      acc += dt * (B.resultado ? 0.35 : 1);
      let n = 0; while (acc >= DT && n < 6) { J.paso(B); acc -= DT; n++; eventos(); }
      alpha = acc / DT;
    }
    uiT += dt; if (uiT > 0.2) { uiT = 0; ui(); }
    if (B.resultado && !finVisto) { if (!finEn) finEn = tReal + 1.8; if (tReal > finEn) mostrarFin(); }
  }
  dibujar(dt, alpha); ponerCamara(dt); pintarChapas();
  renderer.render(scene, camera);
  fpsA += dt; fpsN++; if (fpsA > 1) { window.__fps = fpsN / fpsA; document.getElementById('fps').textContent = Math.round(fpsN / fpsA) + ' fps'; fpsA = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__ta = { avanzar(s) { for (let k = 0; k < s / DT && !B.resultado; k++) { J.ia(B, YO, 0.8); J.paso(B); eventos(); } }, get B() { return B; }, get ejercito() { return ejercito; }, comprar, alMuro, empezar, tocarEsc, cam, prepararNivel, get fase() { return fase; } };
