// TinyArmy v3 · lógica de la batalla (determinista, sin three.js).
// Cada tropa tiene sus STATS. Antes de la batalla ves al rival y su PLAN (cuándo carga cada escuadrón),
// eliges tu ejército con un presupuesto y lo colocas. En la batalla tus escuadrones esperan la SEÑAL:
// un toque y cargan solos a por su enemigo preferido.
export const DT = 1 / 30;
export const SOLDADO = 0, ARQUERO = 1, CABALLO = 2, ESCUDO = 3;
export const YO = 0, RIVAL = 1;

// vida, ataque, defensa (0–1, lo que para), alcance (m), velocidad (m/s), cadencia (s), coste, muñecos por escuadrón
export const TROPAS = [
  { id: SOLDADO, nombre: 'Soldados', vida: 90, ataque: 15, defensa: 0.3, alcance: 1.1, vel: 2.6, cad: 1.0, coste: 2, n: 8,
    prefiere: null, texto: 'Equilibrados. Van delante y pelean cuerpo a cuerpo.' },
  { id: ARQUERO, nombre: 'Arqueros', vida: 45, ataque: 18, defensa: 0.05, alcance: 15, vel: 2.4, cad: 1.7, coste: 2, n: 8,
    prefiere: [SOLDADO, CABALLO], texto: 'Disparan desde muy lejos. Si les alcanzan, caen enseguida.' },
  { id: CABALLO, nombre: 'Caballería', vida: 180, ataque: 22, defensa: 0.25, alcance: 1.5, vel: 6.0, cad: 1.1, coste: 3, n: 6,
    prefiere: [ARQUERO], texto: 'Rapidísimos. La primera carga arrolla, luego pierden fuerza.' },
  { id: ESCUDO, nombre: 'Escuderos', vida: 150, ataque: 9, defensa: 0.65, alcance: 1.1, vel: 1.8, cad: 1.2, coste: 3, n: 8,
    prefiere: [CABALLO], texto: 'Escudo enorme: aguantan golpes, paran cargas y flechas.' },
];
// barras de 1 a 5 para la interfaz
export const BARRAS = {
  [SOLDADO]: { Vida: 3, Ataque: 3, Defensa: 3, Alcance: 1, Velocidad: 3 },
  [ARQUERO]: { Vida: 1, Ataque: 2, Defensa: 1, Alcance: 5, Velocidad: 3 },
  [CABALLO]: { Vida: 4, Ataque: 4, Defensa: 2, Alcance: 1, Velocidad: 5 },
  [ESCUDO]:  { Vida: 4, Ataque: 1, Defensa: 5, Alcance: 1, Velocidad: 1 },
};

// casillas de colocación: 5 columnas × 3 filas por lado (fila 0 = la de delante)
export const COLS = 5, FILAS = 3;
export const casillaX = (c) => (c - 2) * 4.2;
export const casillaZ = (team, f) => (team === YO ? 1 : -1) * (5 + f * 4);

export function altura(x, z) {
  let h = 2.6 * Math.exp(-((x - 15) ** 2 + (z + 31) ** 2) / 230);
  h += 1.6 * Math.exp(-((x + 27) ** 2 + (z - 36) ** 2) / 170);
  h += 0.12 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
  const rx = -36 + 4 * Math.sin(z * 0.07), d = Math.abs(x - rx);
  if (d < 6) h -= 1.1 * (1 - (d / 6) ** 2);
  return h;
}

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ejercito: [{ tipo, c, f, carga? }] (carga = segundos hasta que el rival lanza ese escuadrón)
export function crearBatalla(nivel, mios, semilla = 7) {
  const B = { t: 0, tick: 0, rnd: rng(semilla), u: [], esc: [], flechas: [], ev: [], resultado: null, nivel };
  for (const e of nivel.rival) escuadron(B, RIVAL, e);
  for (const e of mios) escuadron(B, YO, e);
  return B;
}

function escuadron(B, team, { tipo, c, f, carga }) {
  const T = TROPAS[tipo];
  const s = { id: B.esc.length, team, tipo, c, f, u: [], estado: 'espera', carga: carga ?? null, total: T.n, vivos: T.n };
  const cx = casillaX(c), cz = casillaZ(team, f);
  const cols = tipo === CABALLO ? 3 : tipo === ESCUDO ? 3 : 4, sp = tipo === CABALLO ? 1.2 : 0.85;
  for (let k = 0; k < T.n; k++) {
    const col = k % cols, row = Math.floor(k / cols), rows = Math.ceil(T.n / cols);
    const sx = (col - (cols - 1) / 2) * sp, sz = (row - (rows - 1) / 2) * sp * (team === YO ? 1 : -1);
    const u = { id: B.u.length, team, tipo, esc: s, x: cx + sx + (B.rnd() - 0.5) * 0.1, z: cz + sz, px: 0, pz: 0, sx, sz,
      a: team === YO ? Math.PI : 0, vida: T.vida, vivo: true, muerto: -1, cd: B.rnd() * 0.8, objetivo: null,
      atk: 9, golpe: 9, mov: 0, impulso: 0, aturdido: 0, vx: 0, vz: 0 };
    u.px = u.x; u.pz = u.z;
    B.u.push(u); s.u.push(u);
  }
  B.esc.push(s);
  return s;
}

// la señal: un toque y ese escuadrón carga (ilimitado; una vez lanzado no se para)
export function lanzar(B, id) {
  const s = B.esc[id];
  if (!s || s.team !== YO || s.estado !== 'espera' || !s.vivos || B.resultado) return false;
  s.estado = 'ataque'; B.ev.push({ k: 'lanza', s: id });
  return true;
}
export function lanzarTodos(B) { let n = 0; for (const s of B.esc) if (s.team === YO && lanzar(B, s.id)) n++; return n; }

export function paso(B) {
  if (B.resultado) return;
  B.tick++; B.t += DT;
  for (const u of B.u) { u.px = u.x; u.pz = u.z; }
  for (const s of B.esc) if (s.team === RIVAL && s.estado === 'espera' && s.carga !== null && B.t >= s.carga) { s.estado = 'ataque'; B.ev.push({ k: 'carga', s: s.id }); }
  for (const u of B.u) if (u.vivo) pensar(B, u);
  separar(B);
  flechas(B);
  fin(B);
}

const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function masCercano(B, u, filtro, rmax = 1e9) {
  let best = null, bd = rmax * rmax;
  for (const v of B.u) { if (!v.vivo || v.team === u.team || (filtro && !filtro(v))) continue; const d = d2(u, v); if (d < bd) { bd = d; best = v; } }
  return best;
}

function elegir(B, u) {
  const T = TROPAS[u.tipo];
  // los escuderos llaman la atención: los de cuerpo a cuerpo que tienen uno al lado van a por él
  if (u.tipo !== ARQUERO) { const e = masCercano(B, u, (v) => v.tipo === ESCUDO, 2.5); if (e) return e; }
  if (T.prefiere) {
    const radio = u.tipo === CABALLO ? 1e9 : u.tipo === ARQUERO ? alcance(u) : 12;
    const p = masCercano(B, u, (v) => T.prefiere.includes(v.tipo), radio);
    if (p) return p;
  }
  return masCercano(B, u, null, u.tipo === ARQUERO ? alcance(u) : 1e9);
}
const alcance = (u) => TROPAS[ARQUERO].alcance * (1 + 0.06 * Math.max(0, altura(u.x, u.z)));

function pensar(B, u) {
  const T = TROPAS[u.tipo], s = u.esc;
  u.cd -= DT; u.atk += DT; u.golpe += DT; u.aturdido -= DT;
  let mx = 0, mz = 0, cara = null;
  const activo = s.estado === 'ataque';
  if (u.aturdido > 0) { u.mov = 0; return; }
  if (!activo) {
    // esperando la señal: aguantan en su casilla y solo se defienden si les tocan
    const cerca = masCercano(B, u, null, u.tipo === ARQUERO ? 0 : T.alcance + 0.3);
    if (cerca) { cara = Math.atan2(cerca.x - u.x, cerca.z - u.z); if (u.cd <= 0) golpear(B, u, cerca); }
    const tx = casillaX(s.c) + u.sx, tz = casillaZ(s.team, s.f) + u.sz;
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
    if (d > 0.2 && !cerca) { mx = dx / d * Math.min(1, d); mz = dz / d * Math.min(1, d); }
  } else {
    if (!u.objetivo || !u.objetivo.vivo || (B.tick + u.id) % 10 === 0) u.objetivo = elegir(B, u);
    const o = u.objetivo;
    if (u.tipo === ARQUERO) {
      // nunca en primera línea: si un enemigo se le echa encima, recula; si no, dispara desde lejos
      const amenaza = masCercano(B, u, (v) => v.tipo !== ARQUERO, 4);
      if (amenaza) { const dx = u.x - amenaza.x, dz = u.z - amenaza.z, d = Math.hypot(dx, dz) || 1; mx = dx / d * 0.75; mz = dz / d * 0.75; cara = Math.atan2(-dx, -dz);
        if (d < 1.2 && u.cd <= 0) golpear(B, u, amenaza, 0.3); }
      else if (o) {
        const d = Math.sqrt(d2(u, o)); cara = Math.atan2(o.x - u.x, o.z - u.z);
        if (d <= alcance(u)) { if (u.cd <= 0) { disparar(B, u, o, d); u.cd = T.cad + B.rnd() * 0.4; u.atk = 0; } }
        else { mx = (o.x - u.x) / d; mz = (o.z - u.z) / d; }
      } else {
        // sin nadie a tiro: avanza despacio detrás de los suyos
        const e = masCercano(B, u, null); if (e) { const d = Math.sqrt(d2(u, e)); mx = (e.x - u.x) / d * 0.6; mz = (e.z - u.z) / d * 0.6; cara = Math.atan2(mx, mz); }
      }
    } else if (o) {
      const dx = o.x - u.x, dz = o.z - u.z, d = Math.hypot(dx, dz);
      cara = Math.atan2(dx, dz);
      if (d <= T.alcance) {
        if (u.tipo === CABALLO && u.impulso > 0.75) cargar(B, u, o);
        else if (u.cd <= 0) golpear(B, u, o);
      } else { mx = dx / d; mz = dz / d; }
    }
  }
  const v = T.vel * (u.tipo === CABALLO ? 0.45 + 0.55 * Math.max(0.35, u.impulso) : 1);
  u.x += mx * v * DT; u.z += mz * v * DT;
  u.mov = Math.hypot(mx, mz);
  // la caballería coge impulso al correr libre (unos 7 m) y lo pierde al chocar
  if (u.tipo === CABALLO) u.impulso = Math.min(1, u.impulso + (u.mov > 0.5 ? DT * T.vel / 7 : -DT * 0.3));
  if (cara !== null) u.a = angLerp(u.a, cara, 0.3);
  // empujones (los de la carga)
  if (u.vx || u.vz) { u.x += u.vx * DT; u.z += u.vz * DT; u.vx *= 0.82; u.vz *= 0.82; if (Math.abs(u.vx) + Math.abs(u.vz) < 0.05) u.vx = u.vz = 0; }
}
function angLerp(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }

function danar(B, v, dano, desde) {
  if (!v.vivo) return;
  let def = TROPAS[v.tipo].defensa;
  if (desde && v.tipo === ESCUDO) { // el pavés para más si el golpe viene de delante
    const dx = desde.x - v.x, dz = desde.z - v.z, dl = Math.hypot(dx, dz) || 1;
    if ((Math.sin(v.a) * dx + Math.cos(v.a) * dz) / dl > 0.4) def = Math.min(0.85, def + 0.15);
  }
  v.vida -= dano * (1 - def); v.golpe = 0;
  B.ev.push({ k: 'golpe', u: v.id, escudo: def > 0.6 });
  if (v.vida <= 0) { v.vivo = false; v.muerto = B.t; v.esc.vivos--; B.ev.push({ k: 'muere', u: v.id }); }
}
function golpear(B, u, v, k = 1) {
  const T = TROPAS[u.tipo];
  danar(B, v, T.ataque * k * (0.85 + B.rnd() * 0.3), u); u.cd = T.cad; u.atk = 0;
}
function cargar(B, u, o) {
  u.impulso = 0; u.atk = 0; u.cd = TROPAS[CABALLO].cad;
  if (o.tipo === ESCUDO) { // contra el pavés la carga se estrella: el caballo se queda aturdido
    danar(B, o, TROPAS[CABALLO].ataque * 0.6, u); u.aturdido = 1.0;
    const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz) || 1; u.vx = dx / d * 4; u.vz = dz / d * 4;
    B.ev.push({ k: 'paron', u: u.id }); return;
  }
  // arrolla: golpe fuerte al objetivo y a los que estén cerca, que salen despedidos
  B.ev.push({ k: 'carga_impacto', u: u.id });
  for (const v of B.u) {
    if (!v.vivo || v.team === u.team) continue;
    const dd = Math.sqrt(d2(v, o));
    if (dd > 1.6) continue;
    if (v.tipo === ESCUDO) { u.aturdido = 0.8; continue; }
    danar(B, v, TROPAS[CABALLO].ataque * (v === o ? 3.2 : 2.2) * (0.9 + B.rnd() * 0.2), u);
    const dx = v.x - u.x, dz = v.z - u.z, d = Math.hypot(dx, dz) || 1; v.vx = dx / d * 6; v.vz = dz / d * 6; v.aturdido = 0.5;
  }
}
function disparar(B, u, o, d) {
  const T = 0.5 + d / 22;
  const tx = o.x + (o.x - o.px) / DT * T * 0.8, tz = o.z + (o.z - o.pz) / DT * T * 0.8;
  B.flechas.push({ sx: u.x, sz: u.z, sy: altura(u.x, u.z) + 0.8, tx, tz, ty: altura(tx, tz) + 0.5, t: 0, T, o, de: u });
  B.ev.push({ k: 'dispara', u: u.id });
}
function flechas(B) {
  let w = 0;
  for (const f of B.flechas) {
    f.t += DT;
    if (f.t < f.T) { B.flechas[w++] = f; continue; }
    // cae donde apuntó: tumba al que esté ahí (el objetivo si no se ha movido mucho)
    let v = f.o && f.o.vivo && Math.hypot(f.o.x - f.tx, f.o.z - f.tz) < 1.3 ? f.o : null;
    if (!v) for (const c of B.u) if (c.vivo && c.team !== f.de.team && Math.hypot(c.x - f.tx, c.z - f.tz) < 0.7) { v = c; break; }
    if (v && B.rnd() < 0.85) danar(B, v, TROPAS[ARQUERO].ataque * (0.85 + B.rnd() * 0.3), f.de);
    else B.ev.push({ k: 'clavada', x: f.tx, z: f.tz, sx: f.sx, sz: f.sz });
  }
  B.flechas.length = w;
}
function separar(B) {
  const vivos = B.u.filter((u) => u.vivo);
  for (let i = 0; i < vivos.length; i++) {
    const a = vivos[i];
    for (let j = i + 1; j < vivos.length; j++) {
      const b = vivos[j], R = (a.tipo === CABALLO || b.tipo === CABALLO) ? 0.95 : 0.62;
      const dx = b.x - a.x, dz = b.z - a.z, dd = dx * dx + dz * dz;
      if (dd < R * R && dd > 1e-6) { const d = Math.sqrt(dd), p = (R - d) * 0.5 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; }
    }
    a.x = Math.max(-16, Math.min(16, a.x)); a.z = Math.max(-26, Math.min(26, a.z));
  }
}
export function contar(B, team) { const r = [0, 0, 0, 0]; for (const u of B.u) if (u.vivo && u.team === team) r[u.tipo]++; return r; }
function fin(B) {
  if (B.tick % 10) return;
  const yo = B.u.some((u) => u.vivo && u.team === YO), rv = B.u.some((u) => u.vivo && u.team === RIVAL);
  if (!rv) B.resultado = 'victoria'; else if (!yo) B.resultado = 'derrota';
  else if (B.t > 150) B.resultado = 'derrota';
}
export function estrellas(B) {
  const tot = B.u.filter((u) => u.team === YO).length, viv = B.u.filter((u) => u.team === YO && u.vivo).length;
  const p = viv / tot; return B.resultado !== 'victoria' ? 0 : p >= 0.6 ? 3 : p >= 0.3 ? 2 : 1;
}

// ------------------------------------------------------------------ niveles
// rival: tipo, columna, fila (0 delante), carga = segundo en que se lanza (null = solo se defiende)
const S = SOLDADO, A = ARQUERO, C = CABALLO, E = ESCUDO;
export const NIVELES = [
  { id: 1, titulo: 'La primera batalla', monedas: 8, tropas: [S, A],
    pista: 'Arqueros detrás, soldados delante. Lanza primero a tus arqueros y luego a los soldados.',
    rival: [{ tipo: S, c: 1, f: 0, carga: 8 }, { tipo: S, c: 3, f: 0, carga: 8 }, { tipo: A, c: 2, f: 2, carga: 1 }] },
  { id: 2, titulo: 'Lluvia de flechas', monedas: 10, tropas: [S, A, C],
    pista: 'Muchos arqueros… La caballería va directa a por ellos.',
    rival: [{ tipo: A, c: 0, f: 2, carga: 1 }, { tipo: A, c: 1, f: 2, carga: 1 }, { tipo: A, c: 3, f: 2, carga: 1 }, { tipo: A, c: 4, f: 2, carga: 1 }, { tipo: S, c: 2, f: 0, carga: 10 }] },
  { id: 3, titulo: '¡Que vienen los caballos!', monedas: 10, tropas: [S, A, C, E],
    pista: 'Su caballería carga a los 4 s. Los escuderos paran la carga en seco.',
    rival: [{ tipo: C, c: 0, f: 0, carga: 4 }, { tipo: C, c: 2, f: 0, carga: 4 }, { tipo: C, c: 4, f: 0, carga: 4 }, { tipo: S, c: 2, f: 1, carga: 9 }, { tipo: A, c: 2, f: 2, carga: 1 }] },
  { id: 4, titulo: 'El muro de escudos', monedas: 13, tropas: [S, A, C, E],
    pista: 'Las flechas casi no les hacen nada a los escuderos. Rodéalos: sus arqueros están detrás.',
    rival: [{ tipo: E, c: 1, f: 0, carga: null }, { tipo: E, c: 2, f: 0, carga: null }, { tipo: E, c: 3, f: 0, carga: null }, { tipo: A, c: 1, f: 2, carga: 1 }, { tipo: A, c: 3, f: 2, carga: 1 }, { tipo: S, c: 2, f: 1, carga: 14 }] },
  { id: 5, titulo: 'Pinza', monedas: 14, tropas: [S, A, C, E],
    pista: 'Te atacan por los dos lados a la vez. Mira su plan y decide qué lanzas primero.',
    rival: [{ tipo: C, c: 0, f: 1, carga: 3 }, { tipo: C, c: 4, f: 1, carga: 3 }, { tipo: S, c: 1, f: 0, carga: 7 }, { tipo: S, c: 3, f: 0, carga: 7 }, { tipo: A, c: 2, f: 2, carga: 1 }, { tipo: E, c: 2, f: 0, carga: 11 }] },
  { id: 6, titulo: 'El gran ejército', monedas: 21, tropas: [S, A, C, E],
    pista: 'Todo a la vez. Cada tropa tiene su enemigo: aprovéchalo.',
    rival: [{ tipo: E, c: 1, f: 0, carga: 12 }, { tipo: E, c: 3, f: 0, carga: 12 }, { tipo: S, c: 2, f: 0, carga: 6 }, { tipo: C, c: 0, f: 1, carga: 5 }, { tipo: C, c: 4, f: 1, carga: 9 },
      { tipo: A, c: 1, f: 2, carga: 1 }, { tipo: A, c: 3, f: 2, carga: 1 }, { tipo: S, c: 2, f: 1, carga: 15 }] },
];
