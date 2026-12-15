// TinyArmy v4 · «Asedio de bolsillo». Lógica determinista (sin three.js): sirve en el navegador y en node (bots de prueba).
// Mapa: arriba la base rival (muralla + torres + tienda con bandera), en medio el campo, abajo la tuya.
// Tus escuadrones esperan en el cuartel, detrás de tu muralla. Un toque = salen por la puerta fila a fila y pelean solos.
// Otro toque = los que quedan vuelven a casa y se curan. Si el campo se queda sin defensores, atacan tu muralla;
// si cae, van a por tu bandera. Lo mismo al revés. El rival NO avisa: decide solo y se adapta a lo que sacas.
export const DT = 1 / 30;
export const SOLDADO = 0, ARQUERO = 1, CABALLO = 2, ESCUDO = 3, ANTORCHA = 4;
export const YO = 0, RIVAL = 1;
export const NOMBRES = ['Soldados', 'Arqueros', 'Caballería', 'Escuderos', 'Antorcheros'];

// Stats por muñeco (equilibrados: cada tropa vale lo que cuesta; nadie a tope en todo).
// defensa = lo que para (0–1). vsMuro = multiplicador contra murallas y paja.
export const TROPAS = [
  { vida: 100, ataque: 16, defensa: 0.30, alcance: 1.1, vel: 2.6, cad: 1.0, vsMuro: 1.0, coste: 2, n: 5, prefiere: [ANTORCHA, ARQUERO] },
  { vida: 60,  ataque: 13, defensa: 0.15, alcance: 13,  vel: 2.5, cad: 1.6, vsMuro: 0.3, coste: 2, n: 5, prefiere: [SOLDADO, ANTORCHA] },
  { vida: 150, ataque: 20, defensa: 0.25, alcance: 1.5, vel: 5.5, cad: 1.2, vsMuro: 0.7, coste: 3, n: 3, prefiere: [ARQUERO, ANTORCHA] },
  { vida: 140, ataque: 9,  defensa: 0.50, alcance: 1.1, vel: 1.9, cad: 1.2, vsMuro: 0.8, coste: 3, n: 4, prefiere: [CABALLO] },
  { vida: 70,  ataque: 9,  defensa: 0.15, alcance: 1.1, vel: 2.8, cad: 1.0, vsMuro: 6.0, coste: 2, n: 3, prefiere: [] },
];
// barras 1–5 sacadas de los números (para la interfaz)
export function barras(t) {
  const T = TROPAS[t];
  const b = (v, lo, hi) => Math.max(1, Math.min(5, Math.round(1 + 4 * (v - lo) / (hi - lo))));
  return { Vida: b(T.vida, 60, 150), Ataque: b(T.ataque / T.cad, 6, 17), Defensa: b(T.defensa, 0.15, 0.5), Alcance: T.alcance > 5 ? 5 : 1, Velocidad: b(T.vel, 1.9, 5.5), Muralla: b(T.vsMuro, 0.3, 6) };
}
export const QUE_HACE = [
  'Equilibrados. Pelean cuerpo a cuerpo y aguantan.',
  'Disparan desde lejos (más aún desde la muralla). Frágiles de cerca.',
  'Rapidísimos. La primera carga arrolla. Van a por los arqueros.',
  'Escudo enorme: paran la carga de los caballos y las flechas.',
  'Queman murallas y paja. En una pelea, poca cosa.',
];

// ------------------------------------------------------------------ mapa
export const Z_MURO = 17, Z_CUARTEL = 21.5, Z_BANDERA = 25, ANCHO = 13, PUERTA = 1.8;
export const zMuro = (team) => (team === YO ? 1 : -1) * Z_MURO;
export const zBandera = (team) => (team === YO ? 1 : -1) * Z_BANDERA;
export const zCuartel = (team) => (team === YO ? 1 : -1) * Z_CUARTEL;
export const TORRES_X = [-14.5, 14.5];
export function altura(x, z) {
  let h = 2.6 * Math.exp(-((x - 15) ** 2 + (z + 31) ** 2) / 230);
  h += 1.6 * Math.exp(-((x + 27) ** 2 + (z - 36) ** 2) / 170);
  h += 0.12 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
  const rx = -36 + 4 * Math.sin(z * 0.07), d = Math.abs(x - rx);
  if (d < 6) h -= 1.1 * (1 - (d / 6) ** 2);
  return h * 0.35;   // el campo de batalla, casi llano
}
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ niveles (1000, generados; los primeros, a mano)
export const MODOS = {
  batalla: { nombre: 'Batalla', texto: 'Las dos murallas. Rompe la suya y toma su bandera.' },
  asalto:  { nombre: 'Asalto', texto: 'Ellos se esconden tras una muralla fuerte con torres. Tú atacas.' },
  defensa: { nombre: 'Defensa', texto: 'Vienen por oleadas a por tu muralla. Aguanta hasta la última.' },
  campo:   { nombre: 'Campo abierto', texto: 'Sin murallas. Gana el que mejor maneje sus tropas.' },
  bandera: { nombre: 'Bandera', texto: 'Hay una bandera en el centro: quédate solo a su lado hasta llenar la barra.' },
  arqueros:{ nombre: 'Solo arqueros', texto: 'Todo arqueros. Gana quien sepa cuándo sacarlos y cuándo guardarlos.' },
};
const ABRE = [[SOLDADO, 1], [ARQUERO, 1], [CABALLO, 4], [ESCUDO, 7], [ANTORCHA, 10]];
export const desbloqueadas = (n) => ABRE.filter(([, k]) => n >= k).map(([t]) => t);
export function tamEscuadron(t, n) { return Math.round(TROPAS[t].n * Math.min(2.6, 1 + (n - 1) / 40)); }

// Niveles de prueba hechos a mano (lo que hay que aprender en cada uno); del 13 en adelante, generados.
const A_MANO = {
  1: { modo: 'batalla', habil: 0.05, dados: [SOLDADO, SOLDADO, ARQUERO], monedas: 2, rival: [SOLDADO, SOLDADO, ARQUERO], muro: 1.0, titulo: 'Tu primera muralla' },
  2: { modo: 'batalla', habil: 0.1, dados: [SOLDADO, ARQUERO, ARQUERO], monedas: 4, rival: [SOLDADO, SOLDADO, SOLDADO, ARQUERO], muro: 1.0, titulo: 'Arqueros en la muralla' },
  3: { modo: 'campo', habil: 0.12, dados: [SOLDADO, SOLDADO, ARQUERO, ARQUERO], monedas: 4, rival: [SOLDADO, ARQUERO, SOLDADO, ARQUERO], titulo: 'Campo abierto' },
  4: { modo: 'batalla', habil: 0.15, dados: [SOLDADO, ARQUERO, CABALLO], monedas: 3, rival: [ARQUERO, ARQUERO, ARQUERO, SOLDADO], muro: 1.1, titulo: '¡Caballería!' },
  5: { modo: 'defensa', habil: 0.18, dados: [SOLDADO, ARQUERO, ARQUERO, CABALLO], monedas: 4, rival: [SOLDADO, SOLDADO, CABALLO, SOLDADO, ARQUERO], muro: 1.3, titulo: 'Que no pasen' },
  6: { modo: 'bandera', habil: 0.2, dados: [SOLDADO, SOLDADO, ARQUERO, CABALLO], monedas: 3, rival: [SOLDADO, SOLDADO, ARQUERO, CABALLO, SOLDADO], titulo: 'La bandera del centro' },
  7: { modo: 'batalla', habil: 0.22, dados: [SOLDADO, ARQUERO, ESCUDO], monedas: 4, rival: [CABALLO, CABALLO, SOLDADO, ARQUERO], muro: 1.2, titulo: 'Muro de escudos' },
  8: { modo: 'arqueros', habil: 0.25, dados: [ARQUERO, ARQUERO, ARQUERO, ARQUERO], monedas: 0, rival: [ARQUERO, ARQUERO, ARQUERO, ARQUERO, ARQUERO], muro: 1.0, titulo: 'Lluvia de flechas' },
  9: { modo: 'asalto', habil: 0.28, dados: [SOLDADO, SOLDADO, CABALLO, ARQUERO], monedas: 4, rival: [SOLDADO, ARQUERO, ARQUERO, ESCUDO], muro: 1.4, titulo: 'Al asalto' },
  10: { modo: 'asalto', habil: 0.3, dados: [SOLDADO, ANTORCHA, ARQUERO, ESCUDO], monedas: 4, rival: [SOLDADO, ARQUERO, ARQUERO, SOLDADO], muro: 1.8, paja: 3, titulo: '¡Fuego!' },
  11: { modo: 'batalla', habil: 0.34, dados: [SOLDADO, ARQUERO, CABALLO, ANTORCHA], monedas: 5, rival: [SOLDADO, ESCUDO, ARQUERO, CABALLO, SOLDADO, ARQUERO], muro: 1.4, paja: 4, titulo: 'Pasillos de paja' },
  12: { modo: 'defensa', habil: 0.38, dados: [ESCUDO, ARQUERO, ARQUERO, SOLDADO, CABALLO], monedas: 5, rival: [CABALLO, CABALLO, SOLDADO, ANTORCHA, ANTORCHA, SOLDADO, ARQUERO, CABALLO], muro: 1.5, titulo: 'La gran oleada' },
};
const CICLO = ['batalla', 'batalla', 'asalto', 'batalla', 'defensa', 'batalla', 'campo', 'batalla', 'bandera', 'batalla', 'arqueros', 'asalto'];
export function nivel(n) {
  n = Math.max(1, Math.min(1000, n | 0));
  const r = rng(n * 7919 + 13);
  const tipos = desbloqueadas(n);
  let L = A_MANO[n];
  if (!L) {
    const modo = CICLO[n % CICLO.length];
    const valor = 4 + Math.floor(n / 4);                 // escuadrones del rival
    const pick = () => (modo === 'arqueros' ? ARQUERO : tipos[Math.floor(r() * tipos.length)]);
    const rival = Array.from({ length: Math.min(18, valor) }, pick);
    const dados = Array.from({ length: Math.min(11, Math.max(3, Math.round(Math.min(18, valor) * 0.62))) }, pick);
    L = { modo, habil: Math.min(1, 0.3 + n / 260), dados, monedas: Math.min(12, 3 + Math.floor(n / 15)), rival, muro: 1 + n / 400,
      paja: n >= 10 && r() < 0.5 ? 2 + Math.floor(r() * 4) : 0, titulo: MODOS[modo].nombre };
  }
  // tamaños de escuadrón variados en el rival (más grandes o más pequeños)
  const tamRival = L.rival.map((t, i) => Math.max(2, Math.round(tamEscuadron(t, n) * (i % 3 === 0 ? 1.3 : i % 3 === 1 ? 0.8 : 1))));
  return { n, ...L, tipos: L.modo === 'arqueros' ? [ARQUERO] : tipos, tamRival, semilla: n * 31 + 7 };
}

// ------------------------------------------------------------------ crear la batalla
export function crearBatalla(N, misEscuadrones, opciones = {}) {
  const B = { N, t: 0, tick: 0, rnd: rng(N.semilla), u: [], esc: [], flechas: [], ev: [], resultado: null, motivo: '',
    muros: [], paja: [], banderas: [], ia: { proxima: 2 + (N.habil < 0.5 ? 3 : 1.5), oleada: 0, abierta: false }, captura: [0, 0], centro: 0 };
  const conMuro = (team) => !(N.modo === 'campo' || N.modo === 'bandera' || (N.modo === 'defensa' && team === RIVAL));
  for (const team of [YO, RIVAL]) {
    const fuerte = team === RIVAL && N.modo === 'asalto' ? 1.6 : team === YO && N.modo === 'defensa' ? 1.4 : 1;
    const vida = conMuro(team) ? Math.round(1800 * (N.muro || 1) * fuerte) : 0;
    B.muros.push({ team, vida, max: vida, roto: vida === 0, torres: conMuro(team) ? TORRES_X.map((x) => ({ x, cd: 1 })) : [] });
    B.banderas.push({ team, x: 0, z: zBandera(team), prog: 0 });
  }
  // barricadas de paja en el centro (pasillos): bloquean a todos hasta que las queman o las rompen
  const r = B.rnd;
  for (let k = 0; k < (N.paja || 0); k++) {
    const x = (k % 2 ? 1 : -1) * (3 + r() * 8), z = (r() - 0.5) * 16;
    B.paja.push({ x, z, ancho: 3, vida: 600, max: 600, ardiendo: 0 });
  }
  N.tamRival.forEach((tam, i) => escuadron(B, RIVAL, N.rival[i], tam, i));
  misEscuadrones.forEach((e, i) => escuadron(B, YO, e.tipo, e.n ?? tamEscuadron(e.tipo, N.n), i, !!e.muro && conMuro(YO)));
  return B;
}

function escuadron(B, team, tipo, n, i, enMuro = false) {
  const s = { id: B.esc.length, team, tipo, total: n, vivos: n, u: [], estado: enMuro ? 'muro' : 'cuartel', hueco: i, salida: 0, objetivoMuro: false };
  for (let k = 0; k < n; k++) {
    const u = { id: B.u.length, team, tipo, esc: s, k, x: 0, z: 0, px: 0, pz: 0, y: 0, a: team === YO ? Math.PI : 0, vida: TROPAS[tipo].vida, vivo: true, muerto: -1,
      cd: B.rnd() * 0.8, obj: null, atk: 9, golpe: 9, mov: 0, impulso: 0, aturdido: 0, vx: 0, vz: 0, sale: 0, dentro: true, fila: Math.floor(k / 3) };
    const p = sitioCuartel(s, u); u.x = p.x; u.z = p.z; u.px = u.x; u.pz = u.z;
    if (enMuro) { const q = sitioMuro(s, u); u.x = q.x; u.z = q.z; u.y = 2.0; u.dentro = false; }
    B.u.push(u); s.u.push(u);
  }
  B.esc.push(s);
}
// cuartel: filas de huecos detrás de la muralla
function sitioCuartel(s, u) {
  const col = s.hueco % 5, fila = Math.floor(s.hueco / 5);
  const cx = (col - 2) * 4.6, cz = zCuartel(s.team) + (s.team === YO ? 1 : -1) * fila * 2.6;
  return { x: cx + ((u.k % 3) - 1) * 0.75, z: cz + (s.team === YO ? 1 : -1) * (Math.floor(u.k / 3) * 0.7 - 0.7) };
}
function sitioMuro(s, u) { // arqueros sobre la pasarela de la muralla
  const lado = (s.hueco % 2 ? 1 : -1), base = lado * (4 + Math.floor(s.hueco / 2) * 3.4);
  return { x: base + (u.k - (s.total - 1) / 2) * 0.62, z: zMuro(s.team) + (s.team === YO ? 0.45 : -0.45) };
}

// ------------------------------------------------------------------ órdenes (las mismas para ti y para la IA)
// un toque: si están en casa, salen; si están fuera, vuelven. Los del muro no se mueven.
export function tocar(B, id) {
  const s = B.esc[id];
  if (!s || !s.vivos || B.resultado) return null;
  if (s.estado === 'cuartel') { salir(B, s); return 'sale'; }
  if (s.estado === 'campo' || s.estado === 'saliendo') { s.estado = 'volviendo'; B.ev.push({ k: 'vuelve', s: id }); return 'vuelve'; }
  if (s.estado === 'volviendo') { salir(B, s, true); return 'sale'; }
  return null;
}
function salir(B, s, yaFuera = false) {
  s.estado = 'saliendo'; s.salida = B.t;
  // salen fila a fila, con un poco de separación (más bonito y más «uno tras otro»)
  for (const u of s.u) u.sale = yaFuera ? B.t : B.t + u.fila * 0.32 + (u.k % 3) * 0.06;
  B.ev.push({ k: 'sale', s: s.id });
}
export function tocarTodos(B, team = YO) { let n = 0; for (const s of B.esc) if (s.team === team && s.estado === 'cuartel' && s.vivos) { tocar(B, s.id); n++; } return n; }

// ------------------------------------------------------------------ un paso
export function paso(B) {
  if (B.resultado) return;
  B.tick++; B.t += DT;
  for (const u of B.u) { u.px = u.x; u.pz = u.z; }
  ia(B);
  const vivos = B.u.filter((u) => u.vivo);
  B._vivos = vivos;
  for (const u of vivos) pensar(B, u);
  separar(B, vivos);
  torres(B);
  flechas(B);
  for (const p of B.paja) if (p.ardiendo > 0) { p.ardiendo -= DT; p.vida -= 40 * DT; if (p.vida <= 0 && !p.caida) { p.caida = true; B.ev.push({ k: 'paja_cae', p }); } }
  estados(B);
  banderas(B);
  fin(B);
}

const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const enCampo = (u) => !u.dentro && u.esc.estado !== 'muro';
function masCercano(B, u, filtro, r = 1e9) {
  let best = null, bd = r * r;
  for (const v of B._vivos) {
    if (v.team === u.team || (v.dentro && !B.muros[v.team].roto) || (filtro && !filtro(v))) continue;
    if (v.esc.estado === 'muro' && u.tipo !== ARQUERO && !B.muros[v.team].roto) continue;   // a los del muro solo llegan las flechas
    const d = d2(u, v); if (d < bd) { bd = d; best = v; }
  }
  return best;
}
const alcanceDe = (u) => TROPAS[u.tipo].alcance * (u.esc.estado === 'muro' ? 1.3 : 1);
function elegir(B, u) {
  const T = TROPAS[u.tipo];
  if (u.tipo === ANTORCHA) { const v = masCercano(B, u, null, 1.6); return v; }   // solo se defiende
  if (u.tipo !== ARQUERO) { const e = masCercano(B, u, (v) => v.tipo === ESCUDO && !v.esc.estado.startsWith('m'), 2.2); if (e) return e; }
  const radio = u.tipo === ARQUERO ? alcanceDe(u) : u.tipo === CABALLO ? 40 : 12;
  if (T.prefiere.length) { const p = masCercano(B, u, (v) => T.prefiere.includes(v.tipo), radio); if (p) return p; }
  return masCercano(B, u, null, u.tipo === ARQUERO ? alcanceDe(u) : 14);
}

function haciaPunto(u, tx, tz) { const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d, d]; }

function pensar(B, u) {
  const T = TROPAS[u.tipo], s = u.esc, yo = u.team, signo = yo === YO ? 1 : -1;
  u.cd -= DT; u.atk += DT; u.golpe += DT; u.aturdido -= DT;
  let mx = 0, mz = 0, cara = null, vel = T.vel;
  if (u.aturdido > 0) { u.mov = 0; empujes(u); return; }
  const miMuro = B.muros[yo], suMuro = B.muros[1 - yo];

  if (s.estado === 'muro') {          // arqueros en la muralla: disparan y no se mueven
    if (miMuro.roto) { s.estado = 'campo'; u.y = 0; }
    else { const o = masCercano(B, u, null, alcanceDe(u)); if (o) { cara = Math.atan2(o.x - u.x, o.z - u.z); if (u.cd <= 0) { disparar(B, u, o); u.cd = T.cad + B.rnd() * 0.3; } } u.mov = 0; if (cara !== null) u.a = angLerp(u.a, cara, 0.3); return; }
  }
  if (s.estado === 'cuartel' || (s.estado === 'saliendo' && B.t < u.sale)) {
    const p = sitioCuartel(s, u); [mx, mz] = movHacia(u, p.x, p.z, 0.15); vel = 2.2;
    if (miMuro.roto || miMuro.max === 0) { const v = masCercano(B, u, null, 2.5); if (v) { const [dx, dz, d] = haciaPunto(u, v.x, v.z); cara = Math.atan2(dx, dz); if (d <= T.alcance + 0.2) { if (u.cd <= 0) golpear(B, u, v); mx = mz = 0; } else { mx = dx; mz = dz; } u.x += mx * T.vel * DT; u.z += mz * T.vel * DT; u.mov = Math.hypot(mx, mz); u.a = angLerp(u.a, cara, 0.3); return; } }
    if (u.vida < T.vida) u.vida = Math.min(T.vida, u.vida + T.vida * 0.06 * DT);   // en casa se curan
    cara = yo === YO ? Math.PI : 0;
  } else if (s.estado === 'volviendo') {
    // a la puerta y dentro
    if (!u.dentro) {
      if (Math.abs(u.z - zMuro(yo)) < 1.4 || (yo === YO ? u.z > zMuro(yo) : u.z < zMuro(yo))) { u.dentro = true; }
      else { const gx = Math.max(-PUERTA * 0.6, Math.min(PUERTA * 0.6, u.x)); const tz = zMuro(yo); [mx, mz] = haciaPunto(u, Math.abs(u.z - tz) < 5 ? gx : u.x * 0.7, tz); }
    }
    if (u.dentro) { const p = sitioCuartel(s, u); [mx, mz] = movHacia(u, p.x, p.z, 0.15); }
    const ataca = masCercano(B, u, null, 1.3); if (ataca && u.cd <= 0) golpear(B, u, ataca);   // si les pillan, se defienden al irse
  } else {
    // saliendo o en el campo
    if (!u.dentro && !miMuro.roto && (yo === YO ? u.z > zMuro(yo) - 0.3 : u.z < zMuro(yo) + 0.3)) u.dentro = true;   // se quedó detrás de su muralla: otra vez por la puerta
    if (u.dentro) {
      // cruzar la puerta
      const tz = zMuro(yo) - signo * 1.2;
      [mx, mz] = haciaPunto(u, Math.max(-PUERTA * 0.55, Math.min(PUERTA * 0.55, u.x)), tz);
      if (yo === YO ? u.z < zMuro(yo) - 0.6 : u.z > zMuro(yo) + 0.6) u.dentro = false;
    } else {
      if (!u.obj || !u.obj.vivo || (B.tick + u.id) % 10 === 0) u.obj = elegir(B, u);
      const o = u.obj;
      if (u.tipo === ARQUERO) {
        const amenaza = masCercano(B, u, (v) => v.tipo !== ARQUERO, 3.5);
        if (amenaza && u.z * signo > -Z_MURO + 2) { const [ax, az] = haciaPunto(amenaza, u.x, u.z); mx = ax * 0.8; mz = az * 0.8 + signo * 0.3; cara = Math.atan2(-ax, -az); if (Math.sqrt(d2(u, amenaza)) < 1.2 && u.cd <= 0) golpear(B, u, amenaza, 0.3); }
        else if (o) { const d = Math.sqrt(d2(u, o)); cara = Math.atan2(o.x - u.x, o.z - u.z); if (d <= alcanceDe(u)) { if (u.cd <= 0) { disparar(B, u, o); u.cd = T.cad + B.rnd() * 0.3; } } else { mx = (o.x - u.x) / d; mz = (o.z - u.z) / d; } }
        else { // sin nadie a tiro: avanzan despacio hasta tener a tiro su muralla (a los de encima)
          const limite = suMuro.roto ? zBandera(1 - yo) : zMuro(1 - yo) + signo * 10;
          if ((u.z - limite) * signo > 0.5) { mz = -signo * 0.7; mx = (Math.max(-10, Math.min(10, u.x)) - u.x) * 0.05; }
          else if (!suMuro.roto && suMuro.max > 0) {   // a tiro de su muralla: flechas a la muralla (hacen poco, pero hacen)
            cara = signo > 0 ? Math.PI : 0;
            if (u.cd <= 0) { const tx = Math.max(-ANCHO, Math.min(ANCHO, u.x)), tz = zMuro(1 - yo);
              B.flechas.push({ sx: u.x, sz: u.z, sy: 0.8, tx, tz, ty: 1.4, t: 0, T: 0.5 + Math.abs(u.z - tz) / 22, o: null, de: u, team: u.team, dano: 0, muro: suMuro }); u.cd = T.cad + B.rnd() * 0.3; u.atk = 0; }
          }
        }
      } else if (o) {
        const [dx, dz, d] = haciaPunto(u, o.x, o.z); cara = Math.atan2(dx, dz);
        if (d <= T.alcance) { if (u.tipo === CABALLO && u.impulso > 0.75) cargar(B, u, o); else if (u.cd <= 0) golpear(B, u, o); }
        else { mx = dx; mz = dz; }
      } else {
        // sin enemigos cerca: paja en el camino → muralla → bandera
        const paja = B.paja.find((p) => !p.caida && Math.abs(p.z - u.z) < 1.6 && Math.abs(p.x - u.x) < p.ancho / 2 + 0.4);
        if (paja) { cara = Math.atan2(0, paja.z - u.z); if (u.cd <= 0) { danarPaja(B, paja, u); u.cd = T.cad; u.atk = 0; } }
        else if (!suMuro.roto) {
          const tz = zMuro(1 - yo) + signo * 0.9, tx = Math.max(-ANCHO, Math.min(ANCHO, u.x * 0.85 + (u.tipo === ANTORCHA ? 0 : 0)));
          const [dx, dz, d] = haciaPunto(u, tx, tz);
          if (d < 0.5 || Math.abs(u.z - tz) < 0.4) { cara = signo > 0 ? Math.PI : 0; if (u.cd <= 0) { danarMuro(B, suMuro, u); u.cd = T.cad; u.atk = 0; } }
          else { mx = dx; mz = dz; }
        } else {
          const bd = B.banderas[1 - yo]; const [dx, dz, d] = haciaPunto(u, bd.x + ((u.id % 5) - 2) * 0.7, bd.z); if (d > 1.2) { mx = dx; mz = dz; } cara = Math.atan2(dx, dz);
        }
      }
      if (B.N.modo === 'bandera' && !o) { const [dx, dz, d] = haciaPunto(u, ((u.id % 5) - 2) * 0.9, 0); if (d > 1.5) { mx = dx; mz = dz; } }
    }
  }
  if (u.tipo === CABALLO) { vel = T.vel * (0.45 + 0.55 * Math.max(0.35, u.impulso)); u.impulso = Math.min(1, u.impulso + (Math.hypot(mx, mz) > 0.5 && !u.dentro ? DT * T.vel / 7 : -DT * 0.3)); }
  let nx = u.x + mx * vel * DT, nz = u.z + mz * vel * DT;
  // las murallas en pie no se cruzan (solo los suyos, por la puerta)
  for (const m of B.muros) {
    if (m.roto) continue; const zm = zMuro(m.team);
    const cruza = (u.z - zm) * (nz - zm) < 0 || Math.abs(nz - zm) < 0.5;
    if (!cruza) continue;
    const suya = m.team === u.team && Math.abs(nx) < PUERTA;
    if (!suya) nz = u.z + (Math.sign(u.z - zm) || 1) * 0;
  }
  // la paja en pie tampoco
  for (const p of B.paja) { if (p.caida) continue; if (Math.abs(nx - p.x) < p.ancho / 2 + 0.3 && Math.abs(nz - p.z) < 0.6) { if (Math.abs(u.x - p.x) < p.ancho / 2 + 0.3) nz = u.z; else nx = u.x; } }
  u.x = nx; u.z = nz; u.mov = Math.hypot(mx, mz);
  if (cara !== null) u.a = angLerp(u.a, cara, 0.3);
  empujes(u);
}
function movHacia(u, tx, tz, tol) { const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz); if (d < tol) return [0, 0]; const k = Math.min(1, d); return [dx / d * k, dz / d * k]; }
function empujes(u) { if (u.vx || u.vz) { u.x += u.vx * DT; u.z += u.vz * DT; u.vx *= 0.82; u.vz *= 0.82; if (Math.abs(u.vx) + Math.abs(u.vz) < 0.05) u.vx = u.vz = 0; } }
function angLerp(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }

// ------------------------------------------------------------------ daño
function danar(B, v, dano, desde, flecha = false) {
  if (!v.vivo) return;
  let def = TROPAS[v.tipo].defensa;
  if (v.esc.estado === 'muro') def = Math.min(0.8, def + 0.3);                       // tras las almenas
  if (desde && v.tipo === ESCUDO) { const dx = desde.x - v.x, dz = desde.z - v.z, dl = Math.hypot(dx, dz) || 1; if ((Math.sin(v.a) * dx + Math.cos(v.a) * dz) / dl > 0.4) def = Math.min(0.8, def + (flecha ? 0.25 : 0.12)); }
  v.vida -= dano * (1 - def); v.golpe = 0;
  B.ev.push({ k: 'golpe', u: v.id, escudo: def > 0.55 });
  if (v.vida <= 0) { v.vivo = false; v.muerto = B.t; v.esc.vivos--; B.ev.push({ k: 'muere', u: v.id }); }
}
function golpear(B, u, v, k = 1) { const T = TROPAS[u.tipo]; danar(B, v, T.ataque * k * (0.85 + B.rnd() * 0.3), u); u.cd = T.cad; u.atk = 0; }
function danarMuro(B, m, u) {
  const T = TROPAS[u.tipo]; m.vida -= T.ataque * T.vsMuro * (0.85 + B.rnd() * 0.3);
  B.ev.push({ k: 'muro_golpe', team: m.team, x: u.x, fuego: u.tipo === ANTORCHA });
  if (m.vida <= 0 && !m.roto) { m.vida = 0; m.roto = true; B.ev.push({ k: 'muro_cae', team: m.team }); }
}
function danarPaja(B, p, u) { const T = TROPAS[u.tipo]; p.vida -= T.ataque * T.vsMuro * 0.8; if (u.tipo === ANTORCHA) p.ardiendo = 8; if (p.vida <= 0 && !p.caida) { p.caida = true; B.ev.push({ k: 'paja_cae', p }); } }
function cargar(B, u, o) {
  u.impulso = 0; u.atk = 0; u.cd = TROPAS[CABALLO].cad;
  if (o.tipo === ESCUDO) { danar(B, o, TROPAS[CABALLO].ataque * 0.6, u); u.aturdido = 1.0; const [dx, dz] = haciaPunto(o, u.x, u.z); u.vx = dx * 4; u.vz = dz * 4; B.ev.push({ k: 'paron', u: u.id }); return; }
  B.ev.push({ k: 'carga', u: u.id });
  for (const v of B._vivos) {
    if (v.team === u.team || v.dentro || Math.sqrt(d2(v, o)) > 1.6) continue;
    if (v.tipo === ESCUDO) { u.aturdido = 0.8; continue; }
    danar(B, v, TROPAS[CABALLO].ataque * (v === o ? 3 : 2) * (0.9 + B.rnd() * 0.2), u);
    const [dx, dz] = haciaPunto(u, v.x, v.z); v.vx = dx * 6; v.vz = dz * 6; v.aturdido = 0.5;
  }
}
function disparar(B, u, o, dano = TROPAS[ARQUERO].ataque) {
  const d = Math.sqrt(d2(u, o)), T = 0.5 + d / 22;
  const tx = o.x + (o.x - o.px) / DT * T * 0.8, tz = o.z + (o.z - o.pz) / DT * T * 0.8;
  B.flechas.push({ sx: u.x, sz: u.z, sy: (u.y || 0) + 0.8, tx, tz, ty: (o.y || 0) + 0.5, t: 0, T, o, de: u, team: u.team, dano });
  u.atk = 0; B.ev.push({ k: 'dispara', u: u.id });
}
function torres(B) {
  for (const m of B.muros) {
    if (m.roto) continue;
    for (const t of m.torres) {
      t.cd -= DT; if (t.cd > 0) continue;
      const fake = { x: t.x, z: zMuro(m.team), team: m.team, tipo: ARQUERO, esc: { estado: 'muro' }, y: 4 };
      const o = masCercano(B, fake, null, 15);
      if (o) { disparar(B, fake, o, 11); t.cd = 1.4 + B.rnd() * 0.4; } else t.cd = 0.3;
    }
  }
}
function flechas(B) {
  let w = 0;
  for (const f of B.flechas) {
    f.t += DT; if (f.t < f.T) { B.flechas[w++] = f; continue; }
    if (f.muro) { if (!f.muro.roto) danarMuro(B, f.muro, f.de); continue; }
    let v = f.o && f.o.vivo && Math.hypot(f.o.x - f.tx, f.o.z - f.tz) < 1.3 ? f.o : null;
    if (!v) for (const c of B._vivos) if (c.team !== f.team && !c.dentro && Math.hypot(c.x - f.tx, c.z - f.tz) < 0.7) { v = c; break; }
    if (v && B.rnd() < 0.85) danar(B, v, f.dano * (0.85 + B.rnd() * 0.3), f.de, true);
    else B.ev.push({ k: 'clavada', x: f.tx, z: f.tz, sx: f.sx, sz: f.sz });
  }
  B.flechas.length = w;
}
function separar(B, vivos) {
  const n = vivos.length;
  for (let i = 0; i < n; i++) {
    const a = vivos[i]; if (a.esc.estado === 'muro') continue;
    for (let j = i + 1; j < n; j++) {
      const b = vivos[j]; if (b.esc.estado === 'muro' || a.dentro !== b.dentro) continue;
      const R = (a.tipo === CABALLO || b.tipo === CABALLO) ? 0.95 : 0.6;
      const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz;
      if (dd < R * R && dd > 1e-6) { const d = Math.sqrt(dd), p = (R - d) * 0.5 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; }
    }
    a.x = Math.max(-ANCHO - 1, Math.min(ANCHO + 1, a.x)); a.z = Math.max(-Z_BANDERA - 2, Math.min(Z_BANDERA + 2, a.z));
  }
}
function estados(B) {
  for (const s of B.esc) {
    if (!s.vivos) continue;
    if (s.estado === 'saliendo' && s.u.every((u) => !u.vivo || !u.dentro)) s.estado = 'campo';
    if (s.estado === 'volviendo' && s.u.every((u) => !u.vivo || (u.dentro && Math.hypot(sitioCuartel(s, u).x - u.x, sitioCuartel(s, u).z - u.z) < 1))) { s.estado = 'cuartel'; B.ev.push({ k: 'en_casa', s: s.id }); }
  }
}
function banderas(B) {
  for (const team of [YO, RIVAL]) {
    const bd = B.banderas[team];
    if (B.N.modo !== 'bandera' && !B.muros[team].roto && B.muros[team].max > 0) { bd.prog = Math.max(0, bd.prog - DT * 5); continue; }
    let atac = 0, def = 0;
    for (const u of B._vivos) { if (u.dentro && u.team === team) continue; if (Math.hypot(u.x - bd.x, u.z - bd.z) < 3) (u.team === team ? def++ : atac++); }
    bd.prog = Math.max(0, Math.min(100, bd.prog + (atac && !def ? Math.min(3, atac) * 4 * DT : -6 * DT)));
  }
  if (B.N.modo === 'bandera') {     // bandera del centro: B.captura[team] sube si solo hay de un bando
    let c = [0, 0]; for (const u of B._vivos) if (!u.dentro && Math.hypot(u.x, u.z) < 3.2) c[u.team]++;
    for (const t of [YO, RIVAL]) if (c[t] && !c[1 - t]) B.captura[t] = Math.min(100, B.captura[t] + Math.min(3, c[t]) * 3 * DT);
  }
}
export function contar(B, team) { let campo = 0, casa = 0; for (const u of B.u) if (u.vivo && u.team === team) (u.dentro || u.esc.estado === 'cuartel' ? casa++ : campo++); return { campo, casa, total: campo + casa }; }
function fin(B) {
  if (B.tick % 10) return;
  const yo = contar(B, YO).total, rv = contar(B, RIVAL).total;
  const por = (r, m) => { B.resultado = r; B.motivo = m; };
  if (B.banderas[RIVAL].prog >= 100) return por('victoria', '¡Has tomado su bandera!');
  if (B.banderas[YO].prog >= 100) return por('derrota', 'Han tomado tu bandera');
  if (B.N.modo === 'bandera') { if (B.captura[YO] >= 100) return por('victoria', '¡La bandera del centro es tuya!'); if (B.captura[RIVAL] >= 100) return por('derrota', 'Se han quedado la bandera del centro'); }
  if (!rv && !(B.N.modo === 'defensa' && B.ia.oleada < 99 && B.esc.some((s) => s.team === RIVAL && s.estado === 'cuartel' && s.vivos))) return por('victoria', '¡No queda nadie de su ejército!');
  if (!yo) return por('derrota', 'Te has quedado sin ejército');
  if (B.t > 240) {
    if (B.N.modo === 'asalto') return por('derrota', 'No has tomado su fuerte a tiempo');
    if (B.N.modo === 'defensa') return por('derrota', 'Se acabó el tiempo y aún quedan enemigos');
    const a = B.u.filter((u) => u.vivo && u.team === YO).length, b = B.u.filter((u) => u.vivo && u.team === RIVAL).length; return por(a >= b ? 'victoria' : 'derrota', 'Se acabó el tiempo');
  }
}
export function estrellas(B) {
  if (B.resultado !== 'victoria') return 0;
  const tot = B.u.filter((u) => u.team === YO).length, viv = B.u.filter((u) => u.team === YO && u.vivo).length;
  const muro = B.muros[YO].max ? B.muros[YO].vida / B.muros[YO].max : 1;
  const p = viv / tot * 0.7 + muro * 0.3; return p >= 0.55 ? 3 : p >= 0.3 ? 2 : 1;
}

// ------------------------------------------------------------------ el rival: empieza torpe y se vuelve listo
// Contra qué saca qué (lo que gana a cada tropa):
export const GANA_A = { [SOLDADO]: [ARQUERO, CABALLO], [ARQUERO]: [CABALLO, SOLDADO], [CABALLO]: [ESCUDO, SOLDADO], [ESCUDO]: [SOLDADO, ANTORCHA], [ANTORCHA]: [SOLDADO, CABALLO, ARQUERO] };
export function ia(B, team = RIVAL, habil = B.N.habil, cfg = {}) {
  const I = team === RIVAL ? B.ia : (B.iaYo = B.iaYo || { proxima: 1.5 });
  if (B.t < I.proxima) return;
  const r = B.rnd, h = habil;
  I.proxima = B.t + (3.6 - 2.8 * h) * (0.7 + r() * 0.6);
  const mios = B.esc.filter((s) => s.team === team && s.vivos);
  const suyos = B.esc.filter((s) => s.team !== team && s.vivos && (s.estado === 'campo' || s.estado === 'saliendo'));
  const enCasa = mios.filter((s) => s.estado === 'cuartel');
  const modo = B.N.modo;
  // defensa (oleadas): el rival saca escuadrones por tandas
  if (team === RIVAL && modo === 'defensa') {
    if (!enCasa.length) return;
    const tanda = enCasa.slice(0, 1 + Math.floor(B.t / 25)); tanda.forEach((s) => tocar(B, s.id)); I.oleada++; return;
  }
  // 1) los listos retiran a los que van perdiendo (para curarlos)
  if (h > 0.35) for (const s of mios) if (s.estado === 'campo' && s.vivos / s.total < 0.35 && r() < h * 0.7) { tocar(B, s.id); return; }
  // 2) los listos castigan al que lo saca todo: si tu cuartel se queda vacío, mandan a los rápidos a por tu muralla
  if (h > 0.45 && enCasa.length && !B.esc.some((s) => s.team !== team && s.vivos && s.estado === 'cuartel') && suyos.length >= 3 && r() < h * 0.6) {
    const rap = enCasa.find((s) => s.tipo === CABALLO || s.tipo === ANTORCHA);
    if (rap) { tocar(B, rap.id); return; }
  }
  // 3) contestar a lo que hay en el campo con la tropa que le gana
  const amenazas = suyos.filter((s) => !s._contestado || s._contestado < B.t - 8);
  if (amenazas.length && enCasa.length) {
    // los buenos contestan a varios a la vez (si tú lo sacas todo, ellos también)
    const veces = 1 + Math.floor(h * Math.min(3, amenazas.length - 1) + r() * h);
    for (let k = 0; k < veces && enCasa.length && amenazas.length; k++) {
      const a = amenazas.splice(Math.floor(r() * amenazas.length), 1)[0];
      const buenas = enCasa.filter((s) => (GANA_A[a.tipo] || []).includes(s.tipo));
      const elegido = buenas.length && r() < 0.25 + 0.7 * h ? buenas[0] : enCasa[Math.floor(r() * enCasa.length)];
      a._contestado = B.t; tocar(B, elegido.id); enCasa.splice(enCasa.indexOf(elegido), 1);
    }
    return;
  }
  // 3) si tú no tienes a nadie fuera, van a por tu muralla (en Asalto se quedan defendiendo hasta que te acercas)
  if (enCasa.length && !suyos.length) {
    if (team === RIVAL && modo === 'asalto' && r() > 0.15) return;
    const atac = enCasa.filter((s) => s.tipo !== ARQUERO);
    const muroSuyo = B.muros[1 - team];
    const antor = atac.find((s) => s.tipo === ANTORCHA);
    const el = (!muroSuyo.roto && antor && r() < h) ? antor : (atac.length ? atac[Math.floor(r() * atac.length)] : enCasa[0]);
    if (B.t > (team === RIVAL ? 4 + (1 - h) * 6 : 0) && r() < 0.5 + 0.5 * h) tocar(B, el.id);
    return;
  }
  // 4) con ventaja, a veces sacan más (los torpes sacan cosas al tuntún)
  if (enCasa.length && r() < 0.35 - 0.2 * h) tocar(B, enCasa[Math.floor(r() * enCasa.length)].id);
}
