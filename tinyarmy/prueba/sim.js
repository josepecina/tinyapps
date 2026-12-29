// TinyArmy P8 · motor de batalla (sin gráficos: corre igual en el móvil y en node con los bots). Determinista, con rejilla: aguanta miles de muñecos.
export const DT = 1 / 30, YO = 0, RIVAL = 1;
export const ARQUERO = 0, GUERRERO = 1, ESCUDERO = 2, LANCERO = 3, CABALLO = 4, HONDERO = 5, ANTORCHA = 6, ESCALA = 7;
// daño que entra = ataque × (1 − defensa). Vida 100 y defensa 50 %: un ataque de 100 quita 50.
export const TROPAS = [
  { id: 'arquero', nombre: 'Arqueros', vida: 60, ataque: 15, defensa: .10, alcance: 13, vel: 1.95, cad: 1.8, muro: .35, coste: 6, n: 1, lejos: true, flechas: 14, prefiere: [LANCERO, GUERRERO, ANTORCHA], que: 'Disparan de lejos y se quedan sin flechas: en casa llenan el carcaj. De cerca son frágiles.' },
  { id: 'guerrero', nombre: 'Guerreros', vida: 110, ataque: 18, defensa: .30, alcance: 1.15, vel: 2.05, cad: 1.1, muro: 1, coste: 6, n: 1, prefiere: [LANCERO, ANTORCHA], que: 'Van delante y tapan a los arqueros. Pegan y aguantan bien, pero las flechas les hacen daño al acercarse.' },
  { id: 'escudero', nombre: 'Escuderos', vida: 130, ataque: 12, defensa: .50, alcance: 1.15, vel: 1.6, cad: 1.2, muro: .8, coste: 7, n: .85, prefiere: [CABALLO], que: 'Un muro andante: paran flechas y la embestida de los caballos.' },
  { id: 'lancero', nombre: 'Lanceros', vida: 90, ataque: 16, defensa: .20, alcance: 2.6, vel: 1.8, cad: 1.35, muro: .6, coste: 7, n: .9, prefiere: [CABALLO], que: 'Lanza larga: clavan a los caballos que vienen lanzados.' },
  { id: 'caballo', nombre: 'Caballería', vida: 150, ataque: 20, defensa: .25, alcance: 1.6, vel: 4.5, cad: 1.2, muro: .5, coste: 10, n: .55, prefiere: [ARQUERO, HONDERO, ANTORCHA], que: 'La primera embestida, lanzados, pega como 4 golpes y tumba a los de alrededor. Al volver a casa la recuperan.' },
  { id: 'hondero', nombre: 'Honderos', vida: 55, ataque: 9, defensa: .08, alcance: 17, vel: 2.05, cad: 1.6, muro: .3, coste: 6, n: 1, lejos: true, flechas: 18, prefiere: [ARQUERO, ANTORCHA], que: 'Llegan más lejos que nadie, pero hacen menos daño.' },
  { id: 'antorcha', nombre: 'Antorchas', vida: 80, ataque: 12, defensa: .15, alcance: 1.15, vel: 2.2, cad: 1.1, muro: 7, coste: 5, n: .7, prefiere: [], que: 'Queman puertas, murallas y parapetos.' },
  { id: 'escala', nombre: 'Escaladores', vida: 130, ataque: 4, defensa: .45, alcance: 1.15, vel: 2.0, cad: 1.4, muro: .15, coste: 7, n: .5, prefiere: [], que: 'Casi no pegan, pero aguantan mucho. Apoyan su escalera en la muralla y por ella sube todo tu ejército.' },
];
// lo que hay en el campo: cada cosa con UNA propiedad. cob = parte de las flechas que se fallan (de frente; por el lado no protege)
export const ELEM = {
  trinchera: { nombre: 'Muro de tierra', cob: .55, rx: 3.1, rz: 2.7, cols: 9, sep: .64, cabe: 27, hw: 2.95, hd: .8, que: 'Detrás, más de la mitad de las flechas se clavan en la tierra. Por el lado no protege.' },
  mantelete: { nombre: 'Parapeto', cob: .5, rx: 1.6, rz: 2.3, vida: 220, cols: 5, sep: .58, cabe: 15, hw: 1.35, hd: .42, que: 'Tapa las flechas a quien se pone detrás. Aguanta un tiempo y se rompe.' },
  colina: { nombre: 'Colina', rx: 3.4, rz: 3.4, cabe: 40, que: 'Desde arriba se dispara más lejos.' },
  brasero: { nombre: 'Brasero', rx: 3.4, rz: 3.4, cir: .95, cabe: 40, que: 'Dentro del círculo, las flechas salen ardiendo: 5 de daño más al clavarse y 3 cada segundo, durante 5 segundos. La lluvia lo apaga.' },
  barril: { nombre: 'Barril de brea', rx: .6, rz: .6, vida: 1, que: '¡No te pares cerca! Una flecha lo revienta y se lleva a todos los de alrededor.' },
  hierba: { nombre: 'Hierba alta', rx: 3.2, rz: 2.5, cir: .01, cabe: 34, que: 'Os esconde hasta que disparáis y, aun así, cuesta mucho acertaros. La primera flecha por sorpresa hace el doble.' },
  rio: { nombre: 'Río', rx: 99, rz: 1.8, que: 'Se cruza despacio. Quien lo cruza es un blanco fácil.' },
  tambor: { nombre: 'Tambor de guerra', rx: 4, rz: 4, cir: 1.2, cabe: 60, que: 'Dentro del círculo se dispara y se pega un tercio más rápido.' },
  cesta: { nombre: 'Cesta de flechas', rx: 3, rz: 3, cir: .95, cabe: 32, que: 'Dentro del círculo las flechas no se acaban nunca.' },
  jaula: { nombre: 'Prisioneros', rx: 2.8, rz: 2.8, que: 'Acércate y ábrela: los que están dentro se unen a ti.' },
  hoguera: { nombre: 'Hoguera', rx: 3.2, rz: 3.2, cir: 1.1, cabe: 40, que: 'Si no hay rivales cerca, junto al fuego os curáis y llenáis el carcaj sin volver a casa.' },
  caldero: { nombre: 'Caldero de veneno', rx: 3.2, rz: 3.2, cir: .95, cabe: 36, que: 'Dentro del círculo, las flechas llevan veneno: quita solo 1,5 por segundo, pero no se apaga nunca. En casa te curas un poco y sigue bajando.' },
  bandera: { nombre: 'Bandera', rx: 3.6, rz: 3.6, que: 'Quédate solo a su lado hasta llenar la barra.' },
};
export const CARCAJ = 14;
export function rng(s) { let a = s >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot;
export const lado = (t) => (t === YO ? 1 : -1);
export let ZM = 21, ZC = 26.5, ZB = 33; export const YM = 1.8; export const talla = (k = 1) => { const a = ZB / 33; ZB = 33 * k; ZM = ZB - 12; ZC = ZB - 6.5; return a; };          // P11: campos más largos (incursión).              // muralla, patio, fondo, altura de la pasarela
export const zRio = (e, x) => e.z + Math.sin(x * .27 + 1) * 1.1 + Math.sin(x * .11) * .7;
export function altura(N, x, z) {                               // el mismo suelo para el motor y para el dibujo
  let h = 0; if (N.pend) { const t = lim((z + 20) / 40, 0, 1), s = t * t * (3 - 2 * t); h += (N.pend > 0 ? s : 1 - s) * Math.abs(N.pend); }
  for (const e of N.elem) if (e.t === 'colina') { const q = e.r || 3.3, d = ((x - e.x) / q) ** 2 + ((z - e.z) / (e.rz || q)) ** 2; if (d < 5) h += (e.h || 1.7) * Math.exp(-d * d * .55); } else if (e.t === 'rio') { const d = Math.abs(z - zRio(e, x)) / 2.5; if (d < 1) h -= .55 * (1 - d * d); }
  return h;
}

// ---------------------------------------------------------------- crear
export function crear(N, mios, op = {}) { talla(N.largo || 1);
  const B = { N, t: 0, tick: 0, rnd: rng((op.semilla ?? N.semilla) | 0), u: [], esc: [], fl: [], clav: [], ev: [], el: N.elem.map((e, i) => ({ ...e, i, max: ELEM[e.t].vida || 0, vida: ELEM[e.t].vida || 0, roto: false, prog: 0 })), muro: [null, null],
    postura: ['atacar', 'atacar'], vivos: [0, 0], total: [0, 0], res: null, motivo: '', captura: [0, 0], ia: [{ prox: .5 }, { prox: 1.2 + (1 - N.h) * 2, n: 0 }], clima: N.clima || '', pilla: 0, alivio: op.alivio || 0, mej: op.mejoras || {}, punt: [op.punteria ?? .62, N.punt ?? .62], d: { sale: 0, vuelve: 0, el: {}, pos: {}, bum: 0, casa: 0, sinCob: 0, prim: -1, fuego: 0 } };
  const segs = Math.round((N.W * 2) / 4);
  for (const t of [YO, RIVAL]) { const nv = t === YO ? (N.muroYo ? Math.max(N.muroYo, op.muro || 1) : 0) : N.muroRival || 0; if (!nv) continue;
    const v = [0, 420, 800, 1400, 2200, 3200][Math.min(5, nv)];
    B.muro[t] = { team: t, nivel: nv, z: lado(t) * ZM, seg: Array.from({ length: segs }, (_, i) => { const x = -N.W + 2 + i * 4, puerta = Math.abs(x) < 1, m = v * (puerta ? 1.7 : 1); return { i, x, puerta, vida: m, max: m, roto: false, abierta: false }; }), esca: [], cerrado: true }; }
  const pon = (team, lista) => {                                // colocación con lógica: escudos delante, guerreros, lanceros, tiradores detrás, caballos a los lados
    const orden = { [ESCUDERO]: 0, [GUERRERO]: 1, [LANCERO]: 2, [ANTORCHA]: 3, [ESCALA]: 3.5, [ARQUERO]: 4, [HONDERO]: 5 }, cen = lista.filter((e) => e.tipo !== CABALLO).sort((a, b) => orden[a.tipo] - orden[b.tipo]), cab = lista.filter((e) => e.tipo === CABALLO);
    const maxN = Math.max(6, ...lista.map((e) => e.n)), an = Math.ceil(Math.sqrt(maxN * 1.9)) * .8 + 1.3, porFila = Math.max(1, Math.floor((N.W * 2 - (cab.length ? 7 : 1)) / an));
    let f0 = 0; for (const g of [cen.filter((e) => !TROPAS[e.tipo].lejos && !e.jefe), cen.filter((e) => TROPAS[e.tipo].lejos && !e.jefe), cen.filter((e) => e.jefe)]) { const nf = Math.ceil(g.length / porFila); g.forEach((e, i) => { const f = Math.floor(i / porFila), enF = Math.min(porFila, g.length - f * porFila), c = i % porFila; e.cx = (c - (enF - 1) / 2) * an; e.cz = f0 + f; e.fila = f0 + f; }); f0 += nf; }   // un arquero nunca va en primera línea si hay quien le tape
    cab.forEach((e, i) => { e.cx = (i % 2 ? -1 : 1) * (N.W - 2.2); e.cz = Math.floor(i / 2); });
    const L = lado(team), prof = 2.6 + Math.sqrt(maxN) * .22;
    lista.forEach((e, i) => { let cx = e.cx, cz = L * (N.sal || ZC - 2.2) + L * e.cz * prof, dir = [0, -L];
      if (N.modo === 'emboscada') { if (team === YO) { const a = (i / lista.length) * Math.PI * 2 + Math.PI / 4, r = lista.length > 1 ? 2.4 : 0; cx = Math.cos(a) * r; cz = Math.sin(a) * r; dir = [Math.cos(a), Math.sin(a)]; } else { const k = i % 4, s = Math.floor(i / 4) * 2.4 * (i % 8 < 4 ? 1 : -1); cx = [0 + s, 0 - s, N.W - 1.5, -N.W + 1.5][k]; cz = [-25, 25, s, -s][k]; dir = [[0, 1], [0, -1], [-1, 0], [1, 0]][k]; } }
      if (e.pos) { cx = e.pos.x; cz = e.pos.z; } const s = escuadron(B, team, e, cx, cz, dir); if (e.vela) { s.vela = true; s.ronda = e.ronda || null; s.estado = 'fuera'; s.post = 'aguantar'; s.hold = { x: cx, z: cz, e: null }; if (e.ronda) s.orden = { ...e.ronda[0], e: null }; } });
  };
  pon(RIVAL, N.rival.map((e) => ({ ...e }))); pon(YO, mios.map((e) => ({ ...e }))); colocaMuro(B, YO); colocaMuro(B, RIVAL);
  B.total = [...B.vivos]; B.oculta = N.oleadas ? N.oleadas.length : 0; return B;
}
function escuadron(B, team, e, x, z, dir) {
  const T = TROPAS[e.tipo], s = { id: B.esc.length, team, tipo: e.tipo, n0: e.n, vivos: e.n, u: [], estado: e.muro && B.muro[team] ? 'muro' : 'casa', orden: null, casa: { x, z }, dir, B, fx: dir[0], fz: dir[1], ax: x, az: z, dx: x, dz: z, obj: null, post: 'atacar', fijo: null, cx: x, cz: z, enCasa: 9, vet: !!e.vet, nv: e.nv || 0, bats: e.bats, extra: !!e.extra, jefe: e.jefe || 0, flanco: 0, hold: null, solo: false, sale: e.sale || 0, idx: e.idx ?? -1, lento: 0, en: null, base: 0, libre: !!e.libre, sigilo: false };
  for (let k = 0; k < e.n; k++) { const j = e.jefe || 0, mj = team === YO && B.mej[e.tipo] || null, bat = e.bats?.[k] || 0, rg = rango(bat), vida = T.vida * (j ? 2.6 * j : 1) * (e.k || 1) * (mj ? 1 + .03 * (mj.vida || 0) : 1), es = mj?.esp || 0;
    s.u.push({ id: B.u.length, team, tipo: e.tipo, s, k, r: k, x, z, px: x, pz: z, y: 0, a: Math.atan2(dir[0], dir[1]), vida, max: vida, vivo: true, muerto: -1, cd: B.rnd() * T.cad, fl: T.flechas || 0, atk: 9, golpe: 9, tensa: 0, mov: 0, dentro: !!B.muro[team], imp: 0, carga: e.tipo === CABALLO, atur: 0, vx: 0, vz: 0, obj: null, cob: 0, cobEl: null, fuego: false, oculto: false, tambor: false, lento: false, quema: 0, oro: false, salida: 0, esc: j ? 1.14 : 1, casco: ![ARQUERO, HONDERO, ESCALA].includes(e.tipo), ven: 0, tocado: false, bat, deVet: bat > 0, rango: rg, jefe: j, quieto: 0, sx: 0, sz: 0, hits: 0, fza: (mj ? 1 + .03 * (mj.arma || 0) : 1) * [1, 1, 1.10, 1.20][rg], pies: mj ? 1 + .02 * (mj.botas || 0) : 1, defx: (mj ? .010 * (mj.traje || 0) + .005 * (mj.bajo || 0) : 0) + DEFR[rg], esp: es, firme: 0 }); B.u.push(s.u[k]); }
  rangos(s); for (const u of s.u) { const p = sitio(s, u, x, z, dir[0], dir[1]); u.x = u.px = p[0]; u.z = u.pz = p[1]; }
  B.esc.push(s); B.vivos[team] += e.n; return s;
}
// la guardia: 3 batallas vivo = curtido · 6 = veterano · 10 = leyenda. Mismo tamaño que los demás: cambian el tono de la ropa y el aro del suelo
const DEFR = [0, .08, .12, .18];          // P11 (Jose): un veterano no «vive más», pelea mejor: defensa y ataque
export const rango = (b) => (b >= 10 ? 3 : b >= 6 ? 2 : b >= 3 ? 1 : 0);
function rangos(s) { let r = 0; for (const u of s.u) if (u.vivo) u.r = r++; }
function sitio(s, u, ax, az, fx, fz) {
  if (s.clava && u.hx !== undefined) return [u.hx, u.hz];          // Defender = quietos JUSTO donde están (antes daban un pasito atrás)
  const E = s.en && !s.en.roto && ELEM[s.en.t]; if (E && E.cir) {                                   // tambor, brasero, hierba…: ocupan TODO el círculo, en espiral desde el centro
    const k = u.r + s.base, q = Math.sqrt(E.cir * E.cir + (k + .5) * .2), a = k * 2.39996 + s.en.i, W = s.B.N.W - .7, kz = E.rz / E.rx; return [lim(s.en.x + Math.cos(a) * q, -W, W), lim(s.en.z + Math.sin(a) * q * kz, -ZB + .5, ZB - .5)]; }
  if (E && E.cols) {                                  // detrás de algo: filas apretadas y ordenadas; si no caben, siguen detrás
    const r = u.r + s.base, f = Math.floor(r / E.cols), tot = s.lleno || s.vivos, n = Math.min(E.cols, Math.max(1, tot - f * E.cols)), c = (r % E.cols) - (n - 1) / 2, W = s.B.N.W - .7; return [lim(s.en.x + c * E.sep, -W, W), lim(az + s.enl * f * .66, -ZB + .5, ZB - .5)]; }
  const sep = s.tipo === CABALLO ? 1.25 : .76, col = Math.max(1, Math.ceil(Math.sqrt(s.vivos * (TROPAS[s.tipo].lejos ? 2.4 : 1.7)))), f = Math.floor(u.r / col), n = Math.min(col, s.vivos - f * col), c = (u.r % col) - (n - 1) / 2 + (f % 2 && n === col ? .18 : 0), nf = Math.ceil(s.vivos / col), b = (f - (nf - 1) / 2) * sep * .95;
  let x = ax + fz * c * sep - fx * b, z = az - fx * c * sep - fz * b; const G = s.B; if (G) { const W = G.N.W - .7; x = lim(x, -W, W); z = lim(z, -ZB + .5, ZB - .5); for (const e of G.el) { const r = solido(e); if (!r) continue; if (ELEM[e.t].hw) { const E = ELEM[e.t]; if (Math.abs(x - e.x) < E.hw + .05 && Math.abs(z - e.z) < E.hd + .2) z = e.z + (Math.sign(z - e.z) || 1) * (E.hd + .2); continue; } const dx = x - e.x, dz = z - e.z, d = hyp(dx, dz), q = e.t === 'barril' && !(s.orden && hyp(s.orden.x - e.x, s.orden.z - e.z) < 3) ? 3.3 : r + .4; if (d < q) { x = e.x + (dx || .1) / (d || .1) * q; z = e.z + dz / (d || .1) * q; } } for (const m of G.muro) if (m && Math.abs(z - m.z) < .8) z = m.z + (Math.sign(z - m.z) || 1) * .8; }
  return [x, z];
}
export const filasMuro = (nv) => Math.min(5, nv);
export function cabenMuro(N, nv) { return Math.floor((N.W - 2.7) / .66) * 2 * filasMuro(nv); }
function colocaMuro(B, team) {                                  // sobre la muralla, simétricos a la puerta: uno a cada lado; el que sobra se parte en dos
  const m = B.muro[team]; if (!m) return; const L = lado(team), S = B.esc.filter((s) => s.team === team && s.estado === 'muro' && s.vivos), filas = filasMuro(m.nivel), cols = Math.floor((B.N.W - 2.7) / .66), pos = [0, 0];
  S.forEach((s, i) => { const parte = S.length % 2 && i === S.length - 1; s.u.filter((u) => u.vivo).forEach((u, k) => { const l = parte ? k % 2 : i % 2, n = pos[l]++; if (n >= cols * filas) { u.y = 0; return; }
    const c = n % cols, f = Math.floor(n / cols); u.x = u.px = (l ? 1 : -1) * (2.75 + c * .66); u.z = u.pz = m.z + L * (.52 + f * .5); u.y = YM; u.dentro = false; }); s.cz = m.z; s.cx = 0; });
}

// ---------------------------------------------------------------- órdenes (jugador e IA usan las mismas)
export function salir(B, s, punto) {
  if (!s.vivos || B.res || s.estado === 'espera') return false; const casa = s.estado === 'casa', muro = s.estado === 'muro';
  if (muro) { for (const u of s.u) { u.y = 0; u.dentro = true; u.z = B.muro[s.team].z + lado(s.team) * 1.6; } s.enCasa = 0; }
  if (casa && s.enCasa > 3) for (const u of s.u) u.oro = !!TROPAS[u.tipo].lejos;                                           // descansados: la primera flecha, de oro (doble)
  s.clava = false; s.vela = false; s.orden = punto ? { x: lim(punto.x, -B.N.W + 1, B.N.W - 1), z: lim(punto.z, -ZB + 2, ZB - 2), e: punto.e || null } : null; s.solo = false; s.hold = null; s.aMuro = false; s.luego = null; s.fijo = punto?.s || null; s.sgFijo = punto?.sg || null; if (punto) s.post = punto.s || punto.sg ? 'atacar' : 'ir'; else if (!s.post || s.post === 'retirada' || s.post === 'ir') s.post = 'atacar'; if (punto?.s || punto?.sg) s.orden = null; if (s.team === YO) { const d = B.d; d.sale++; if (d.prim < 0) d.prim = B.t; if (punto?.e) d.el[punto.e.t] = (d.el[punto.e.t] || 0) + 1; }
  if (casa || muro) { s.ax = lim(s.casa.x, -B.N.W + 2, B.N.W - 2); s.az = B.muro[s.team] ? lado(s.team) * (ZM - 2.6) : s.casa.z + s.dir[1] * 1.5; if (B.muro[s.team]) s.ax *= .6; for (const u of s.u) u.salida = B.t + (casa ? Math.floor(u.r / 4) * .16 : 0); }
  s.estado = 'fuera'; s.piensa = 0; s.huyo = B.t; B.ev.push({ k: 'sale', s: s.id }); return true;
}
export function volver(B, s) { if (!s.vivos || B.res || s.estado !== 'fuera') return false; s.estado = 'vuelve'; s.clava = false; s.vela = false; s.orden = null; s.obj = null; s.en = null; s.aMuro = false; s.luego = null; s.fijo = null; if (s.team === YO) B.d.vuelve++; B.ev.push({ k: 'vuelve', s: s.id }); return true; }
export function subir(B, s) {                                                                     // a la muralla (desde casa o desde el campo): entran por la puerta y suben
  const m = B.muro[s.team]; if (!m || !s.vivos || B.res || s.estado === 'muro' || !TROPAS[s.tipo].lejos) return false; let n = s.vivos; for (const o of B.esc) if (o !== s && o.team === s.team && (o.estado === 'muro' || o.aMuro)) n += o.vivos; if (n > cabenMuro(B.N, m.nivel)) return false;
  if (s.estado === 'fuera') volver(B, s); s.estado = 'vuelve'; s.solo = false; s.aMuro = true; B.d.el.muro = 1; return true; }
function junta(B, team, S) {                                                                         // reagrupar: un solo bloque; escudos y espadas delante, arqueros detrás, caballos a los lados
  if (!S.length) return; for (const s of S) { s.luego = { orden: s.orden, post: s.post === 'reagrupar' ? 'atacar' : s.post, t: B.t + 7, g: S }; s.post = 'reagrupar'; } let x = 0, z = 0, n = 0; for (const s of S) { x += s.cx * s.vivos; z += s.cz * s.vivos; n += s.vivos; } x /= n; z /= n; const L = lado(team), W = B.N.W; let rx = 0, rz = 0, m = 0; for (const e of B.esc) if (e.team !== team && e.vivos && e.estado !== 'casa' && e.estado !== 'espera') { rx += e.cx * e.vivos; rz += e.cz * e.vivos; m += e.vivos; }
  const haciaZ = B.N.modo === 'emboscada' && m ? Math.sign(z - rz / m) || L : L, orden = { [ESCUDERO]: 0, [GUERRERO]: 1, [LANCERO]: 2, [ANTORCHA]: 3 }, cab = S.filter((s) => s.tipo === CABALLO), del = S.filter((s) => !TROPAS[s.tipo].lejos && s.tipo !== CABALLO).sort((a, b) => orden[a.tipo] - orden[b.tipo] || a.cx - b.cx), det = S.filter((s) => TROPAS[s.tipo].lejos).sort((a, b) => a.cx - b.cx), gr = Math.max(...S.map((s) => s.vivos)), an = Math.ceil(Math.sqrt(gr * 2.4)) * .82 + .5, por = Math.max(1, Math.min(4, Math.floor((W * 2 - 6) / an))); let f0 = 0, ancho = 0;
  for (const g of [del, det]) { g.forEach((s, i) => { const f = Math.floor(i / por), en = Math.min(por, g.length - f * por); s.orden = { x: ((i % por) - (en - 1) / 2) * an, z: (f0 + f) * 2.5, e: null }; ancho = Math.max(ancho, Math.abs(s.orden.x) + an / 2); }); f0 += Math.ceil(g.length / por); }
  cab.forEach((s, i) => (s.orden = { x: (i % 2 ? -1 : 1) * (ancho + 1.8), z: 1, e: null })); if (cab.length) ancho += 3; const cx = lim(x, -W + ancho + .5, Math.max(-W + ancho + .5, W - ancho - .5)), cz = z - haciaZ * (f0 - 1) * 1.25; for (const s of S) { s.orden.x = lim(s.orden.x + (ancho > W - 1 ? 0 : cx), -W + 1.5, W - 1.5); s.orden.z = lim(cz + haciaZ * s.orden.z, -ZB + 3, ZB - 3); s.hold = null; s.flanco = 0; s.piensa = 0; } }
export function tocar(B, id, punto) { const s = B.esc[id]; if (!s) return null; if (punto) return salir(B, s, punto) ? 'va' : null; if (s.estado === 'fuera') return volver(B, s) ? 'vuelve' : null; return salir(B, s) ? 'sale' : null; }
// ÓRDENES: 'atacar' | 'aguantar' | 'flancos' | 'reagrupar' | 'retirada' | null (libres: no van a por nadie, pero si les atacan se defienden). ids = escuadrones marcados
export function mandar(B, ids, p) {
  const S = ids.map((i) => B.esc[i]).filter((s) => s && s.vivos && s.estado !== 'espera'); if (!S.length || B.res) return 0; if (S[0].team === YO && p) B.d.pos[p] = (B.d.pos[p] || 0) + 1;
  if (p === 'retirada') { for (const s of S) { s.post = 'retirada'; s.solo = false; volver(B, s); } return S.length; }
  if (p === 'reagrupar') { for (const s of S) { s.clava = false; if (s.estado === 'vuelve') s.estado = 'fuera'; } junta(B, S[0].team, S.filter((s) => s.estado === 'fuera')); return S.length; }
  for (const s of S) { s.luego = null; s.fijo = null; s.sgFijo = null; s.piensa = 0; s.clava = false; s.vela = false; if (s.estado === 'vuelve' && p && !s.aMuro) { s.estado = 'fuera'; s.solo = false; }
    if (p === 'atacar' || p === 'flancos') { s.post = p; s.flanco = 0; if (s.estado === 'casa' || s.estado === 'muro') salir(B, s); s.orden = null; s.hold = null; s.post = p; s.flanco = p === 'flancos' ? (s.cx < -.1 ? -1 : s.cx > .1 ? 1 : s.id % 2 ? 1 : -1) : 0; }
    else { s.post = p; s.flanco = 0; if (p === 'aguantar' && s.estado === 'casa' && B.muro[s.team] && TROPAS[s.tipo].lejos && subir(B, s)) { s.post = p; continue; } if (s.estado === 'fuera') { s.hold = { x: s.cx, z: s.cz, e: s.en }; s.orden = null; if (!s.en) { s.clava = true; for (const u of s.u) { u.hx = u.x; u.hz = u.z; } } } } }
  return S.length; }
export function postura(B, p, team = YO) {                                                          // la usan los bots: para todo el ejército a la vez
  if (team === YO) B.d.pos[p] = (B.d.pos[p] || 0) + 1; B.postura[team] = p; const S = B.esc.filter((s) => s.team === team && s.vivos); if (p === 'reagrupar') return junta(B, team, S.filter((s) => s.estado === 'fuera'));
  for (const s of S) { s.post = p; s.luego = null; s.hold = p === 'aguantar' && s.estado === 'fuera' && !s.orden ? { x: s.cx, z: s.cz, e: s.en } : null; s.flanco = p === 'flancos' ? (s.casa.x < -.1 ? -1 : s.casa.x > .1 ? 1 : s.id % 2 ? 1 : -1) : 0; if (p !== 'aguantar') s.orden = null; s.piensa = 0; } }
export function reagrupables(B, team = YO) { const m = {}; for (const s of B.esc) if (s.team === team && s.vivos && !s.jefe && s.vivos <= s.n0 * .55) (m[s.tipo + (s.estado === 'muro' ? 'm' : '')] ||= []).push(s); return Object.values(m).filter((l) => l.length > 1); }
export function reagrupar(B, team = YO) { let n = 0; for (const l of reagrupables(B, team)) { l.sort((a, b) => b.vivos - a.vivos); let d = l[0]; for (const s of l.slice(1)) { if (d.vivos + s.vivos > Math.max(d.n0, s.n0) * 1.05) { d = s; continue; } for (const u of s.u) if (u.vivo) { u.s = d; d.u.push(u); d.vivos++; } s.u = s.u.filter((u) => !u.vivo); s.vivos = 0; s.unido = d.id; n++; } l.forEach(rangos); } if (n) B.ev.push({ k: 'junta' }); return n; }
function seUnen(B) {                                                                              // los rezagados se meten solos en el escuadrón de al lado si hay hueco
  for (const s of B.esc) { if (!s.vivos || s.jefe || s.estado === 'muro' || s.estado === 'espera' || s.vivos > s.n0 * .5) continue; let d = null, bd = s.vivos < 5 ? 260 : 49; for (const o of B.esc) { if (o === s || o.team !== s.team || o.tipo !== s.tipo || !o.vivos || o.jefe || o.estado !== s.estado || (o.vivos < s.vivos) || o.vivos + s.vivos > Math.max(o.n0, s.n0, 5)) continue; const q = (o.cx - s.cx) ** 2 + (o.cz - s.cz) ** 2; if (q < bd) { bd = q; d = o; } } if (!d) continue;
    for (const u of s.u) if (u.vivo) { u.s = d; d.u.push(u); d.vivos++; } s.u = s.u.filter((u) => !u.vivo); s.vivos = 0; s.unido = d.id; rangos(d); B.ev.push({ k: 'junta', s: d.id, team: s.team }); } }
function ocupa(B) {                                                                               // quién está en cada sitio y cuántos: varios escuadrones comparten el mismo parapeto sin pisarse
  for (const e of B.el) { let n = 0; const l = []; for (const s of B.esc) if (s.vivos && s.en === e && s.estado === 'fuera') l.push(s); l.sort((a, b) => a.team - b.team || (a.llega || 0) - (b.llega || 0)); let t = -1; for (const s of l) { if (s.team !== t) { t = s.team; n = 0; } s.base = n; n += s.vivos; } for (const s of l) s.lleno = l.reduce((a, o) => a + (o.team === s.team ? o.vivos : 0), 0); e.den = [0, 0]; }
  for (const u of B.V) if (u.vivo && u.zona) u.zona.den[u.team]++; }

// ---------------------------------------------------------------- un paso
export function paso(B) {
  if (B.res) { B.tras = (B.tras || 0) + DT; for (const u of B.u) { u.px = u.x; u.pz = u.z; u.mov = 0; u.atk += DT; u.golpe += DT; } flechas(B); return; }
  B.tick++; B.t += DT; const V = B.V = []; if (B.tick % 10 === 1) B.cz = [YO, RIVAL].map((t) => { let z = 0, n = 0; for (const s of B.esc) if (s.team === t && s.vivos && s.estado !== 'espera') { z += s.cz * s.vivos; n += s.vivos; } return n ? z / n : null; }); for (const u of B.u) { u.px = u.x; u.pz = u.z; if (u.vivo) V.push(u); }
  rejilla(B, V); puertas(B); if (B.tick % 20 === 0) seUnen(B); if (B.tick % 6 === 1) ocupa(B); if (B.N.oleadas) oleadas(B); dirige(B, RIVAL, B.N.h);
  for (const s of B.esc) if (s.vivos) cerebro(B, s);
  for (const u of V) if (u.vivo) mueve(B, u);
  separa(B, V); flechas(B); elementos(B); fin(B);
}
function oleadas(B) { const O = B.N.oleadas; for (const s of B.esc) if (s.team === RIVAL && s.estado === 'casa' && !s.fuera1) { const k = s.idx; if (B.t >= (O[k] ?? 0)) { s.fuera1 = true; salir(B, s); if (B.oculta > O.length - k - 1) { B.oculta = O.length - k - 1; B.ev.push({ k: 'oleada', n: k + 1, de: O.length }); } } } }
const CEL = 2;
function rejilla(B, V) { const W = B.gw = Math.ceil((B.N.W * 2 + 12) / CEL), H = B.gh = Math.ceil((ZB * 2 + 8) / CEL); const h = B.gh_ || (B.gh_ = new Int32Array(W * H)); h.fill(-1); const n = B.gn || (B.gn = new Int32Array(B.u.length + 400)); for (const u of V) { const c = celda(B, u.x, u.z); n[u.id] = h[c]; h[c] = u.id; } }
const celda = (B, x, z) => lim(((x + B.N.W + 6) / CEL) | 0, 0, B.gw - 1) + lim(((z + ZB + 4) / CEL) | 0, 0, B.gh - 1) * B.gw;
function cerca(B, x, z, r, f) { const x0 = lim(((x - r + B.N.W + 6) / CEL) | 0, 0, B.gw - 1), x1 = lim(((x + r + B.N.W + 6) / CEL) | 0, 0, B.gw - 1), z0 = lim(((z - r + ZB + 4) / CEL) | 0, 0, B.gh - 1), z1 = lim(((z + r + ZB + 4) / CEL) | 0, 0, B.gh - 1), rr = r * r; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) for (let k = B.gh_[i + j * B.gw]; k >= 0; k = B.gn[k]) { const u = B.u[k], d = (u.x - x) ** 2 + (u.z - z) ** 2; if (u.vivo && d <= rr) f(u, d); } }
const roto = (m) => !m || m.seg.some((s) => s.roto), abierto = (m) => roto(m) || m.esca.length > 0;
// la puerta es de verdad: se abre si pasan los suyos; si llegan más rivales que amigos quedan fuera, se cierra (y quien se queda fuera, se queda)
function puertas(B) { for (const m of B.muro) { if (!m) continue; m.cerrado = !m.seg.some((g) => g.roto); if ((B.tick + m.team) % 5) continue; const L = lado(m.team); for (const g of m.seg) if (g.puerta && !g.roto) { let pasan = 0, fuera = 0, malos = 0; cerca(B, g.x, m.z - L * 1.5, 6.5, (u) => { const de = (u.z - m.z) * L > 0, dx = Math.abs(u.x - g.x), dz = Math.abs(u.z - m.z); if (u.team === m.team) { if (u.y > 1) return; if (!de) fuera++; if (dx < 2.4 && dz < 2.6 && u.s.estado !== 'casa' && (u.mov > .1 || g.abierta) && (de ? u.s.estado === 'fuera' : u.s.estado === 'vuelve' || u.s.estado === 'fuera')) pasan++; } else if (!de && u.y < 1 && dz < 5) malos++; }); const cierra = malos > 0 && malos >= Math.max(2, fuera * .8); g.abierta = pasan > 0 && !cierra; } } }
// ¿hay una muralla entera entre los dos? (quien está arriba ve a los dos lados)
const tapia = (B, u, v, mano = false) => { if ((u.y > 1) || (v.y > 1)) return false; for (const m of B.muro) if (m && m.cerrado) { if ((u.z > m.z) === (v.z > m.z)) continue; if (mano && m.seg.some((g) => g.puerta && g.abierta && Math.abs(u.x - g.x) < 1.6)) continue; return true; } return false; };
export const alcance = (B, u, v) => { const T = TROPAS[u.tipo]; if (!T.lejos) return T.alcance + (u.tipo === LANCERO ? .035 * (u.esp || 0) : 0); return T.alcance * (1 + .005 * (u.esp || 0)) * (u.s.post === 'aguantar' && u.firme > .8 ? 1.12 : u.s.estado === 'casa' ? .8 : 1) * lim(1 + .06 * (u.y + altB(B, u.x, u.z) - (v ? (v.y || 0) + altB(B, v.x, v.z) : 0)), .82, 1.4) * (B.clima === 'niebla' ? .72 : 1); };
const altB = (B, x, z) => (B.N.plano ? 0 : altura(B.N, x, z));
function apuntable(B, u, v) { if (!v.vivo || v.s.estado === 'espera') return false; if (tapia(B, u, v)) return false; if (v.oculto && (v.x - u.x) ** 2 + (v.z - u.z) ** 2 > 56) return false; return true; }
const tapado = (e) => e.estado === 'fuera' && e.u.every((u) => !u.vivo || u.oculto);
const visible = (B, s, e) => e.vivos && !(tapado(e) && (e.cx - s.cx) ** 2 + (e.cz - s.cz) ** 2 > 60) && e.team !== s.team && e.estado !== 'espera' && !(B.muro[e.team] && !abierto(B.muro[e.team]) && (e.estado === 'casa')) && !(B.N.oleadas && e.estado === 'casa');

// ---------- el escuadrón decide adónde va (cada 0,3 s)
function cerebro(B, s) {
  const T = TROPAS[s.tipo], L = lado(s.team), W = B.N.W; if ((B.tick + s.id * 3) % 3 === 0) { let x = 0, z = 0, n = 0; for (const u of s.u) if (u.vivo) { x += u.x; z += u.z; n++; } if (n) { s.cx = x / n; s.cz = z / n; } }
  if (s.estado === 'casa') { s.enCasa += DT; if ((B.tick + s.id) % 12 === 0) s.asedio = B.esc.some((e) => e.team !== s.team && e.vivos && e.estado === 'fuera' && hyp(e.cx - s.casa.x, e.cz - s.casa.z) < 14) && (!B.muro[s.team] || abierto(B.muro[s.team])); if (s.asedio && s.team === RIVAL && !B.N.oleadas) { salir(B, s); return; } s.ax = s.casa.x; s.az = s.casa.z; if (s.solo && s.enCasa > 1 && s.u.every((u) => !u.vivo || (u.fl >= (T.flechas || 0) && u.vida > u.max * .8))) salir(B, s, s.vuelta); return; }
  if (s.vela) return vela(B, s);
  if (s.estado === 'muro') { if (s.team === RIVAL && (B.tick + s.id) % 30 === 0 && roto(B.muro[s.team]) && B.vivos[s.team] === B.esc.reduce((a, o) => a + (o.team === s.team && o.estado === 'muro' ? o.vivos : 0), 0)) { salir(B, s, { x: 0, z: B.muro[s.team].z + L * 3 }); s.post = 'atacar'; s.orden = null; } return; }          // los últimos de la muralla bajan: nadie se queda esperando arriba para siempre
  if (s.estado === 'vuelve') { s.ax = s.casa.x; s.az = s.casa.z; s.fx = s.dir[0]; s.fz = s.dir[1]; if (s.u.every((u) => !u.vivo || (hyp(u.x - s.casa.x, u.z - s.casa.z) < 4.2 + Math.sqrt(s.n0) * .6 && (u.dentro || !B.muro[s.team])))) { if (s.aMuro) { s.aMuro = false; s.estado = 'muro'; for (const u of s.u) { u.sx = u.sz = 0; } colocaMuro(B, s.team); B.ev.push({ k: 'arriba', s: s.id }); return; } s.estado = 'casa'; s.enCasa = 0; B.ev.push({ k: 'encasa', s: s.id }); } return; }
  s.piensa = (s.piensa || 0) - DT;
  if (s.luego && (B.t > s.luego.t || ((B.tick + s.id) % 10 === 0 && s.luego.g.every((o) => !o.vivos || o.estado !== 'fuera' || !o.orden || !o.luego || hyp(o.cx - o.orden.x, o.cz - o.orden.z) < 1.5)))) { const g = s.luego.g.filter((o) => o.vivos && o.luego && o.estado === 'fuera'); let mx = 0, mz = 0, k = 0; for (const o of g) if (o.luego.orden) { mx += o.luego.orden.x; mz += o.luego.orden.z; k++; } for (const o of g) { const l = o.luego; o.luego = null; o.post = l.post; o.piensa = 0; o.hold = l.post === 'aguantar' || !l.post ? { x: o.cx, z: o.cz, e: null } : null; o.orden = l.orden ? (l.orden.e ? l.orden : { x: lim(mx / k + (o.cx - s.cx), -B.N.W + 1.5, B.N.W - 1.5), z: lim(mz / k + (o.cz - s.cz), -ZB + 3, ZB - 3), e: null }) : null; } }      // ya están juntos: siguen con lo que hacían
  if (s.piensa <= 0) { s.piensa = .3 + (s.id % 5) * .02; const enAntes = s.en; let en = null;
    if (!s.jefe && !B.N.sinCasa && B.t - (s.huyo || 0) > 7 && s.vivos && B.N.tiempo - B.t > 20) {      // los que se ven perdidos se vuelven solos a casa (no todos: hay que estar pendiente)
      let am = 0, en_ = 0, cab = 0, tapa = 0; cerca(B, s.cx, s.cz, 8, (u) => { if (u.team === s.team) { am++; if (!TROPAS[u.tipo].lejos) tapa++; } else { en_++; if (u.tipo === CABALLO) cab++; } }); let v = 0; for (const u of s.u) if (u.vivo) v += u.vida / u.max;
      const mal = v < s.n0 * .42 && en_ > am * 2.2, caza = T.lejos && cab > 2 && !tapa; if ((mal || caza) && s.team === YO && (s.id * 7 + (B.N.semilla | 0)) % 3) { if (volver(B, s)) { s.solo = true; s.vuelta = null; s.huyo = B.t; B.ev.push({ k: 'huye', s: s.id, caza }); return; } } s.huyo = Math.max(s.huyo || 0, B.t - 6.2); }
    if (T.lejos && !s.jefe) { let f = 0; for (const u of s.u) if (u.vivo) f += u.fl; if (f < s.vivos * .6 && !B.N.sinCasa) { s.vuelta = s.orden; if (volver(B, s)) { s.solo = true; B.ev.push({ k: 'sinflechas', s: s.id }); return; } } }
    let best = null, bd = 1e9; for (const e of B.esc) { if (!visible(B, s, e)) continue; let d = hyp(e.cx - s.ax, e.cz - s.az); if (T.prefiere.includes(e.tipo)) d *= .72; if (e.estado === 'muro' && !T.lejos) d += B.muro[e.team].esca.length ? 4 : 25; if (e.vela) d += 6; if (e === s.obj) d *= .85; if (e === s.fijo) d = -1; if (d < bd) { bd = d; best = e; } } s.obj = best; if (s.fijo && !s.fijo.vivos) s.fijo = null;
    const pica = !T.lejos && s.pega?.vivo && B.t - s.pegaT < 2.5 && hyp(s.pega.x - s.cx, s.pega.z - s.cz) < (s.post === 'aguantar' ? 9 : 14) && s.pega.y < 1 && !tapia(B, s.u.find((u) => u.vivo) || s.pega, s.pega) ? s.pega : null;          // si les tiran, van a por quien les tira aunque estuvieran parados
    let dx = s.ax, dz = s.az; const muroR = B.muro[1 - s.team], R = T.alcance * (B.clima === 'niebla' ? .72 : 1) * .86;
    const bz = B.el.find((e) => e.t === 'bandera');
    if (s.orden) { dx = s.orden.x; dz = s.orden.z; en = s.orden.e && !s.orden.e.roto ? s.orden.e : null; if (T.lejos || en || s.post === 'reagrupar' ? false : best && hyp(best.cx - dx, best.cz - dz) < 6) { dx = best.cx; dz = best.cz; } else if (pica && !s.marcha) { dx = pica.x; dz = pica.z; } }
    else if (s.post === 'aguantar' || !s.post || s.aguanta) { if (!s.hold) s.hold = { x: lim(s.casa.x, -W + 2, W - 2), z: B.N.modo === 'emboscada' ? s.casa.z + s.dir[1] * 2 : L * (ZM - 5 - (T.lejos ? 0 : 3)) }; dx = s.hold.x; dz = s.hold.z; en = s.hold.e && !s.hold.e.roto ? s.hold.e : null; if (!T.lejos && best && hyp(best.cx - dx, best.cz - dz) < (s.post === 'aguantar' ? 7 : 9)) { dx = best.cx; dz = best.cz; s.clava = false; } else if (pica) { dx = pica.x; dz = pica.z; s.clava = false; } }
    else if (best && !(s.sgFijo && !s.sgFijo.roto && muroR)) {
      const d = hyp(best.cx - s.ax, best.cz - s.az) || 1;
      if (T.lejos) { const hidden = best.u.some((u) => u.vivo && u.oculto) ? 6.5 : R * (s.team === YO && best.estado !== 'muro' ? .86 : 1);
        if (s.flanco && Math.abs(best.cx) < W - 4) { const fx = s.flanco * (W - 1.8); if (Math.abs(s.ax - fx) > 2 && Math.abs(best.cz - s.az) > 5) { dx = fx; dz = s.az - Math.sign(s.az - best.cz) * 2; } else { dx = fx; dz = best.cz + Math.sign(s.az - best.cz || L) * 2.5; } }
        else if (d > hidden) { dx = best.cx + (s.ax - best.cx) / d * hidden * .96; dz = best.cz + (s.az - best.cz) / d * hidden * .96; dx = dx * .35 + s.ax * .65; }
        if (s.busca) { let bq = 1e9, q = null; for (const e of B.el) { const p = puesto(e, s, best); if (!p) continue; const dt = hyp(p.x - best.cx, p.z - best.cz), da = hyp(p.x - dx, p.z - dz); if (dt > R * 1.08 || dt < 4 || da > 11) continue; if (B.esc.some((o) => o !== s && o.team === s.team && o.vivos && o.estado === 'fuera' && hyp(o.dx - p.x, o.dz - p.z) < 2)) continue; const c = da - p.v; if (c < bq) { bq = c; q = p; } } if (q) { dx = q.x; dz = q.z; en = q.e; } }
      } else if (s.tipo === ESCALA && muroR && muroR.cerrado) { const sg = objEscala(B, s, muroR); dx = sg; dz = muroR.z - lado(1 - s.team) * 1.05; }
      else { dx = best.cx; dz = best.estado === 'muro' ? muroR.z + lado(best.team) * 2.2 : best.cz; }
    } else if (s.tipo === ESCALA && muroR && muroR.cerrado) { dx = objEscala(B, s, muroR); dz = muroR.z - lado(1 - s.team) * 1.05; }
    else if (bz) { dx = bz.x + ((s.id % 3) - 1) * 1.6; dz = bz.z + L * .8; }
    else if (muroR || s.sgFijo) { const sg = objMuro(B, s, muroR); dx = T.lejos ? s.ax * .7 + sg.x * .3 : sg.x; dz = muroR.z - lado(1 - s.team) * (T.lejos ? R * .7 : 1.1); s.sg = sg; }
    else { const e = B.esc.find((e) => e.team !== s.team && e.vivos && e.estado !== 'espera'); if (e && !B.N.oleadas && tapado(e)) { dx = e.casa.x; dz = e.casa.z + L * R * .8; } else if (e && !B.N.oleadas) { dx = e.cx; dz = e.cz + (T.lejos ? Math.sign(s.az - e.cz) * R * .8 : 0); } }
    if (bz && T.lejos && !s.orden && s.team === RIVAL && B.captura[YO] > 25 && s.id % 2) { dx = bz.x + 1; dz = bz.z - 1; }
    if (en !== enAntes) s.llega = B.t; s.en = en; if (en) { s.enl = Math.sign(dz - en.z) || L; s.sigilo = en.t === 'hierba' && !(best && hyp(best.cx - s.cx, best.cz - s.cz) < 8.5) && s.u.every((u) => !u.vivo || u.golpe > 2); } else { s.sigilo = false; s.base = 0; s.lleno = 0; }
    if (!s.orden && !en) for (const o of B.esc) if (o !== s && o.team === s.team && o.vivos && o.estado === 'fuera' && T.lejos) { const ex = dx - o.dx, ez = dz - o.dz; if (Math.abs(ex) < 3.2 && Math.abs(ez) < 2.2) dx += (ex || (s.id > o.id ? .5 : -.5)) > 0 ? 1.1 : -1.1; }
    s.dx = lim(dx, -W + 1.4, W - 1.4); s.dz = lim(dz, -ZB + 2, ZB - 2);
    if (best) { const d = hyp(best.cx - s.cx, best.cz - s.cz) || 1; s.qx = (best.cx - s.cx) / d; s.qz = (best.cz - s.cz) / d; } else { s.qx = s.dir[0]; s.qz = s.dir[1]; }
  }
  // el ancla avanza hacia su sitio sin dejar atrás a la gente
  const ex = s.dx - s.ax, ez = s.dz - s.az, d = hyp(ex, ez), le = hyp(s.cx - s.ax, s.cz - s.az); s.marcha = d > .4;
  if (d > .05) { const v = Math.min(d, T.vel * DT * (le > 4.5 ? .25 : le > 2.4 ? .7 : 1.08)); s.ax += ex / d * v; s.az += ez / d * v; }
  const g = s.qx !== undefined ? .08 : 0; s.fx += (s.qx - s.fx) * g || 0; s.fz += (s.qz - s.fz) * g || 0; const fl = hyp(s.fx, s.fz) || 1; s.fx /= fl; s.fz /= fl;
}
// los que aún no te han visto (incursión): descansan o hacen la ronda. Te ven a 9 m de frente y a 4,5 por la espalda; si caen sobre uno, los de alrededor se despiertan
function vela(B, s) { s.piensa = 0; const T = TROPAS[s.tipo]; if (s.ronda) { const p = s.ronda[s.ri || 0], ex = p.x - s.ax, ez = p.z - s.az, d = hyp(ex, ez); s.marcha = d > .4; if (d > .3) { const v = Math.min(d, T.vel * .55 * DT); s.ax += ex / d * v; s.az += ez / d * v; s.fx += (ex / d - s.fx) * .06; s.fz += (ez / d - s.fz) * .06; const l = hyp(s.fx, s.fz) || 1; s.fx /= l; s.fz /= l; } else if ((s.para = (s.para || 0) + DT) > 2.2) { s.para = 0; s.ri = ((s.ri || 0) + 1) % s.ronda.length; } } else s.marcha = false;
  if ((B.tick + s.id) % 6) return; let ve = false; for (const e of B.esc) if (e.team !== s.team && e.vivos && e.estado !== 'espera') { const dx = e.cx - s.cx, dz = e.cz - s.cz, d = hyp(dx, dz); if (d < 4.5 || (d < 9.5 && !tapado(e) && (dx * s.fx + dz * s.fz) / d > .1)) { ve = true; break; } } if (ve || (s.pega && B.t - s.pegaT < 1)) despierta(B, s); }
function despierta(B, s) { if (!s.vela) return; s.vela = false; s.ronda = null; s.orden = null; s.hold = null; s.post = 'atacar'; s.piensa = .25; B.ev.push({ k: 'alerta', s: s.id }); for (const o of B.esc) if (o !== s && o.vela && o.team === s.team && o.vivos && hyp(o.cx - s.cx, o.cz - s.cz) < 8.5) despierta(B, o); }
// dónde apoya su escalera: lejos de la puerta y de otras escaleras
function objEscala(B, s, m) { if (s.lx === undefined) { const W = B.N.W; let b = 0, bd = 1e9; for (let x = -W + 3; x <= W - 3; x += 1) { if (Math.abs(x) < 3.2) continue; let c = Math.abs(x - s.ax); for (const o of B.esc) if (o !== s && o.tipo === ESCALA && o.team === s.team && o.vivos && o.lx !== undefined && Math.abs(o.lx - x) < 3) c += 40; if (c < bd) { bd = c; b = x; } } s.lx = b; } return s.lx; }
export function puesto(e, s, obj) {                             // dónde se coloca un escuadrón para aprovechar algo del campo (v = cuánto vale)
  if (e.roto) return null; const l = obj ? Math.sign(e.z - obj.cz) || lado(s.team) : lado(s.team);
  const c = e.t === 'colina' && Math.min(1, ((e.r || 3.3) / 3.3)); switch (e.t) { case 'trinchera': return { x: e.x, z: e.z + l * 1.3, v: 7, e }; case 'mantelete': return { x: e.x, z: e.z + l * .95, v: 5, e }; case 'colina': return { x: e.x, z: e.z, v: 6 * c, e }; case 'brasero': return { x: e.x, z: e.z, v: 6, e }; case 'tambor': return { x: e.x, z: e.z, v: 5, e }; case 'hierba': return { x: e.x, z: e.z, v: 3, e }; case 'cesta': case 'hoguera': return { x: e.x, z: e.z, v: 2, e }; case 'caldero': return { x: e.x, z: e.z, v: 6, e }; default: return null; }
}
function objMuro(B, s, m) { if (s.sgFijo && !s.sgFijo.roto) return s.sgFijo; const vivos = m.seg.filter((g) => !g.roto); const roto = m.seg.filter((g) => g.roto).sort((a, b) => Math.abs(a.x - s.ax) - Math.abs(b.x - s.ax))[0]; if (roto) return roto; if (s.tipo === ANTORCHA) { const c = vivos.filter((g) => B.V.some((u) => u.team === m.team && u.y > 1 && Math.abs(u.x - g.x) < 2)); if (c.length && s.id % 2) return c.sort((a, b) => Math.abs(a.x - s.ax) - Math.abs(b.x - s.ax))[0]; } return vivos.find((g) => g.puerta) || vivos[0]; }

// ---------- cada muñeco
function ruta(B, u, tx, tz) {                                   // rodea las murallas por la puerta o por el boquete más cercano (nunca se atascan)
  for (const m of B.muro) { if (!m) continue; const a = u.z - m.z, b = tz - m.z; if (a * b >= 0 || Math.abs(b) < .2 || u.sube) continue;
    let bp = null, bd = 1e9; if (m.team !== u.team) for (const e of m.esca) { const d = Math.abs(u.x - e.x) + Math.abs(tx - e.x) * .6; if (d < bd) { bd = d; bp = e; } } for (const g of m.seg) if (g.roto || (g.puerta && (m.team === u.team || g.abierta))) { const d = Math.abs(u.x - g.x) + Math.abs(tx - g.x) * .6; if (d < bd) { bd = d; bp = g; } } if (!bp) return [tx, m.z + Math.sign(a) * 1.0, true];
    const an = bp.puerta ? .95 : bp.esca ? .22 : 1.4, px = lim(u.x, bp.x - an, bp.x + an); if (Math.abs(u.x - px) > .12 && Math.abs(a) < 1.3) return [px, m.z + Math.sign(a) * 1.15, false]; if (Math.abs(u.x - px) > .12) return [px, m.z + Math.sign(a) * 1.05, false]; return [px, m.z - Math.sign(a) * 1.4, false]; }
  for (const e of B.el) { const E = ELEM[e.t], w = E.hw; if (!w || e.roto) continue; const a = u.z - e.z, b = tz - e.z; if (a * b >= 0 || Math.abs(a) > 4) continue; const xi = u.x + (tx - u.x) * a / (a - b); if (Math.abs(xi - e.x) > w + .25 && Math.abs(u.x - e.x) > w + .25) continue; const la = Math.abs(u.x - e.x) < .3 ? (tx >= e.x ? 1 : -1) : u.x >= e.x ? 1 : -1, wx = e.x + la * (w + .55); return Math.abs(u.x - e.x) < w + .25 ? [wx, e.z + Math.sign(a) * Math.max(E.hd + .25, Math.min(Math.abs(a), E.hd + .9)), false] : [wx, e.z - Math.sign(a) * (E.hd + .5), false]; }
  return [tx, tz, false];
}
function mueve(B, u) {
  const T = TROPAS[u.tipo], s = u.s, L = lado(u.team), m = B.muro[u.team]; u.atk += DT; u.golpe += DT; u.cd -= DT * (u.tambor ? 1.34 : 1); if (u.quema > 0) { u.quema -= DT; dana(B, u, 3 * DT, null, 'quema', true); if (!u.vivo) return; } if (u.ven) { if (u.ven > 1) u.max = Math.max(1, u.max - 1.5 * DT); dana(B, u, 1.5 * DT, null, 'veneno', true); if (!u.vivo) return; }
  if (u.vx || u.vz) { u.x += u.vx * DT; u.z += u.vz * DT; u.vx *= .84; u.vz *= .84; if (Math.abs(u.vx) + Math.abs(u.vz) < .05) u.vx = u.vz = 0; }
  if (u.atur > 0) { u.atur -= DT; u.mov = 0; borde(B, u); return; }
  if ((B.tick + u.id) % 9 === 0) efectos(B, u);
  let gx = null, gz = null, cara = null, vel = T.vel * u.pies * (u.lento ? .45 : 1) * (B.N.lento || 1);
  if (s.estado === 'muro') { u.mov = 0; if (T.lejos) { u.fl = Math.min(T.flechas, u.fl + .5 * DT); const c = B.N.modo !== 'x' && u.cd <= 0 && encima(B, u); if (c) { u.cd = T.cad * .8; u.atk = 0; u.a = Math.atan2(c.x - u.x, c.z - u.z); dana(B, c, T.ataque * .55, u); return; } dispara(B, u); } return; }
  if (B.muro[1 - u.team] && escala(B, u, B.muro[1 - u.team])) return;
  const enCasa = s.estado === 'casa', p = sitio(s, u, s.ax, s.az, s.fx, s.fz), dp = hyp(p[0] - u.x, p[1] - u.z);
  if (enCasa) { if ((dp < 1.6 || hyp(u.x - s.casa.x, u.z - s.casa.z) < 4 + Math.sqrt(s.n0) * .6) && !s.asedio) { if (u.fl < (T.flechas || 0)) u.fl = Math.min(T.flechas, u.fl + T.flechas / 3.2 * DT); if (u.vida < u.max && !u.jefe && u.golpe > 2) { u.vida = Math.min(u.max, u.vida + u.max * .11 * DT); if (u.vida >= u.max && u.hits) u.hits--; if ((B.tick + u.id * 7) % 28 === 0) B.ev.push({ k: 'cura', u: u.id }); } if (u.tipo === CABALLO && s.enCasa > 1.5) u.carga = true; } }
  if (T.lejos) {
    let pelea = false; const am = u.jefe ? null : melee(B, u, 1.5, true);                                                  // si se les echan encima, se defienden como pueden
    if (am) { pelea = true; cara = Math.atan2(am.x - u.x, am.z - u.z); if (u.cd <= 0) { u.cd = T.cad * .8; u.atk = 0; u.tensa = 0; dana(B, am, T.ataque * .55, u); } }
    if (!pelea) { const manda = s.estado === 'fuera' && s.orden && s.marcha, quieto = dp < (s.marcha ? .5 : 1.5) || (s.estado === 'fuera' && !s.marcha);
      if (s.estado !== 'vuelve' && !s.sigilo && !(manda && dp > .3) && dp < 3.2 && u.fl > 0 && dispara(B, u)) { cara = u.a; if (dp > .5 && !s.marcha && u.tensa < .1) { gx = p[0]; gz = p[1]; } }
      else if (u.fl <= 0 && !enCasa && s.estado === 'fuera') { const f = recoge(B, u); if (f) { gx = f.x; gz = f.z; if (hyp(f.x - u.x, f.z - u.z) < .5) { f.fuera = true; u.fl += 2; u.rec = null; B.ev.push({ k: 'recoge', u: u.id }); } } }
      else if ((!quieto || dp > .35) && !(enCasa && dp < .9)) { gx = p[0]; gz = p[1]; } }
  } else {
    if (!u.obj || !u.obj.vivo || (B.tick + u.id) % 8 === 0) u.obj = s.sigilo ? null : s.estado === 'vuelve' || s.post === 'reagrupar' ? melee(B, u, 1.6) : melee(B, u, s.orden && s.marcha ? 2.2 : u.tipo === CABALLO ? 9 : 5.5);
    const o = u.obj; if (o && o.vivo) { const d = hyp(o.x - u.x, o.z - u.z); cara = Math.atan2(o.x - u.x, o.z - u.z);
      if (d <= alcance(B, u) && u.tipo !== ESCALA || d < .9) { if (u.tipo === CABALLO && u.carga && u.imp > .6) embiste(B, u, o); else if (u.cd <= 0) { u.cd = T.cad * (.9 + B.rnd() * .2) * (u.tipo === GUERRERO ? 1 - .012 * (u.esp || 0) : 1); u.atk = 0; dana(B, o, T.ataque * (.85 + B.rnd() * .3) * (u.jefe ? 1.5 : 1) * u.fza, u); } }
      else if (s.estado !== 'vuelve') { gx = o.x; gz = o.z; } }
    else if (s.estado === 'fuera' && !s.obj && s.sg && !s.sg.roto && B.muro[1 - u.team]) { const mr = B.muro[1 - u.team], tx = lim(u.x, s.sg.x - 1.7, s.sg.x + 1.7), tz = mr.z - lado(mr.team) * 1.0; if (Math.abs(u.z - tz) < 1.1 && Math.abs(u.x - s.sg.x) < 2.2) { cara = Math.atan2(0, mr.z - u.z); if (u.cd <= 0) { u.cd = T.cad; u.atk = 0; danaMuro(B, mr, s.sg, T.ataque * T.muro, u.tipo === ANTORCHA); } } else { gx = tx + (u.r % 3 - 1) * .4; gz = tz; } }
    else { const par = u.tipo === ANTORCHA && B.el.find((e) => e.t === 'mantelete' && !e.roto && hyp(e.x - u.x, e.z - u.z) < 6); if (par) { gx = par.x; gz = par.z; if (hyp(par.x - u.x, par.z - u.z) < 1.5) { gx = null; cara = Math.atan2(par.x - u.x, par.z - u.z); if (u.cd <= 0) { u.cd = T.cad; u.atk = 0; danaElem(B, par, 60); } } } else if (dp > .35) { gx = p[0]; gz = p[1]; } }
    if (gx === null && s.estado === 'vuelve' && dp > .35) { gx = p[0]; gz = p[1]; }
  }
  if (s.estado === 'fuera' && B.t < u.salida) gx = null;
  let mx = 0, mz = 0; if (u.quieto > .8) { u.rodea = .7; u.quieto = .3; u.rl = -(u.rl || 1); } if (gx !== null) { const r = ruta(B, u, gx, gz); let ex = r[0] - u.x, ez = r[1] - u.z, d = hyp(ex, ez); if (d > .08) { ex /= d; ez /= d; for (const e of B.el) { if (ELEM[e.t].hw) continue; const rr = e.t === 'barril' && !e.roto ? (u.team === RIVAL && B.N.h < .35 || s.orden && hyp(s.orden.x - e.x, s.orden.z - e.z) < 3 ? .5 : 2.4) : solido(e); if (!rr) continue; const ox = e.x - u.x, oz = e.z - u.z, dd = hyp(ox, oz); if (dd < rr + .9 && ox * ex + oz * ez > 0) { const l = ex * oz - ez * ox > 0 ? -1 : 1; ex += -oz / dd * l * -.9; ez += ox / dd * l * -.9; const q = hyp(ex, ez) || 1; ex /= q; ez /= q; } } if (u.rodea > 0) { u.rodea -= DT; const q = ex; ex = ex * .3 - ez * u.rl; ez = ez * .3 + q * u.rl; } const k = Math.min(1, d / .35); mx = ex * k; mz = ez * k; } }
  if (u.tipo === CABALLO) { vel *= .4 + .6 * u.imp; u.imp = lim(u.imp + (hyp(mx, mz) > .6 ? DT / 1.1 : -DT * 2.5), 0, 1); }
  u.sx += (mx * vel - u.sx) * .3; u.sz += (mz * vel - u.sz) * .3; const n0x = u.x, n0z = u.z; u.x += u.sx * DT; u.z += u.sz * DT; borde(B, u); u.mov = hyp(u.sx, u.sz) / T.vel; if (u.mov < .04) u.mov = 0; u.firme = u.mov ? 0 : u.firme + DT;
  if (u.mov > .15) { if (gx !== null) cara = Math.atan2(u.sx, u.sz); if (gx !== null && hyp(u.x - n0x, u.z - n0z) < .15 * vel * DT) { u.quieto += DT; u.atasco = (u.atasco || 0) + DT; if (u.atasco > B.pilla) { B.pilla = u.atasco; B.quien = u; } } else { u.quieto = Math.max(0, u.quieto - DT * 3); u.atasco = Math.max(0, (u.atasco || 0) - DT * 2); } } else u.quieto = u.atasco = 0;
  if (cara === null && gx === null) cara = Math.atan2(s.fx, s.fz); if (cara !== null) u.a = giro(u.a, cara, .22);
  if (m) { const de = (u.z - m.z) * L > 0; if (de !== u.dentro) u.dentro = de; }
}
// escaleras: el escalador llega al pie, la apoya y sube; por ella suben también los demás. Arriba, limpian la pasarela antes de bajar al patio
const encima = (B, u) => { let b = null, bd = 1.7; if (!(B.tick + u.id & 3)) for (const v of B.V) if (v.sube && v.vivo && v.team !== u.team) { const d = hyp(v.x - u.x, v.z - u.z); if (d < bd) { bd = d; b = v; } } return b; };
function escala(B, u, m) { const L = lado(m.team), T = TROPAS[u.tipo], s = u.s;
  if (u.sube) { u.y = YM; let o = u.obj?.vivo && u.obj.y > 1 && u.obj.team !== u.team ? u.obj : null; if (!o || (B.tick + u.id) % 10 === 0) { let bd = 9; o = null; for (const v of B.V) if (v.vivo && v.team === m.team && v.y > 1) { const d = Math.abs(v.x - u.x) + Math.abs(v.z - u.z) * .5; if (d < bd) { bd = d; o = v; } } u.obj = o; } if (!o || s.estado === 'vuelve') { u.sube = false; u.y = 0; u.z = u.pz = m.z + L * 1.0; return false; }
    const dx = o.x - u.x, dz = o.z - u.z, d = hyp(dx, dz); u.a = giro(u.a, Math.atan2(dx, dz), .3); if (d < 1.15) { u.mov = 0; u.sx = u.sz = 0; if (u.cd <= 0) { u.cd = T.cad; u.atk = 0; dana(B, o, T.ataque * (T.lejos ? .55 : 1) * u.fza, u); } } else { const v = T.vel * .6 * DT; let nx = u.x + dx / d * v; for (const w of B.V) if (w !== u && w.sube && Math.abs(w.x - nx) < .42 && Math.abs(w.z - u.z) < .4 && (w.x - u.x) * dx > 0) nx = u.x; u.mov = nx === u.x ? 0 : .6; u.x = nx; u.z = lim(u.z + dz / d * v, m.z + (L > 0 ? .3 : -2.6), m.z + (L > 0 ? 2.6 : -.3)); } return true; }
  u.y = 0; const dz = u.z - m.z; if (Math.abs(dz) > 1.6 || !m.cerrado) return false;
  if (u.tipo === ESCALA && s.estado === 'fuera' && dz * L < 0 && Math.abs(u.x - (s.lx ?? 99)) < 1.1 && !m.esca.some((e) => Math.abs(e.x - s.lx) < 1)) { u.pone = (u.pone || 0) + DT; u.mov = 0; if (u.pone > 1.1) { m.esca.push({ x: s.lx, vida: 190 * (1 + .04 * (u.esp || 0)), max: 190 * (1 + .04 * (u.esp || 0)), team: u.team, esca: true, t: B.t }); B.ev.push({ k: 'escala', x: s.lx, team: m.team }); } return u.pone < 1.1; }
  for (const e of m.esca) if (Math.abs(u.x - e.x) < .6) { u.y = Math.max(0, YM * (1 - Math.max(0, Math.abs(dz) - .25) / 1.0)); u.lento = u.y > .1; if (u.y > 1.2) { const hay = B.V.some((v) => v.vivo && v.team === m.team && v.y > 1); if (hay && s.estado !== 'vuelve') { u.sube = true; u.z = m.z + L * .4; return true; } } return false; } return false; }
const giro = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
const solido = (e) => (e.roto ? 0 : e.t === 'jaula' ? 1.35 : e.t === 'brasero' ? .6 : e.t === 'barril' ? .5 : e.t === 'tambor' ? .8 : e.t === 'cesta' ? .55 : e.t === 'hoguera' || e.t === 'caldero' ? .6 : ELEM[e.t].hw ? .55 : 0);
function borde(B, u) {
  const W = B.N.W; u.x = lim(u.x, -W + .4, W - .4); u.z = lim(u.z, -ZB, ZB);
  for (const e of B.el) { const r = solido(e); if (!r) continue; const E = ELEM[e.t]; if (E.hw) { const ax = u.x - e.x, az = u.z - e.z, pz = u.pz - e.z; if (Math.abs(ax) < E.hw && (Math.abs(az) < E.hd || (az * pz < 0 && Math.abs(pz) < 2))) { if (Math.abs(u.px - e.x) >= E.hw - .02) u.x = e.x + (Math.sign(u.px - e.x) || 1) * E.hw; else u.z = e.z + (Math.sign(pz) || Math.sign(az) || 1) * E.hd; } continue; } const dx = u.x - e.x, dz = u.z - e.z, d = hyp(dx, dz); if (d < r + .25) { const k = (r + .25) / (d || .01); u.x = e.x + dx * k; u.z = e.z + dz * k; } }
  for (const m of B.muro) { if (!m || u.y > 1) continue; const g = m.seg[lim(Math.floor((u.x + W) / 4), 0, m.seg.length - 1)], pasa = g.roto || (g.puerta && g.abierta && Math.abs(u.x - g.x) < 1.15) || (m.team !== u.team && m.esca.some((e) => Math.abs(u.x - e.x) < .6)); if (g.puerta && !g.roto && !g.abierta && m.team === u.team && Math.abs(u.z - m.z) < 1.6) u.quieto = u.atasco = 0; if (pasa) { if (g.puerta && !m.esca.some((e) => Math.abs(u.x - e.x) < .6) && Math.abs(u.z - m.z) < .5) u.x = lim(u.x, g.x - 1.05, g.x + 1.05); continue; } const a = u.pz - m.z, b = u.z - m.z, lad = Math.sign(a) || lado(m.team); if (a * b < 0 || Math.abs(b) < .55) u.z = m.z + lad * .55; }
}
function efectos(B, u) {
  u.cob = 0; u.cobEl = null; u.zona = null; u.fuego = u.oculto = u.tambor = u.lento = u.cesta = u.toxico = false; if (u.y > 1 && !u.sube && B.muro[u.team]) { u.cob = .38 + .06 * B.muro[u.team].nivel; }
  for (const e of B.el) { if (e.roto) continue; const E = ELEM[e.t]; const dx = Math.abs(u.x - e.x), dz = Math.abs(u.z - (e.t === 'rio' ? zRio(e, u.x) : e.z)); const k = e.t === 'colina' ? (e.r || 3.3) / 3.3 : 1; if (dx > E.rx * k || dz > E.rz * k || (e.t !== 'rio' && !E.cob && dx * dx / (E.rx * E.rx * k * k) + dz * dz / (E.rz * E.rz * k * k) > 1.05)) continue; if (u.s.en === e && E.cabe && u.r + u.s.base >= E.cabe) continue; if (E.cob && B.cz[1 - u.team] !== null && (u.z - e.z) * (B.cz[1 - u.team] - e.z) > 0) continue; if (e.t !== 'rio' && e.t !== 'barril' && e.t !== 'jaula' && e.t !== 'bandera') u.zona = e;          // el que ya no cabe o está por el lado malo, ni se beneficia ni se marca
    if (E.cob) { if (E.cob > u.cob) { u.cob = E.cob; u.cobEl = e; } } else if (e.t === 'brasero') { u.fuego = true; } else if (e.t === 'caldero') u.toxico = e.fuerte ? 2 : 1; else if (e.t === 'hoguera') { if (!e.malos?.[u.team]) { if (u.vida < u.max) u.vida = Math.min(u.max, u.vida + u.max * .022); if (TROPAS[u.tipo].flechas) u.fl = Math.min(TROPAS[u.tipo].flechas, u.fl + .8); if ((B.tick + u.id) % 27 < 9 && u.vida < u.max) B.ev.push({ k: 'cura', u: u.id }); } } else if (e.t === 'hierba') u.oculto = u.atk > 2.5; else if (e.t === 'tambor') u.tambor = true; else if (e.t === 'rio') u.lento = true; else if (e.t === 'cesta' && TROPAS[u.tipo].flechas) u.fl = Math.min(TROPAS[u.tipo].flechas, u.fl + 1.2); }
}
function melee(B, u, r, soloCac = false) { let b = null, bd = 1e9; const P = TROPAS[u.tipo].prefiere; cerca(B, u.x, u.z, r, (v, d) => { if (v.team === u.team || v.s.estado === 'espera' || v.y > 1 || tapia(B, u, v, true)) return; if (soloCac && TROPAS[v.tipo].lejos && !v.jefe && d > 1.2) return; if (v.tipo === ESCUDERO && d < 4) d *= .5; else if (P.includes(v.tipo)) d *= .5; if (d < bd) { bd = d; b = v; } }); return b; }
function recoge(B, u) { if (u.rec && !u.rec.fuera) return u.rec; if ((B.tick + u.id) % 12) return null; let b = null, bd = 60; for (const f of B.clav) if (!f.fuera && !f.cogida) { const d = (f.x - u.x) ** 2 + (f.z - u.z) ** 2; if (d < bd) { bd = d; b = f; } } if (b) { b.cogida = true; u.rec = b; } return b; }

// ---------- disparar: se apunta al que esté más a mano del escuadrón objetivo (los de delante hacen de escudo)
function buscaBlanco(B, u) {
  let b = null, bd = 1e9; const prueba = (e) => { for (let i = 0; i < 4; i++) { const v = e.u[(B.rnd() * e.u.length) | 0]; if (!v || !apuntable(B, u, v)) continue; const d = hyp(v.x - u.x, v.z - u.z); if (d < bd && d <= alcance(B, u, v)) { bd = d; b = v; } } };
  if (u.s.obj && u.s.obj.vivos) prueba(u.s.obj); if (b) return b; const R = TROPAS[u.tipo].alcance * 1.4 + 3;
  for (const e of B.esc) if (e.team !== u.team && e.vivos && e !== u.s.obj && hyp(e.cx - u.x, e.cz - u.z) < R) prueba(e); return b;
}
function dispara(B, u) {
  const T = TROPAS[u.tipo]; if (u.fl < 1) { u.tensa = 0; return false; } if (!u.obj || !u.obj.vivo || (B.tick + u.id) % 14 === 0 || !apuntable(B, u, u.obj)) { u.obj = buscaBlanco(B, u); }
  let o = u.obj, el = null, seg = null, mr = B.muro[1 - u.team];
  if (o && hyp(o.x - u.x, o.z - u.z) > alcance(B, u, o) * 1.03) o = u.obj = null;
  if (!o && mr && !roto(mr) && !(u.dentro && !roto(B.muro[u.team])) && (u.z - mr.z) * lado(mr.team) < 0) { const g = mr.seg.find((g) => g.puerta); if (hyp(g.x - u.x, mr.z - u.z) < T.alcance * 1.1) { seg = g; } }
  if (!o && !seg) { u.tensa = Math.max(0, u.tensa - DT * 3); if (u.cd < T.cad * .5) u.cd = T.cad * .5; return false; }
  if (o && u.cd < .5) for (const e of B.el) if (e.t === 'barril' && !e.roto && hyp(e.x - u.x, e.z - u.z) < T.alcance) { let n = 0; cerca(B, e.x, e.z, 2.6, (v) => { n += v.team === u.team ? -2 : 1; }); if (n >= 2) { el = e; break; } }
  const t = el || o || { x: seg.x + (u.id % 5 - 2) * .4, z: mr.z }; u.a = giro(u.a, Math.atan2(t.x - u.x, t.z - u.z), .25); u.tensa = lim(1 - u.cd / (T.cad * .62), 0, 1);
  if (u.cd > 0) return true;
  u.cd = T.cad * (.88 + B.rnd() * .24); u.atk = 0; u.tensa = 0; if (!u.jefe) u.fl--;
  const y0 = altB(B, u.x, u.z) + u.y + .75 * u.esc, d = hyp(t.x - u.x, t.z - u.z); if (u.zona?.t === 'hierba' && u.oculto && B.t > 1) u.oro = true; const f = { x0: u.x, y0, z0: u.z, x1: t.x, z1: t.z, y1: 0, t: 0, T: (.3 + d / 21) * (u.tambor ? .76 : 1), arco: .4 + d * .16, v: null, ok: false, dano: T.ataque * 1.25 * u.fza * (.85 + B.rnd() * .3) * (u.oro ? 2 : 1) * (u.jefe ? 1.5 : 1), fuego: u.fuego, ven: u.toxico, oro: u.oro, team: u.team, de: u, piedra: u.tipo === HONDERO, gr: 1, el: null, seg: null, mr }; u.oro = false;
  if (el) { f.el = el; f.y1 = altB(B, el.x, el.z) + .5; }
  else if (o) {
    let p = (B.punt[u.team] + (u.jefe ? .18 : 0) + (u.y > 1 ? .06 : 0) + (o.y > 1 ? .10 : 0)) * (1 - .022 * Math.max(0, d - 5)); if (o.mov > .3) p *= .82; if (u.s.post === 'aguantar' && u.firme > 1) p *= 1.35; else if (u.firme > 3) p *= 1.12; if (o.zona?.t === 'hierba') p *= .55; if (o.lento) p *= 1.25; if (B.clima === 'viento') p *= 1 - .038 * Math.max(0, d - 4); else if (B.clima === 'lluvia') p *= .94;
    let c = o.cob; if (o.y > 1 && B.muro[o.team] && (u.z - B.muro[o.team].z) * lado(o.team) > 0) c = 0; if (o.cobEl && Math.abs(t.z - u.z) < Math.abs(t.x - u.x) * .85) c = 0; else if (o.cobEl && (o.z - o.cobEl.z) * (u.z - o.cobEl.z) > 0) c = 0;                 // por el flanco no protege
    if (d < 3) c *= .3; f.v = o; const r = B.rnd(); if (r < p * (1 - c)) f.ok = true; else { if (r < p && o.cobEl) { f.tapa = o.cobEl; } const a = B.rnd() * 6.28, q = .5 + B.rnd() * (1 + d * .06); f.x1 += Math.cos(a) * q; f.z1 += Math.sin(a) * q; if (B.clima === 'viento') f.x1 += (B.N.vx || 1) * (.5 + d * .09); }
    if (B.clima === 'viento') f.aire = (B.N.vx || 1) * d * .055;
    f.y1 = altB(B, f.x1, f.z1) + (f.ok ? (o.y || 0) + .55 * o.esc : 0);
    if (f.tapa) { f.x1 = f.tapa.x + (B.rnd() - .5) * 2.2; f.z1 = f.tapa.z + Math.sign(u.z - f.tapa.z) * (f.tapa.t === 'trinchera' ? .5 : .14); f.y1 = altB(B, f.x1, f.z1) + .35 + B.rnd() * .7 * (f.tapa.t === 'trinchera' ? .3 : 1); } else if (!f.ok && o.y > 1 && B.muro[o.team]) { f.y1 = .6 + B.rnd() * 1.3; f.z1 = B.muro[o.team].z - lado(o.team) * .45; f.pared = true; }
  } else { f.seg = seg; f.x1 += (B.rnd() - .5) * 1.2; f.z1 = mr.z - lado(mr.team) * .25; f.y1 = .5 + B.rnd() * 1.4; f.pared = true; }
  B.fl.push(f); B.ev.push({ k: 'tira', u: u.id }); return true;
}
export function danoReal(v, dano, de, flecha) { let def = (v.tipo === CABALLO && v.jefe ? .2 : TROPAS[v.tipo].defensa) + (v.defx || 0) + (v.s?.post === 'aguantar' && v.firme > 1 ? .15 : 0); if (v.tipo === ESCUDERO && de) { const dx = de.x - v.x, dz = de.z - v.z, d = hyp(dx, dz) || 1; if ((Math.sin(v.a) * dx + Math.cos(v.a) * dz) / d > .35) def += (flecha ? .3 : .12) + (flecha ? .012 * (v.esp || 0) : 0); } return dano * (1 - Math.min(.86, def)); }
function flechas(B) {
  let w = 0; for (const f of B.fl) { f.t += DT; if (f.v && f.ok && f.v.vivo) { f.x1 = f.v.x; f.z1 = f.v.z; } if (f.t < f.T) { B.fl[w++] = f; continue; }
    const dir = Math.atan2(f.x1 - f.x0, f.z1 - f.z0);
    if (f.el) { if (!f.el.roto) danaElem(B, f.el, 99, f); continue; }
    if (f.seg) { if (!f.seg.roto) danaMuro(B, f.mr, f.seg, f.dano * TROPAS[f.de.tipo].muro * (f.fuego ? 6 : 1), f.fuego); clava(B, f, dir, true); continue; }
    let v = f.ok && f.v.vivo ? f.v : null; if (!v && !f.tapa && !f.pared && !B.res) cerca(B, f.x1, f.z1, .42, (c) => { if (!v && c.team !== f.team && !c.dentro && c.y < 1 && B.rnd() > c.cob) v = c; });
    if (v && !B.res) { const cas = v.casco && !v.jefe && v.vida > 12 && ((v.id * 31 + B.tick) % 100) < 13; if (cas) { v.casco = false; v.defx -= .06; B.ev.push({ k: 'casco', u: v.id, dir }); } dana(B, v, f.dano * (cas ? .35 : 1) + (f.fuego && !(v.quema > 0) ? 5 : 0), f.de, f.fuego ? 'fuego' : 'flecha', false, dir, f); if (f.fuego && v.vivo) v.quema = B.clima === 'lluvia' ? .5 : 5; if (f.ven && v.vivo) v.ven = Math.max(v.ven, f.ven); if (f.gr > 1) cerca(B, f.x1, f.z1, 1.3, (c) => { if (c.team !== f.team && c !== v) { dana(B, c, f.dano * .5, f.de, 'flecha', false, dir); empuja(c, f.de, 5); } }); }
    else { if (f.tapa && f.tapa.max && !f.tapa.roto) danaElem(B, f.tapa, f.dano * (f.fuego ? 3 : .6), f); clava(B, f, dir, !!(f.tapa || f.pared)); } }
  B.fl.length = w;
}
function clava(B, f, dir, pared) { if (f.piedra) return; const c = { x: f.x1, y: f.y1, z: f.z1, a: dir, p: pared ? .1 + B.rnd() * .3 : .75 + B.rnd() * .5, t: B.t, fuego: f.fuego, ven: f.ven, cogida: pared, gr: f.gr, tumb: !pared && B.rnd() < .18, en: f.tapa || f.seg || null }; if (!pared) c.y = altB(B, c.x, c.z); B.clav.push(c); if (B.clav.length > 700) B.clav.shift(); B.ev.push({ k: 'clava', c }); }
function dana(B, v, dano, de, tipo = 'golpe', silencio = false, dir = 0, f = null) {
  if (!v.vivo || B.res) return; if (B.alivio && v.team === YO) dano *= 1 - B.alivio; if (v.s.vela && de) dano *= 1.6; if (de && de.team !== v.team) { v.s.pega = de; v.s.pegaT = B.t; } v.tocado = true; v.vida -= danoReal(v, dano, de, tipo === 'flecha' || tipo === 'fuego'); if (!silencio) { v.golpe = 0; v.hits++; B.ev.push({ k: 'golpe', u: v.id, tipo, dir, oro: f?.oro, f }); }
  if (v.vida <= 0) { v.vivo = false; v.muerto = B.t; v.dir = de ? Math.atan2(v.x - de.x, v.z - de.z) : v.a + Math.PI; v.s.vivos--; B.vivos[v.team]--; rangos(v.s); if (v.team === YO) { const d = B.d; if (tipo === 'bum') d.bum++; else if (v.s.estado === 'casa') d.casa++; else if (!v.cob) d.sinCob++; if (tipo === 'quema' || tipo === 'fuego') d.fuego++; } B.ev.push({ k: 'muere', u: v.id, tipo, de: de?.id }); if (v.jefe && v.team === RIVAL && B.N.modo === 'jefe') B.capitan = v; if (!v.s.vivos) B.ev.push({ k: 'cae', s: v.s.id }); }
}
const empuja = (v, de, f) => { const dx = v.x - de.x, dz = v.z - de.z, d = hyp(dx, dz) || 1;  v.vx = dx / d * f; v.vz = dz / d * f; };
function embiste(B, u, o) {
  u.carga = false; u.imp = .2; u.atk = 0; u.cd = TROPAS[CABALLO].cad; const T = TROPAS[CABALLO];
  if (o.tipo === LANCERO && Math.cos(o.a - Math.atan2(u.x - o.x, u.z - o.z)) > .3) { B.ev.push({ k: 'ensarta', u: u.id }); o.atk = 0; dana(B, u, 170, o, 'lanza'); u.atur = 1.2; empuja(u, o, 4); return; }
  if (o.tipo === ESCUDERO) { dana(B, o, T.ataque * .8, u); u.atur = 1; empuja(u, o, 5); B.ev.push({ k: 'choque', u: u.id }); return; }
  B.ev.push({ k: 'embiste', u: u.id }); cerca(B, o.x, o.z, 1.7, (v) => { if (v.team === u.team) return; if (v.tipo === ESCUDERO) return; dana(B, v, T.ataque * (v === o ? 4 : 2.4) * (1 + .03 * (u.esp || 0)), u, 'embestida'); empuja(v, u, 8); v.atur = .6; });
}
function danaMuro(B, m, g, d, fuego) { if (g.roto) return; g.vida -= d; B.ev.push({ k: 'murogolpe', team: m.team, x: g.x, fuego }); if (g.vida <= 0) { g.vida = 0; g.roto = true; B.ev.push({ k: 'murocae', team: m.team, seg: g }); for (const u of B.V) if (u.team === m.team && u.y > 1 && Math.abs(u.x - g.x) < 2.05) { u.y = 0; dana(B, u, 9999, null, 'caida'); } } }
function danaElem(B, e, d, f) { if (e.roto) return; e.vida -= d; B.ev.push({ k: 'elemgolpe', e: e.i }); if (e.vida <= 0) { e.roto = true; B.ev.push({ k: e.t === 'barril' ? 'bum' : 'elemroto', e: e.i }); if (e.t === 'barril') { cerca(B, e.x, e.z, 3.2, (v, dd) => { dana(B, v, 95 * (1 - Math.sqrt(dd) / 5), { x: e.x, z: e.z }, 'bum'); empuja(v, e, 9); if (v.vivo) v.quema = B.clima === 'lluvia' ? .9 : 4; }); for (const o of B.el) if (o !== e && !o.roto && o.max && hyp(o.x - e.x, o.z - e.z) < 3.4) danaElem(B, o, 200); } } }
function separa(B, V) { for (const a of V) { if (!a.vivo || a.y > 1) continue; const ra = a.tipo === CABALLO ? .5 : .29; cerca(B, a.x, a.z, ra + .5, (b, dd) => { if (b.id <= a.id || b.y > 1) return; const R = ra + (b.tipo === CABALLO ? .5 : .29); if (dd >= R * R || dd < 1e-6) return; const d = Math.sqrt(dd), wa = .5, p = (R - d) / d * .6, dx = b.x - a.x, dz = b.z - a.z; a.x -= dx * p * wa; a.z -= dz * p * wa; b.x += dx * p * (1 - wa); b.z += dz * p * (1 - wa); }); borde(B, a); } }
function elementos(B) {
  for (const e of B.el) { if (e.t === 'jaula' && !e.roto) { let y = 0, r = 0; cerca(B, e.x, e.z, 3, (u) => (u.team === YO ? y++ : r++)); if (y && !r) e.prog = Math.min(100, e.prog + DT * 30); else e.prog = Math.max(0, e.prog - DT * 15); if (e.prog >= 100) { e.roto = true; for (const m of B.muro) if (m) m.libre = 1; const s = escuadron(B, YO, { tipo: e.tipo ?? ARQUERO, n: e.n || 8, libre: true }, e.x, e.z + .1, [0, -1]); s.casa = { x: lim(e.x, -8, 8), z: B.N.modo === 'emboscada' ? 0 : ZC - 1 }; s.estado = 'fuera'; s.ax = e.x; s.az = e.z; B.total[YO] += s.n0; for (const u of s.u) { u.dentro = false; } B.ev.push({ k: 'libres', e: e.i, s: s.id }); } }
    if (e.t === 'hoguera' && B.tick % 10 === 0) { e.malos = [0, 0]; cerca(B, e.x, e.z, 8, (u) => (e.malos[1 - u.team]++)); }
    if (e.t === 'bandera') { let y = 0, r = 0; cerca(B, e.x, e.z, 3.8, (u) => { if (!u.dentro) u.team === YO ? y++ : r++; }); if (y && !r) B.captura[YO] = Math.min(100, B.captura[YO] + DT * 3.4); else if (r && !y) B.captura[RIVAL] = Math.min(100, B.captura[RIVAL] + DT * 3.4); } }
  for (const m of B.muro) if (m && m.esca.length) { for (const e of m.esca) { if (B.tick % 5 === 0) { let n = 0; for (const u of B.V) if (u.vivo && u.team === m.team && Math.abs(u.x - e.x) < 1.9 && Math.abs(u.z - m.z) < 2.6) n += u.y > 1 ? 1 : 2; e.vida -= Math.min(6, n) * 5 * DT * 5; } } const q = m.esca.filter((e) => e.vida <= 0); if (q.length) { m.esca = m.esca.filter((e) => e.vida > 0); for (const e of q) { B.ev.push({ k: 'escalacae', x: e.x, team: m.team }); for (const s of B.esc) if (s.tipo === ESCALA && s.lx === e.x) for (const u of s.u) u.pone = -1.5; for (const u of B.V) if (u.vivo && u.team !== m.team && u.y > .3 && !u.sube && Math.abs(u.x - e.x) < .7) { u.y = 0; u.z = m.z - lado(m.team) * 1.3; dana(B, u, 22, null, 'caida'); } } } }
}
function acaba(B, r, m) { if (B.res) return; B.res = r; B.motivo = m; B.ev.push({ k: 'fin', r }); }
function fin(B) {
  const y = B.vivos[YO], r = B.vivos[RIVAL]; if (B.capitan) return acaba(B, 'victoria', 'Su capitán ha caído: se rinden'); if (!r) return acaba(B, 'victoria', '¡No queda ni uno!'); if (!y) return acaba(B, 'derrota', 'Te has quedado sin nadie');
  if (B.captura[YO] >= 100) return acaba(B, 'victoria', '¡La bandera es tuya!'); if (B.captura[RIVAL] >= 100) return acaba(B, 'derrota', 'Se han quedado la bandera');
  if (B.N.modo === 'asalto' && r > 0 && r <= Math.min(8, B.total[RIVAL] * .05) && B.t > 30) return acaba(B, 'victoria', '¡Se rinden: el fuerte es tuyo!');          // los últimos del fuerte no se buscan uno a uno
  if (B.t >= B.N.tiempo) { if (B.N.modo === 'defensa') return acaba(B, 'victoria', '¡Has aguantado!'); if (B.N.modo === 'asalto') return acaba(B, 'derrota', 'No has tomado el fuerte a tiempo'); if ((r === B.total[RIVAL] || !B.d.sale) && B.N.modo !== 'expres') return acaba(B, 'derrota', 'Se acabó el tiempo y no has ido a por nadie'); return y > r ? acaba(B, 'victoria', 'Se acabó el tiempo') : acaba(B, 'derrota', 'Se acabó el tiempo'); }
}
export function estrellas(B) { if (B.res !== 'victoria') return 0; const p = B.vivos[YO] / B.total[YO]; return p >= .6 ? 3 : p >= .3 ? 2 : 1; }
// tu guardia: los que ya estaban y siguen vivos suman una batalla (aunque vuelvan heridos); los nuevos solo entran si acaban sin un rasguño. Los demás se van a casa a descansar
export function parte(B) { const r = { sigue: {}, nuevos: {}, caidos: [], heridos: 0, ilesos: 0 }; for (const u of B.u) { if (u.team !== YO || u.jefe) continue; if (u.deVet) { if (u.vivo) (r.sigue[u.tipo] ||= []).push(u.bat + 1); else r.caidos.push([u.tipo, u.bat]); } else if (u.vivo) { if (u.tocado) r.heridos++; else { r.ilesos++; r.nuevos[u.tipo] = (r.nuevos[u.tipo] || 0) + 1; } } } return r; }
export function golpeFinal(B) { for (const f of B.fl) if (f.ok && f.v && f.v.vivo && (B.vivos[f.v.team] === 1 || (f.v.jefe && f.v.team === RIVAL && B.N.modo === 'jefe')) && !B.res && danoReal(f.v, f.dano, f.de, true) >= f.v.vida && f.T - f.t < .62) return f; return null; }

// ---------------------------------------------------------------- quien dirige (rival y bots): de torpe (0) a listo (1)
export function dirige(B, team, h) {
  const I = B.ia[team]; if (B.t < I.prox) return; I.prox = B.t + (3.2 - 2.2 * h) * (.7 + B.rnd() * .6); const plan = B.N.plan || 'ataca', S = B.esc.filter((s) => s.team === team && s.vivos), casa = S.filter((s) => s.estado === 'casa' && !s.solo && !B.N.quietos && !(s.jefe && B.vivos[team] > B.total[team] * .3 && B.N.tiempo - B.t > 50)), fuera = S.filter((s) => s.estado === 'fuera'), quedan = B.N.tiempo - B.t;
  if (B.N.modo === 'defensa' && team === RIVAL) return;
  const pierdo = B.vivos[team] <= B.vivos[1 - team], urge = quedan < 45 && pierdo;
  for (const s of S) { if (s.busca === undefined) s.busca = B.rnd() < .15 + h; if (s.aguanta && (urge || (B.t > (I.salta ||= 22 + B.rnd() * 20) && B.rnd() < .3))) { s.aguanta = false; s.orden = null; } }
  if (h > .3) for (const s of fuera) if (!s.jefe && s.vivos + s.u.reduce((a, u) => a + (u.vivo ? u.vida / u.max - 1 : 0), 0) < s.n0 * .3 && s.vivos > 1 && B.rnd() < h * .8 && !urge) { volver(B, s); s.solo = true; s.vuelta = null; return; }
  if (!casa.length) return;
  const visto = B.esc.some((e) => e.team !== team && e.vivos && (e.estado === 'fuera')), cuantos = plan === 'todos' || plan === 'aguanta' || urge ? casa.length : plan === 'goteo' ? (fuera.length < 1 + h * 2 + B.t / 30 ? 1 : 0) : h > .45 ? Math.ceil(casa.length / 2) : 1;
  if (plan === 'espera' && !visto && B.t < 14 && !urge) return;
  for (const s of casa.slice(0, cuantos)) { salir(B, s); s.flanco = B.rnd() < (h - .25) * .7 ? (s.casa.x < 0 ? -1 : 1) : 0; if (plan === 'aguanta') { s.aguanta = true; let q = null, bq = 1e9; for (const e of B.el) { const p = puesto(e, s, { cx: 0, cz: lado(1 - team) * 12 }); if (!p || p.z * lado(team) < 1 || S.some((o) => o !== s && o.hold && hyp(o.hold.x - p.x, o.hold.z - p.z) < 2)) continue; const c = hyp(p.x - s.casa.x, p.z - s.casa.z) - p.v; if (c < bq) { bq = c; q = p; } } s.hold = q && s.busca ? { x: q.x, z: q.z, e: q.e } : { x: s.casa.x, z: lado(team) * 13 }; } }
}
// bots de prueba: 'nada' | 'todo' (saca todo y ya) | 'normal' (saca y retira a veces) | 'listo' (usa el terreno, retira y flanquea)
export function bot(B, tipo) {
  if (tipo === 'nada' || B.res) return; const I = B.ia[YO]; if (B.t < I.prox) return; I.prox = B.t + (tipo === 'listo' ? .8 : 1.6); const S = B.esc.filter((s) => s.team === YO && s.vivos);
  const casa = S.filter((s) => s.estado === 'casa' && !s.solo); if (tipo === 'todo') { casa.forEach((s) => salir(B, s)); return; }
  for (const s of S) if (s.estado === 'fuera' && s.vivos > 1) { const v = s.u.reduce((a, u) => a + (u.vivo ? u.vida / u.max : 0), 0) / s.n0; if (v < (tipo === 'listo' ? .34 : .22) && B.rnd() < .6 && B.N.tiempo - B.t > 25) { volver(B, s); s.solo = true; s.vuelta = null; } }
  if (tipo === 'muralla') { const m = B.muro[YO], cae = m && m.seg.some((g) => g.roto); for (const s of casa) { if (TROPAS[s.tipo].lejos && !cae && subir(B, s)) continue; if (cae || (m && B.t > 6 && !TROPAS[s.tipo].lejos && B.esc.some((e) => e.team !== YO && e.vivos && hyp(e.cx, e.cz - m.z) < 5))) salir(B, s, cae ? null : { x: 0, z: m.z + 3 }); } return; }
  if (tipo === 'rodea') { if (B.postura[YO] !== 'flancos') postura(B, 'flancos'); casa.forEach((s) => { salir(B, s); s.flanco = s.casa.x < -.1 ? -1 : s.casa.x > .1 ? 1 : s.id % 2 ? 1 : -1; }); return; }
  if (tipo === 'espera') { const v = B.vivos[YO] > B.vivos[RIVAL] * 1.3 || B.N.tiempo - B.t < 55 || (B.t > 14 && !B.esc.some((e) => e.team !== YO && e.vivos && e.estado === 'fuera' && e.cz > -6)); if (!v && B.postura[YO] !== 'aguantar') postura(B, 'aguantar'); if (v && B.postura[YO] !== 'atacar') postura(B, 'atacar'); casa.forEach((s) => salir(B, s)); return; }
  if (tipo === 'normal') { casa.forEach((s) => salir(B, s)); if (reagrupables(B).length && B.rnd() < .1) reagrupar(B); return; }
  const rival = B.esc.filter((e) => e.team !== YO && e.vivos && visible(B, { team: YO }, e)), R = TROPAS[ARQUERO].alcance; const jaula = B.el.find((e) => e.t === 'jaula' && !e.roto), ban = B.el.find((e) => e.t === 'bandera'); const perdiendo = B.vivos[YO] <= B.vivos[RIVAL], prisa = B.N.tiempo - B.t < 40 && perdiendo;
  const quieta = !rival.length || rival.every((e) => e.aguanta || e.estado === 'muro' || e.estado === 'casa' || Math.abs(e.cz - e.casa.z) < 4 && B.t > 12), ventaja = B.vivos[YO] > B.vivos[RIVAL] * 1.25, ataca = prisa || (quieta && B.t > 10) || (ventaja && B.t > 25);
  for (const s of S) { if (s.estado === 'vuelve' || s.solo || s.estado === 'muro') continue; if (s.estado === 'fuera' && s.puestoT > B.t) continue; s.puestoT = B.t + 5;
    if (s.tipo !== ARQUERO && s.tipo !== HONDERO) { if (s.estado === 'casa') salir(B, s); continue; }
    if (jaula && s.idx < Math.ceil(B.N.dados.length / 2) && B.t > 2) { salir(B, s, { x: jaula.x + s.idx - .5, z: jaula.z + 1.9 }); continue; }
    const obj = rival.sort((a, b) => hyp(a.cx - s.cx, a.cz - s.cz) - hyp(b.cx - s.cx, b.cz - s.cz))[0], emb = B.N.modo === 'emboscada';
    if (ban) { const cu = B.el.find((e) => e.t === 'trinchera' && e.z > 0); salir(B, s, s.idx % 2 || !cu ? { x: (s.idx % 3 - 1) * 2, z: 1.5 } : { x: cu.x, z: cu.z }); continue; }
    if (ataca && !emb) { salir(B, s); s.busca = true; if (quieta && s.idx % 2 && !B.muro[RIVAL]) s.flanco = s.casa.x < 0 ? -1 : 1; continue; }
    let q = null, bq = 1e9; for (const e of B.el) { const p = puesto(e, s, emb && obj ? obj : { cx: 0, cz: -20 }); if (!p || (!emb && p.z < -1)) continue; if (S.some((o) => o !== s && o.orden && hyp(o.orden.x - p.x, o.orden.z - p.z) < 1.2)) continue; const c = hyp(p.x - s.cx, p.z - s.cz) * .5 - p.v * 1.5; if (c < bq) { bq = c; q = p; } }
    const linea = B.el.filter((e) => ELEM[e.t].cob && e.z > 0).reduce((m, e) => Math.min(m, e.z), 9); if (!q && !emb) q = { x: s.casa.x * .8, z: Math.max(4, linea + 1.5 + Math.abs(s.casa.z - ZC + 2.2) * .4) };
    if (q) salir(B, s, q); else if (s.estado === 'casa') salir(B, s); }
  if (reagrupables(B).length && B.rnd() < .2) reagrupar(B);
}
