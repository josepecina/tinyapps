// TinyArmy v3 · ves al rival y su plan → eliges y colocas tu ejército → en la batalla, un toque = ese escuadrón carga.
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { mergeGeometries } from './lib/utils/BufferGeometryUtils.js';
import { crearBatalla, paso, lanzar, lanzarTodos, contar, estrellas, altura, DT, TROPAS, BARRAS, NIVELES, COLS, FILAS, casillaX, casillaZ,
  SOLDADO, ARQUERO, CABALLO, ESCUDO, YO, RIVAL } from './batalla.js';

const Q = new URLSearchParams(location.search);
let maxNivel = 1; try { maxNivel = +localStorage.getItem('ta3_nivel') || 1; } catch (e) {}
let NIVEL = Math.min(NIVELES.length, Math.max(1, +(Q.get('nivel') || maxNivel)));
const AZUL = new THREE.Color('#5B9BF2'), ROJO = new THREE.Color('#F06A5C');
const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let ultVib = 0; const tic = (ms = 6) => { const n = performance.now(); if (n - ultVib > 60) { ultVib = n; vibrar(ms); } };

// ------------------------------------------------------------------ escena
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('captura') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#BFE6FA'); scene.fog = new THREE.Fog('#BFE6FA', 90, 220);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 500);
scene.add(new THREE.HemisphereLight('#D8EEFF', '#8CC46A', 1.55));
const sol = new THREE.DirectionalLight('#FFE7C2', 2.3); sol.position.set(-40, 70, 25); sol.castShadow = true;
Object.assign(sol.shadow.camera, { left: -80, right: 80, top: 100, bottom: -100, near: 10, far: 220 }); sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0008; scene.add(sol);
function matAC() { const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTeam;')
    .replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace('vColor.xyz *= instanceColor.xyz;', 'vColor.xyz = mix(vColor.xyz, instanceColor.xyz, aTeam);')); }; return m; }
const MAT = matAC();
function colorDeBlender(g) { if (g.getAttribute('color_1')) { g.setAttribute('color', g.getAttribute('color_1')); g.deleteAttribute('color_1'); } return g; }
function prepGeo(g) { g = colorDeBlender(g.clone()); const c = g.getAttribute('color'), n = g.getAttribute('position').count, team = new Float32Array(n);
  for (let i = 0; i < n; i++) if (c.getX(i) > 0.9 && c.getY(i) < 0.1 && c.getZ(i) > 0.9) { team[i] = 1; c.setXYZ(i, 1, 1, 1); }
  g.setAttribute('aTeam', new THREE.BufferAttribute(team, 1)); return g; }
const loader = new GLTFLoader(); const cargar = (u) => new Promise((ok, ko) => loader.load(u, ok, undefined, ko));
const glbs = await Promise.all(['soldado', 'arquero', 'caballeria', 'escudero', 'campo'].map((n) => cargar('modelos/' + n + '.glb')));
const glbC = glbs[4];
glbC.scene.traverse((m) => { if (m.isMesh) { colorDeBlender(m.geometry); m.material = new THREE.MeshLambertMaterial({ vertexColors: true }); m.receiveShadow = true; m.castShadow = m.name === 'deco'; } });
scene.add(glbC.scene); const suelo = glbC.scene.getObjectByName('suelo');

const PREF = ['soldier_', 'archer_', 'cavalry_', 'shield_'], PARTES = ['core', 'hat', 'leg', 'armR', 'armL'], MAXU = 400;
const PATAS = [2, 2, 4, 2];
const tipos = glbs.slice(0, 4).map((glb, t) => { const p = {};
  for (const k of PARTES) { const node = glb.scene.getObjectByName(PREF[t] + k), cap = k === 'leg' ? MAXU * PATAS[t] : MAXU;
    const im = new THREE.InstancedMesh(prepGeo(node.geometry), MAT, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    im.frustumCulled = false; im.count = 0; scene.add(im); p[k] = { im, piv: node.position.clone() }; }
  const hat = new THREE.InstancedMesh(p.hat.im.geometry, MAT, 120); hat.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(360), 3); hat.frustumCulled = false; hat.count = 0; scene.add(hat); p.volando = hat;
  return p; });
const piv = tipos.map((p) => Object.fromEntries(PARTES.map((k) => [k, new THREE.Matrix4().makeTranslation(p[k].piv.x, p[k].piv.y, p[k].piv.z)])));
const OFF = (x, z) => new THREE.Matrix4().makeTranslation(x, 0, z);
const patas = [[OFF(-0.085, 0), OFF(0.085, 0)], [OFF(-0.085, 0), OFF(0.085, 0)], [OFF(-0.15, 0.3), OFF(0.15, 0.3), OFF(-0.15, -0.3), OFF(0.15, -0.3)], [OFF(-0.085, 0), OFF(0.085, 0)]];
const sombraIM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.36, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2E4A1E', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAXU);
sombraIM.frustumCulled = false; scene.add(sombraIM);
const aroIM = new THREE.InstancedMesh(new THREE.RingGeometry(0.38, 0.52, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), MAXU);
aroIM.frustumCulled = false; aroIM.count = 0; scene.add(aroIM);
// casillas de colocación (tus 15)
const casIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 15);
casIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(45), 3); casIM.frustumCulled = false; scene.add(casIM);
function geoFlecha() { const parts = [[new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4).rotateX(Math.PI / 2), '#C8965A'], [new THREE.ConeGeometry(0.05, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.47), '#EEF3F7'],
  [new THREE.BoxGeometry(0.12, 0.012, 0.16).translate(0, 0, -0.33), '#FAEED6'], [new THREE.BoxGeometry(0.012, 0.12, 0.16).translate(0, 0, -0.33), '#FAEED6']]
  .map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; });
  return mergeGeometries(parts); }
const flechaIM = new THREE.InstancedMesh(geoFlecha(), new THREE.MeshLambertMaterial({ vertexColors: true }), 900); flechaIM.frustumCulled = false; flechaIM.count = 0; scene.add(flechaIM);
const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 2500);
confIM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(7500), 3); confIM.frustumCulled = false; confIM.count = 0; scene.add(confIM);
function geoEstrella() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.07 : 0.17, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); }
const estIM = new THREE.InstancedMesh(geoEstrella(), new THREE.MeshBasicMaterial({ color: '#FFD94A', side: THREE.DoubleSide }), 500); estIM.frustumCulled = false; estIM.count = 0; scene.add(estIM);
const polvoIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.25, 6, 4), new THREE.MeshLambertMaterial({ color: '#E8D2A6', transparent: true, opacity: 0.8 }), 300); polvoIM.frustumCulled = false; polvoIM.count = 0; scene.add(polvoIM);

// ------------------------------------------------------------------ estado
let fase = 'preparar', NV, mios = [], B = null, tReal = 0, acc = 0, finEn = 0, finVisto = false, conf = [], est = [], polvo = [], volando = [[], [], [], []], clavadas = [], muestra = null;
const guardadas = {};
function coste(lista) { return lista.reduce((a, e) => a + TROPAS[e.tipo].coste, 0); }
function prepararNivel(n) {
  NIVEL = n; NV = NIVELES[n - 1]; fase = 'preparar';
  mios = (guardadas[n] || []).map((e) => ({ ...e }));
  B = crearBatalla(NV, mios); finVisto = false; finEn = 0; clavadas = [];
  document.getElementById('fin').classList.remove('ver');
  encuadre(); ui(); ayuda(NV.pista);
  renderer.shadowMap.needsUpdate = true;
}
function rehacerMuestra() { B = crearBatalla(NV, mios); }   // en preparación se ve tu ejército colocado
function anadir(tipo) {
  if (!NV.tropas.includes(tipo)) return;
  if (coste(mios) + TROPAS[tipo].coste > NV.monedas) { const m = document.getElementById('monedas'); m.classList.remove('temblor'); void m.offsetWidth; m.classList.add('temblor'); vibrar([10, 40, 10]); aviso('No te quedan monedas', 'peligro', 1200); return; }
  const pref = { [ESCUDO]: [2, 1, 3, 0, 4, 7, 6, 8], [SOLDADO]: [1, 3, 2, 0, 4, 6, 8, 7, 5, 9], [CABALLO]: [5, 9, 6, 8, 0, 4, 7], [ARQUERO]: [12, 11, 13, 10, 14, 7, 6, 8] }[tipo];
  const ocup = new Set(mios.map((e) => e.f * COLS + e.c));
  let i = pref.find((x) => !ocup.has(x)); if (i === undefined) for (let k = 0; k < 15; k++) if (!ocup.has(k)) { i = k; break; }
  if (i === undefined) { aviso('No caben más escuadrones', 'peligro'); return; }
  mios.push({ tipo, c: i % COLS, f: Math.floor(i / COLS) }); vibrar(12); rehacerMuestra(); ui();
  if (mios.length === 1 && NIVEL === 1) ayuda('Arrastra un escuadrón para moverlo. Tócalo para quitarlo.');
}
function empezar() {
  if (!mios.length) { aviso('Elige al menos un escuadrón', 'peligro'); return; }
  guardadas[NIVEL] = mios.map((e) => ({ ...e }));
  B = crearBatalla(NV, mios); fase = 'batalla'; acc = 0; finVisto = false; finEn = 0;
  vibrar([20, 40, 30]); aviso('¡A la batalla!', '', 1300);
  ayuda('Toca un escuadrón tuyo (o su carta) para que cargue. Elige bien el momento.');
  ui();
}

// ------------------------------------------------------------------ cámara y toques
const cam = { tx: 0, tz: 0, dist: 40, min: 12, max: 90 };
function encuadre() { const asp = innerWidth / innerHeight, vf = THREE.MathUtils.degToRad(camera.fov);
  const ancho = 24, alto = 38; cam.tx = 0; cam.tz = 1.5;
  cam.dist = Math.max(ancho / 2 / (Math.tan(vf / 2) * asp), alto / (0.62 * 2 * Math.tan(vf / 2)) * 0.85, 20); cam.max = cam.dist * 1.7;
  camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.13, innerWidth, innerHeight); }
function ponerCamara() { const polar = THREE.MathUtils.degToRad(44), ty = altura(cam.tx, cam.tz);
  camera.position.set(cam.tx, ty + Math.cos(polar) * cam.dist, cam.tz + Math.sin(polar) * cam.dist); camera.lookAt(cam.tx, ty, cam.tz); }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (NV) encuadre(); }
addEventListener('resize', resize);
const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
function sueloEn(cx, cy) { v2.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera); const h = ray.intersectObject(suelo, false)[0]; return h ? h.point : null; }
function casillaEn(p) { if (!p || p.z < 2.5 || p.z > 15.5) return null; const c = Math.round(p.x / 4.2 + 2), f = Math.round((p.z - 5) / 4); if (c < 0 || c >= COLS || f < 0 || f >= FILAS) return null; return { c, f }; }
const punteros = new Map(); let gesto = null;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
  if (punteros.size === 2) { const [a, b] = [...punteros.values()]; gesto = { pinza: true, d0: Math.hypot(a.x - b.x, a.y - b.y), dist0: cam.dist }; return; }
  const p = sueloEn(e.clientX, e.clientY), cs = casillaEn(p);
  const arr = fase === 'preparar' && cs ? mios.find((m) => m.c === cs.c && m.f === cs.f) : null;
  gesto = { x0: e.clientX, y0: e.clientY, tx0: cam.tx, tz0: cam.tz, movido: false, arr }; });
canvas.addEventListener('pointermove', (e) => { const p = punteros.get(e.pointerId); if (!p || !gesto) return; p.x = e.clientX; p.y = e.clientY;
  if (gesto.pinza && punteros.size >= 2) { const [a, b] = [...punteros.values()]; cam.dist = THREE.MathUtils.clamp(gesto.dist0 * gesto.d0 / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cam.min, cam.max); return; }
  if (Math.hypot(p.x - gesto.x0, p.y - gesto.y0) > 9) gesto.movido = true;
  if (!gesto.movido) return;
  if (gesto.arr) { const cs = casillaEn(sueloEn(p.x, p.y)); if (cs && (cs.c !== gesto.arr.c || cs.f !== gesto.arr.f)) { const otro = mios.find((m) => m.c === cs.c && m.f === cs.f); if (otro) { otro.c = gesto.arr.c; otro.f = gesto.arr.f; } gesto.arr.c = cs.c; gesto.arr.f = cs.f; tic(8); rehacerMuestra(); } return; }
  const k = cam.dist * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / innerHeight;
  cam.tx = THREE.MathUtils.clamp(gesto.tx0 - (p.x - gesto.x0) * k, -20, 20); cam.tz = THREE.MathUtils.clamp(gesto.tz0 - (p.y - gesto.y0) * k * 1.3, -25, 25); });
const soltar = (e) => { const p = punteros.get(e.pointerId); punteros.delete(e.pointerId); if (!p || !gesto) { gesto = null; return; }
  if (!gesto.pinza && !gesto.movido && performance.now() - p.t0 < 450) toque(p.x, p.y, gesto.arr);
  if (!punteros.size) { gesto = null; ui(); } };
canvas.addEventListener('pointerup', soltar); canvas.addEventListener('pointercancel', soltar);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), cam.min, cam.max); }, { passive: false });
function toque(x, y, arr) {
  if (fase === 'preparar') { if (arr) { mios.splice(mios.indexOf(arr), 1); vibrar(10); aviso('Quitado (te devuelvo las monedas)', '', 1000); rehacerMuestra(); ui(); } return; }
  if (fase !== 'batalla' || B.resultado) return;
  const p = sueloEn(x, y); if (!p) return;
  let best = null, bd = 3 * 3;
  for (const u of B.u) if (u.vivo && u.team === YO) { const d = (u.x - p.x) ** 2 + (u.z - p.z) ** 2; if (d < bd) { bd = d; best = u; } }
  if (best) señal(best.esc.id);
}
function señal(id) { if (lanzar(B, id)) { vibrar([16, 30, 22]); const t = B.esc[id].tipo; aviso(['¡A por ellos!', '¡Fuego!', '¡A la carga!', '¡Escudos al frente!'][t], 'bien', 900); ui(); } }

// ------------------------------------------------------------------ interfaz
const ICO = {
  [SOLDADO]: '<svg viewBox="0 0 40 40"><circle cx="15" cy="23" r="11" fill="#5B9BF2" stroke="#9A6B48" stroke-width="2.5"/><circle cx="15" cy="23" r="3.2" fill="#F0C75E"/><path d="M33 4 L36 7 L22 21 L19 18 Z" fill="#EEF3F7" stroke="#8a9aa8" stroke-width="1.2"/><path d="M17 17 L23 23" stroke="#F0C75E" stroke-width="3.5" stroke-linecap="round"/><path d="M18.5 22 L15 25.5" stroke="#9A6B48" stroke-width="3.5" stroke-linecap="round"/></svg>',
  [ARQUERO]: '<svg viewBox="0 0 40 40"><path d="M12 3 Q36 20 12 37" fill="none" stroke="#B0845A" stroke-width="4" stroke-linecap="round"/><path d="M12 3 L12 37" stroke="#FAEED6" stroke-width="1.6"/><path d="M5 20 L34 20" stroke="#C8965A" stroke-width="2.4"/><path d="M34 20 L27 15.5 L27 24.5 Z" fill="#EEF3F7"/></svg>',
  [CABALLO]: '<svg viewBox="0 0 40 40"><path d="M10 34 L12 22 Q12 12 20 9 L24 4 L26 9 Q33 12 33 19 L29 21 L25 17 L22 22 L24 34 Z" fill="#C8865A" stroke="#7A5A44" stroke-width="2" stroke-linejoin="round"/><path d="M20 9 Q15 14 14 22" stroke="#7A5A44" stroke-width="3" fill="none"/><circle cx="27" cy="13" r="1.6" fill="#4A3328"/><path d="M6 18 L18 26" stroke="#5B9BF2" stroke-width="3" stroke-linecap="round"/></svg>',
  [ESCUDO]: '<svg viewBox="0 0 40 40"><rect x="9" y="4" width="22" height="32" rx="5" fill="#5B9BF2" stroke="#9A6B48" stroke-width="3"/><path d="M20 8 L20 32 M12 17 L28 17" stroke="#FAEED6" stroke-width="3"/><circle cx="20" cy="17" r="3" fill="#F0C75E"/></svg>',
};
const icoBlanco = (t) => ICO[t].replace(/#5B9BF2/g, '#fff');
function ui() {
  document.getElementById('nivel').innerHTML = `Nivel ${NIVEL}<span id="titulo">${NV.titulo}</span>`;
  const prep = fase === 'preparar';
  document.body.classList.toggle('prep', prep);
  const gastado = coste(mios);
  document.getElementById('monedas').innerHTML = prep ? `🪙 <b>${NV.monedas - gastado}</b>` : `Rival <b>${B.u.filter((u) => u.team === RIVAL && u.vivo).length}</b>`;
  const t = document.getElementById('tray');
  if (prep) {
    t.dataset.modo = 'prep';
    t.innerHTML = [SOLDADO, ARQUERO, CABALLO, ESCUDO].map((ti) => {
      const T = TROPAS[ti], abierta = NV.tropas.includes(ti), cab = gastado + T.coste <= NV.monedas;
      const n = mios.filter((m) => m.tipo === ti).length;
      if (!abierta) return `<div class="tropa cerrada"><div class="ico">${ICO[ti]}</div><b>${T.nombre}</b><span class="cand">🔒 nivel ${NIVELES.find((x) => x.tropas.includes(ti)).id}</span></div>`;
      return `<div class="tropa ${cab ? '' : 'cara'}" data-t="${ti}">${n ? `<span class="cuenta">×${n}</span>` : ''}<div class="ico">${ICO[ti]}</div><b>${T.nombre}</b>
        <div class="stats">${Object.entries(BARRAS[ti]).map(([k, v]) => `<div class="st"><span>${k}</span><i>${'<em></em>'.repeat(v)}${'<s></s>'.repeat(5 - v)}</i></div>`).join('')}</div>
        <div class="pie"><span class="coste">🪙${T.coste}</span>${T.prefiere ? `<span class="pref">va a por ${T.prefiere.map((p) => `<span class="mini">${icoBlanco(p).replace('<svg', '<svg class="m"')}</span>`).join('')}</span>` : '<span class="pref">al más cercano</span>'}</div></div>`;
    }).join('') + `<button id="ya" ${mios.length ? '' : 'disabled'}>¡A la batalla!</button>`;
    t.querySelectorAll('.tropa[data-t]').forEach((el) => el.addEventListener('pointerup', (e) => { e.stopPropagation(); anadir(+el.dataset.t); }));
    document.getElementById('ya').addEventListener('pointerup', (e) => { e.stopPropagation(); empezar(); });
  } else {
    const mis = B.esc.filter((s) => s.team === YO);
    if (t.dataset.modo !== 'batalla') {
      t.dataset.modo = 'batalla';
      t.innerHTML = '<div class="cartas">' + mis.map((s) => `<div class="carta" data-s="${s.id}"><div class="ico">${ICO[s.tipo]}</div><b class="n"></b><span class="barra"><i></i></span><span class="est"></span></div>`).join('') + '</div><button id="todos">¡Todos!</button>';
      t.querySelectorAll('.carta[data-s]').forEach((el) => el.addEventListener('pointerdown', (e) => { e.stopPropagation(); señal(+el.dataset.s); }));
      document.getElementById('todos').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (lanzarTodos(B)) { vibrar([20, 30, 20, 30, 30]); aviso('¡Todos a la carga!', 'bien', 1000); ui(); } });
    }
    for (const s of mis) { const el = t.querySelector(`.carta[data-s="${s.id}"]`); if (!el) continue;
      el.classList.toggle('espera', s.estado === 'espera' && s.vivos > 0); el.classList.toggle('muerta', !s.vivos);
      el.querySelector('.n').textContent = s.vivos; el.querySelector('.barra i').style.width = (s.vivos / s.total * 100) + '%';
      el.querySelector('.est').textContent = !s.vivos ? 'Caídos' : s.estado === 'espera' ? 'Tócame' : '¡Al ataque!'; }
    document.getElementById('todos').disabled = !mis.some((s) => s.estado === 'espera' && s.vivos);
  }
}
let chapas = [];
const vp = new THREE.Vector3();
function pintarChapas() {
  const cont = document.getElementById('chapas');
  const rivales = B.esc.filter((s) => s.team === RIVAL);
  while (chapas.length < rivales.length) { const d = document.createElement('div'); d.className = 'chapa'; cont.appendChild(d); chapas.push({ d, html: '' }); }
  const ml = document.getElementById('marco').getBoundingClientRect().left;
  chapas.forEach((c, i) => {
    const s = rivales[i];
    if (!s || !s.vivos || s.estado === 'ataque') { c.d.style.display = 'none'; return; }
    let sx = 0, sz = 0, n = 0; for (const u of s.u) if (u.vivo) { sx += u.x; sz += u.z; n++; }
    vp.set(sx / n, altura(sx / n, sz / n) + 2.4, sz / n).project(camera);
    c.d.style.display = 'flex'; c.d.style.left = ((vp.x + 1) / 2 * innerWidth - ml) + 'px'; c.d.style.top = ((1 - vp.y) / 2 * innerHeight) + 'px';
    const queda = s.carga === null ? null : Math.max(0, Math.ceil(s.carga - (fase === 'batalla' ? B.t : 0)));
    const h = `${icoBlanco(s.tipo)}${queda === null ? '<span>defiende</span>' : `<span>carga en ${queda} s</span>`}`;
    if (h !== c.html) { c.d.innerHTML = h; c.html = h; }
    c.d.classList.toggle('pronto', queda !== null && queda <= 3 && fase === 'batalla');
  });
}
let avisoT = 0;
function aviso(txt, cls = '', ms = 1500) { const a = document.getElementById('aviso'); a.textContent = txt; a.className = 'pill ver ' + cls; clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('ver'), ms); }
function ayuda(t) { const a = document.getElementById('ayuda'); a.textContent = t || ''; a.style.opacity = t ? 1 : 0; }
document.getElementById('otra').addEventListener('pointerup', () => { vibrar(10); prepararNivel(NIVEL); });
function mostrarFin() {
  finVisto = true; const v = B.resultado === 'victoria', st = estrellas(B);
  if (v) { maxNivel = Math.max(maxNivel, Math.min(NIVELES.length, NIVEL + 1)); try { localStorage.setItem('ta3_nivel', String(maxNivel)); } catch (e) {} }
  const yo = contar(B, YO), quedan = yo.reduce((a, b) => a + b, 0), tot = B.u.filter((u) => u.team === YO).length;
  document.querySelector('#fin .caja').innerHTML = `<h1 class="${v ? 'v' : 'd'}">${v ? '¡Victoria!' : 'Derrota'}</h1>
    ${v ? `<div class="estrellas">${[1, 2, 3].map((k) => `<span class="${k <= st ? 'on' : ''}" style="animation-delay:${k * 0.18}s">★</span>`).join('')}</div>` : ''}
    <div class="linea">Sobreviven <b>${quedan}</b> de tus ${tot} muñecos</div>
    ${v ? (st < 3 ? '<div class="linea suave">3 estrellas = que sobreviva más de la mitad. ¡Prueba otro ejército u otro momento!</div>' : '') : '<div class="linea suave">Mira su plan: ¿qué tropa gana a la suya? ¿Cuándo hay que lanzarla?</div>'}
    <div class="botones">${v && NIVEL < NIVELES.length ? '<button id="sig">Siguiente nivel</button>' : ''}
    <button class="${v && NIVEL < NIVELES.length ? 'sec' : ''}" id="rep">Repetir con este ejército</button><button class="sec" id="camb">Cambiar el ejército</button></div>`;
  document.getElementById('fin').classList.add('ver'); vibrar(v ? [30, 60, 30, 60, 80] : [80, 80, 40]);
  const sig = document.getElementById('sig'); if (sig) sig.onclick = () => prepararNivel(NIVEL + 1);
  document.getElementById('rep').onclick = () => { prepararNivel(NIVEL); empezar(); };
  document.getElementById('camb').onclick = () => prepararNivel(NIVEL);
}

// ------------------------------------------------------------------ efectos de la simulación
function eventos() {
  for (const e of B.ev) {
    if (e.k === 'muere') { const u = B.u[e.u], y = altura(u.x, u.z); tic(5);
      for (let k = 0; k < 10; k++) conf.push({ x: u.x, y: y + 0.7, z: u.z, vx: (Math.random() - 0.5) * 3, vy: 2.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 3, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 1.4, c: k < 3 ? (u.team ? ROJO : AZUL) : new THREE.Color(['#FFFFFF', '#FFD45E', '#F08CB4', '#9FDCC4'][k % 4]) });
      volando[u.tipo].push({ x: u.x, y: y + 1, z: u.z, vx: (Math.random() - 0.5) * 2.5, vy: 4.5 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2.5, r: 0, vr: 8 + Math.random() * 6, life: 1.6, c: u.team ? ROJO : AZUL }); }
    else if (e.k === 'golpe') { if (Math.random() < 0.6) { const u = B.u[e.u]; est.push({ x: u.x, y: altura(u.x, u.z) + (u.tipo === CABALLO ? 1.8 : 1.3), z: u.z, vy: 1.3, life: 0.5, chico: e.escudo }); } }
    else if (e.k === 'carga_impacto' || e.k === 'paron') { const u = B.u[e.u]; vibrar(e.k === 'paron' ? [30, 20, 30] : 25);
      for (let k = 0; k < 8; k++) polvo.push({ x: u.x + (Math.random() - 0.5), y: altura(u.x, u.z) + 0.2, z: u.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 0.8 }); }
    else if (e.k === 'clavada') { const y = altura(e.x, e.z), dir = new THREE.Vector3(e.x - e.sx, -1.1, e.z - e.sz).normalize();
      if (clavadas.length > 300) clavadas.shift(); clavadas.push({ x: e.x - dir.x * 0.22, y: y + 0.05 - dir.y * 0.22, z: e.z - dir.z * 0.22, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir.negate(), UP)), life: 3 }); }
    else if (e.k === 'carga') { const s = B.esc[e.s]; aviso(['¡Sus soldados atacan!', '¡Sus arqueros disparan!', '¡Carga su caballería!', '¡Avanzan sus escuderos!'][s.tipo], 'peligro', 1300); vibrar(15); }
  }
  B.ev.length = 0;
}

// ------------------------------------------------------------------ dibujar
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), Lm = new THREE.Matrix4(), T2 = new THREE.Matrix4();
const pos = new THREE.Vector3(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3(), fwd = new THREE.Vector3();
const fasesU = new Map();
function dibujar(dt, alpha) {
  const cnt = [0, 0, 0, 0], lc = [0, 0, 0, 0]; let ns = 0, na = 0;
  const latido = 0.55 + 0.35 * Math.sin(tReal * 6);
  for (const u of B.u) {
    let k = 1; if (!u.vivo) { const d = B.t - u.muerto; if (d > 0.35) continue; k = 1 - d / 0.35; }
    const t = u.tipo, col = u.team ? ROJO : AZUL;
    const x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha, y = altura(x, z);
    const ph = (fasesU.get(u.id) || u.id) + dt * (t === CABALLO ? 13 : 10) * u.mov; fasesU.set(u.id, ph);
    const mv = u.mov, hit = u.golpe < 0.2 ? 1 - u.golpe / 0.2 : 0;
    eu.set(-0.3 * hit, u.a + (u.vivo ? 0 : (1 - k) * 6), 0, 'YXZ'); qu.setFromEuler(eu);
    const bote = t === CABALLO ? Math.abs(Math.sin(ph)) * 0.12 * mv : Math.abs(Math.sin(ph)) * 0.07 * mv;
    pos.set(x, y + bote + (u.vivo ? 0 : (1 - k) * 0.4), z); sc.setScalar(k); R.compose(pos, qu, sc);
    const i = cnt[t]++;
    for (let l = 0; l < PATAS[t]; l++) { const li = lc[t]++;
      const sw = t === CABALLO ? Math.sin(ph + (l < 2 ? 0 : Math.PI) + (l % 2) * 0.6) * 0.8 * mv : Math.sin(ph) * 0.7 * mv * (l ? -1 : 1);
      Lm.makeRotationX(sw); T2.multiplyMatrices(R, piv[t].leg).multiply(patas[t][l]).multiply(Lm); tipos[t].leg.im.setMatrixAt(li, T2); tipos[t].leg.im.setColorAt(li, col); }
    tipos[t].core.im.setMatrixAt(i, R); tipos[t].core.im.setColorAt(i, col);
    if (u.vivo) T2.multiplyMatrices(R, piv[t].hat); else T2.makeScale(0, 0, 0); tipos[t].hat.im.setMatrixAt(i, T2); tipos[t].hat.im.setColorAt(i, col);
    const at = u.atk; let rR = 0, rL = 0, zR = 0;
    if (t === SOLDADO) { if (at < 0.4) { const q = at / 0.4; rR = q < 0.35 ? -2.4 * (q / 0.35) : -2.4 + 3.1 * ((q - 0.35) / 0.65); } else rR = -0.25 + Math.sin(ph) * 0.4 * mv; rL = -0.15 - Math.sin(ph) * 0.25 * mv; }
    else if (t === ARQUERO) { if (at < 0.7) { rL = -1.4; rR = at < 0.08 ? -1.0 : -1.25 - Math.min(0.3, at); zR = 0.25; } else { rL = -0.25 - Math.sin(ph) * 0.3 * mv; rR = Math.sin(ph) * 0.4 * mv; } }
    else if (t === CABALLO) { rR = at < 0.3 ? -0.35 * Math.sin(at / 0.3 * Math.PI) : 0; rL = 0; }
    else { rR = at < 0.3 ? -0.6 * Math.sin(at / 0.3 * Math.PI) : -0.1; rL = hit * 0.15; }
    Lm.makeRotationFromEuler(eu.set(rR, 0, zR, 'XYZ')); T2.multiplyMatrices(R, piv[t].armR).multiply(Lm); tipos[t].armR.im.setMatrixAt(i, T2); tipos[t].armR.im.setColorAt(i, col);
    Lm.makeRotationFromEuler(eu.set(rL, 0, 0, 'XYZ')); T2.multiplyMatrices(R, piv[t].armL).multiply(Lm); tipos[t].armL.im.setMatrixAt(i, T2); tipos[t].armL.im.setColorAt(i, col);
    M.makeTranslation(x, y + 0.04, z); M.scale(sc.set(k * (t === CABALLO ? 1.4 : 1), k, k * (t === CABALLO ? 2 : 1))); sombraIM.setMatrixAt(ns++, M);
    if (fase === 'batalla' && u.vivo && u.team === YO && u.esc.estado === 'espera') { M.makeTranslation(x, y + 0.05, z); aroIM.setMatrixAt(na++, M); }
  }
  for (let t = 0; t < 4; t++) for (const k of PARTES) { const im = tipos[t][k].im; im.count = k === 'leg' ? lc[t] : cnt[t]; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  sombraIM.count = ns; sombraIM.instanceMatrix.needsUpdate = true; aroIM.count = na; aroIM.instanceMatrix.needsUpdate = true; aroIM.material.opacity = latido;
  // casillas (solo al preparar)
  if (fase === 'preparar') { let n = 0; const ocup = new Set(mios.map((e) => e.f * COLS + e.c));
    for (let f = 0; f < FILAS; f++) for (let c = 0; c < COLS; c++) { const x = casillaX(c), z = casillaZ(YO, f); M.makeTranslation(x, altura(x, z) + 0.06, z); casIM.setMatrixAt(n, M); casIM.setColorAt(n, new THREE.Color(ocup.has(f * COLS + c) ? '#9CC8FF' : '#FFFFFF')); n++; }
    casIM.count = n; casIM.instanceMatrix.needsUpdate = true; casIM.instanceColor.needsUpdate = true; } else casIM.count = 0;
  // flechas
  let n = 0;
  for (const f of B.flechas) { const p = (w) => [f.sx + (f.tx - f.sx) * w, f.sy + (f.ty - f.sy) * w + Math.sin(w * Math.PI) * (1 + f.T * 3), f.sz + (f.tz - f.sz) * w];
    const u1 = Math.min(1, (f.t + DT * alpha) / f.T), a = p(u1), b = p(Math.min(1, u1 + 0.03)); fwd.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); M.lookAt(ZERO, fwd.negate(), UP); qu.setFromRotationMatrix(M);
    M.compose(pos.set(a[0], a[1], a[2]), qu, sc.setScalar(1)); flechaIM.setMatrixAt(n++, M); }
  for (let k = clavadas.length - 1; k >= 0; k--) { const c = clavadas[k]; c.life -= dt; if (c.life <= 0) { clavadas.splice(k, 1); continue; } if (n < 900) { M.compose(pos.set(c.x, c.y, c.z), c.q, sc.setScalar(Math.min(1, c.life * 2))); flechaIM.setMatrixAt(n++, M); } }
  flechaIM.count = n; flechaIM.instanceMatrix.needsUpdate = true;
  n = 0;
  for (let k = conf.length - 1; k >= 0; k--) { const c = conf[k]; c.life -= dt; if (c.life <= 0) { conf.splice(k, 1); continue; } c.vy -= 5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.vr * dt; const fl = altura(c.x, c.z) + 0.03; if (c.y < fl) { c.y = fl; c.vx *= 0.6; c.vz *= 0.6; c.vy = 0; }
    qu.setFromEuler(eu.set(c.r, c.r * 0.7, 0, 'XYZ')); M.compose(pos.set(c.x, c.y, c.z), qu, sc.setScalar(Math.min(1, c.life * 2))); confIM.setMatrixAt(n, M); confIM.setColorAt(n, c.c); n++; }
  confIM.count = n; confIM.instanceMatrix.needsUpdate = true; confIM.instanceColor.needsUpdate = true;
  n = 0; for (let k = est.length - 1; k >= 0; k--) { const s = est[k]; s.life -= dt; if (s.life <= 0) { est.splice(k, 1); continue; } s.y += s.vy * dt; M.compose(pos.set(s.x, s.y, s.z), camera.quaternion, sc.setScalar((s.chico ? 0.6 : 1) * Math.min(1, s.life * 4))); estIM.setMatrixAt(n++, M); }
  estIM.count = n; estIM.instanceMatrix.needsUpdate = true;
  n = 0; for (let k = polvo.length - 1; k >= 0; k--) { const s = polvo[k]; s.life -= dt; if (s.life <= 0) { polvo.splice(k, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; M.compose(pos.set(s.x, s.y, s.z), qu.identity(), sc.setScalar(0.6 + (0.8 - s.life) * 1.5)); polvoIM.setMatrixAt(n++, M); }
  polvoIM.count = n; polvoIM.instanceMatrix.needsUpdate = true;
  for (let t = 0; t < 4; t++) { const im = tipos[t].volando; n = 0;
    for (let k = volando[t].length - 1; k >= 0; k--) { const h = volando[t][k]; h.life -= dt; if (h.life <= 0) { volando[t].splice(k, 1); continue; } h.vy -= 9 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.r += h.vr * dt; const fl = altura(h.x, h.z) + 0.1; if (h.y < fl) { h.y = fl; h.vy *= -0.35; h.vx *= 0.5; h.vz *= 0.5; h.vr *= 0.5; }
      qu.setFromEuler(eu.set(h.r, h.r * 0.5, h.r * 0.3, 'XYZ')); M.compose(pos.set(h.x, h.y, h.z), qu, sc.setScalar(Math.min(1, h.life * 2.5))); im.setMatrixAt(n, M); im.setColorAt(n, h.c); n++; }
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
    acc += dt * (B.resultado ? 0.35 : 1);
    let n = 0; while (acc >= DT && n < 6) { paso(B); acc -= DT; n++; eventos(); }
    alpha = acc / DT;
    uiT += dt; if (uiT > 0.25) { uiT = 0; ui(); }
    if (B.resultado && !finVisto) { if (!finEn) finEn = tReal + 1.6; if (tReal > finEn) mostrarFin(); }
  }
  dibujar(dt, alpha); ponerCamara(); pintarChapas();
  renderer.render(scene, camera);
  fpsA += dt; fpsN++; if (fpsA > 1) { window.__fps = fpsN / fpsA; document.getElementById('fps').textContent = Math.round(fpsN / fpsA) + ' fps'; fpsA = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__ta = { get B() { return B; }, get mios() { return mios; }, anadir, empezar, señal, cam, get fase() { return fase; } };
