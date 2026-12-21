// TinyArmy P5 · niveles: 1–20 a mano (solo arqueros) + generador infinito + sala de pruebas con todas las tropas.
import { ARQUERO as A, GUERRERO as G, ESCUDERO as E, LANCERO as LN, CABALLO as C, HONDERO as H, ANTORCHA as T, TROPAS, ELEM, rng } from './sim.js';
import { AJUSTE } from './ajuste.js';
export const BIOMAS = { pradera: 'Pradera', otono: 'Bosque de otoño', desierto: 'Desierto', montana: 'Montaña', nieve: 'Nieve' };
export const MODOS = {
  batalla: { n: 'Batalla', d: 'Gana quien quede en pie.' }, expres: { n: 'Exprés', d: 'Un minuto. Gana quien tenga más gente viva.' }, contrarreloj: { n: 'Contrarreloj', d: 'Cuando suene el reloj, gana quien tenga más gente viva.' },
  defensa: { n: 'Defensa', d: 'Vienen por oleadas. Que quede alguien en pie.' }, asalto: { n: 'Asalto', d: 'Rompe su puerta y acaba con todos antes de que se acabe el tiempo.' }, bandera: { n: 'La bandera', d: 'Quédate solo junto a la bandera hasta llenar tu barra.' },
  rescate: { n: 'Rescate', d: 'Abre la jaula: los prisioneros pelean contigo.' }, emboscada: { n: 'Emboscada', d: 'Te han rodeado. Vienen por todos lados.' }, jefe: { n: 'Jefe', d: 'Un jefe enorme y su gente. Sus flechas valen por muchas.' },
};
// escuadrones: de 6 en el nivel 1 a 100 en el 3000
export const tam = (n) => Math.round(6 + 94 * Math.pow(Math.max(0, n - 1) / 2999, .6)); export const tamTropa = (t, n) => Math.max(2, Math.round(tam(n) * TROPAS[t].n));
const e = (t, x, z, o = {}) => ({ t, x, z, ...o });
// d = escuadrones que te dan · r = escuadrones rivales · h = lo listo que es (0–1)
const MANO = [
  { tit: 'Primeras flechas', d: 2, r: 2, h: .05, plan: 'goteo', el: [], tiempo: 150 },
  { tit: 'Todos a una', d: 3, r: 3, h: .1, plan: 'goteo', el: [], tiempo: 150 },
  { tit: 'La trinchera', d: 3, r: 4, h: .15, plan: 'ataca', el: [e('trinchera', 0, 5)], tiempo: 150 },
  { tit: 'Desde lo alto del muro', modo: 'defensa', d: 3, r: 5, h: .2, ol: [2, 2, 18, 32, 34], muroYo: 1, el: [], tiempo: 120 },
  { tit: 'La colina', d: 4, r: 5, h: .22, plan: 'ataca', el: [e('colina', 0, 0), e('mantelete', -7, 7), e('mantelete', 7, 7)], tiempo: 160 },
  { tit: 'Un minuto', modo: 'expres', d: 4, r: 4, h: .28, plan: 'todos', el: [e('trinchera', -6, 4), e('trinchera', 6, -4)], tiempo: 60, bio: 'otono' },
  { tit: 'Flechas de fuego', d: 4, r: 4, h: .3, plan: 'aguanta', el: [e('brasero', 0, 5), e('mantelete', -6, -6), e('mantelete', 0, -7), e('mantelete', 6, -6)], tiempo: 170, bio: 'otono' },
  { tit: 'Los prisioneros', modo: 'rescate', d: 3, r: 5, h: .3, plan: 'aguanta', el: [e('jaula', -8, 1, { n: 14 }), e('hierba', -8, 7), e('hierba', 5, 4), e('trinchera', 4, -6)], tiempo: 170, bio: 'otono' },
  { tit: '¡Emboscada!', modo: 'emboscada', d: 5, r: 6, h: .3, plan: 'goteo', el: [e('trinchera', 0, -5), e('trinchera', 0, 5), e('mantelete', -6, 0), e('cesta', 5, 0)], tiempo: 160, bio: 'otono' },
  { tit: 'El Grandullón', modo: 'jefe', d: 5, r: 3, h: .35, plan: 'todos', jefe: 3.4, el: [e('trinchera', -6, 5), e('trinchera', 6, 5), e('brasero', 0, 8)], tiempo: 180, bio: 'otono' },
  { tit: 'Barriles de brea', d: 4, r: 7, h: .35, plan: 'ataca', el: [e('barril', -6, -2), e('barril', 0, 0), e('barril', 6, -2), e('barril', -3, -6), e('barril', 3, -6)], tiempo: 160, bio: 'desierto' },
  { tit: 'La bandera del oasis', modo: 'bandera', d: 5, r: 6, h: .4, plan: 'ataca', el: [e('bandera', 0, 0), e('trinchera', 0, 4.8), e('trinchera', 0, -4.8), e('colina', -9, 0)], tiempo: 170, bio: 'desierto' },
  { tit: 'Todo cuesta arriba', d: 6, r: 6, h: .4, plan: 'aguanta', pend: -3.4, el: [e('mantelete', -6, 6), e('mantelete', 6, 6), e('mantelete', 0, 2), e('trinchera', 0, -7)], tiempo: 180, bio: 'montana' },
  { tit: 'El paso de la montaña', modo: 'defensa', d: 5, r: 9, h: .42, pend: 2.6, muroYo: 1, ol: [2, 3, 16, 18, 32, 34, 50, 52, 54], el: [e('barril', -5, -2), e('barril', 5, -2), e('brasero', 0, 13)], tiempo: 150, bio: 'montana' },
  { tit: 'El río', d: 5, r: 7, h: .45, plan: 'ataca', el: [e('rio', 0, 0), e('mantelete', -7, 5), e('mantelete', 7, 5), e('trinchera', 0, 5.5), e('trinchera', 0, -6)], tiempo: 170, bio: 'pradera' },
  { tit: 'Niebla', modo: 'contrarreloj', d: 6, r: 7, h: .5, plan: 'espera', clima: 'niebla', el: [e('hierba', -6, 2), e('hierba', 6, -2), e('colina', 0, 0), e('cesta', 0, 10)], tiempo: 110, bio: 'montana' },
  { tit: 'El tambor de guerra', d: 6, r: 8, h: .52, plan: 'ataca', el: [e('tambor', 0, 4), e('trinchera', -7, 1), e('trinchera', 7, 1), e('mantelete', 0, -5)], tiempo: 170, bio: 'nieve' },
  { tit: 'Al asalto', modo: 'asalto', d: 7, r: 6, h: .5, plan: 'goteo', muroRival: 1, rm: 2, el: [e('brasero', 0, -6), e('mantelete', -5, -4), e('mantelete', 5, -4), e('trinchera', -7, 3), e('trinchera', 7, 3)], tiempo: 210, bio: 'nieve' },
  { tit: 'Rodeados en la nieve', modo: 'emboscada', d: 7, r: 10, h: .55, plan: 'ataca', el: [e('trinchera', 0, -4.6), e('trinchera', 0, 4.6), e('mantelete', -6, -1), e('mantelete', 6, 1), e('tambor', 0, 0.01), e('barril', -8, 6), e('barril', 8, -6)], tiempo: 180, bio: 'nieve' },
  { tit: 'La gran batalla', modo: 'jefe', d: 9, r: 10, h: .6, plan: 'ataca', jefe: 4, muroYo: 1, el: [e('colina', 0, -1), e('trinchera', -8, 4), e('trinchera', 8, 4), e('brasero', 0, 9), e('barril', -5, -6), e('barril', 5, -6), e('trinchera', 0, -8)], tiempo: 220, bio: 'pradera' },
];
export const ULTIMO = MANO.length;
function arma(n, m, k = 1) {
  const tm = tam(n), f = (AJUSTE[n] ?? 1) * k, r = [], tipos = m.tr || [A]; const nr = m.r;
  for (let i = 0; i < nr; i++) { const t = tipos[i % tipos.length]; r.push({ tipo: t, n: Math.max(2, Math.round(tm * TROPAS[t].n * f * (i % 3 === 1 ? .85 : i % 3 === 2 ? 1.12 : 1))), idx: i, muro: m.rm ? i < m.rm : false }); }
  if (m.jefe) r.unshift({ tipo: A, n: 1, jefe: m.jefe * f, idx: nr });
  const td = m.td || [A], dados = Array.from({ length: m.d }, (_, i) => ({ tipo: td[i % td.length], n: Math.max(2, Math.round(tm * TROPAS[td[i % td.length]].n)), idx: i }));
  return { n, tit: m.tit, modo: m.modo || 'batalla', h: m.h, plan: m.plan || 'ataca', oleadas: m.ol || null, W: m.W || 14, elem: m.el, plano: !m.pend && !m.el.some((x) => x.t === 'colina' || x.t === 'rio'), pend: m.pend || 0, bio: m.bio || 'pradera', clima: m.clima || '', lento: m.bio === 'nieve' ? .85 : 1, muroYo: m.muroYo || 0, muroRival: m.muroRival || 0, tiempo: m.tiempo, rival: r, dados, tipos: m.tipos || [A], semilla: n * 7919 + 13, premio: m.modo === 'jefe' ? 14 : 6 + Math.floor(n / 5) };
}
// ---------- generador: mezcla modo + terreno + piezas simétricas con sentido + tropas. El taller (pruebas/taller.mjs) lo simula con bots y ajusta la fuerza.
const LLEGAN = [[A, 1], [G, 21], [E, 35], [LN, 50], [C, 70], [H, 100], [T, 130]];                                          // cuándo entra cada tropa (provisional)
const PLANT = [
  (r) => [e('trinchera', 0, 4 + r() * 2), e('trinchera', 0, -4 - r() * 2)], (r) => { const x = 5 + r() * 3; return [e('mantelete', -x, 5), e('mantelete', x, 5), e('mantelete', -x, -5), e('mantelete', x, -5)]; },
  () => [e('colina', 0, 0)], (r) => { const x = 7 + r() * 2; return [e('colina', -x, 2), e('colina', x, -2)]; }, () => [e('brasero', 0, 7), e('brasero', 0, -7)], (r) => { const x = 3 + r() * 4; return [e('barril', -x, -1), e('barril', x, 1), e('barril', 0, r() < .5 ? -4 : 3)]; },
  () => [e('hierba', -7, 1), e('hierba', 7, -1)], () => [e('rio', 0, 0)], () => [e('tambor', 0, .5)], (r) => [e('cesta', r() < .5 ? -8 : 8, 1)],
];
export function generar(n, sem = 0) {
  const r = rng(n * 104729 + sem * 31), el = [], usa = new Set(), ps = [...PLANT].sort(() => r() - .5).slice(0, 2 + (r() < .5 ? 1 : 0)); for (const p of ps) for (const x of p(r)) if (el.every((o) => o.t === 'rio' || x.t === 'rio' ? Math.abs(o.z - x.z) > 3.6 || o.t === x.t : Math.hypot(o.x - x.x, (o.z - x.z) * 1.3) > 4.4)) { el.push(x); usa.add(x.t); }
  const ciclo = ['batalla', 'defensa', 'batalla', 'expres', 'emboscada', 'asalto', 'batalla', 'bandera', 'contrarreloj', 'jefe'], modo = ciclo[n % 10], tipos = LLEGAN.filter(([, k]) => n >= k).map(([t]) => t), solo = n % 7 === 0 ? A : n % 14 === 3 ? tipos[(n / 14 | 0) % tipos.length] : null;
  const base = 6 + Math.min(18, Math.floor(Math.pow(n, .55))), h = Math.min(1, .35 + Math.log10(n / 20 + 1) * .4), mezcla = solo !== null ? [solo] : [A, ...tipos.slice(-3).sort(() => r() - .5), tipos[(r() * tipos.length) | 0]];
  const m = { tit: MODOS[modo].n, modo, d: base, r: base + 1 + (r() * 3 | 0), h, plan: ['ataca', 'aguanta', 'todos', 'goteo', 'espera'][(r() * 5) | 0], el: modo === 'emboscada' ? el.filter((x) => Math.hypot(x.x, x.z) > 3.5) : modo === 'bandera' ? [e('bandera', 0, 0), ...el.filter((x) => Math.hypot(x.x, x.z) > 4.2 && x.t !== 'rio')] : el, tiempo: { expres: 60, contrarreloj: 110, asalto: 220, defensa: 160 }[modo] || 200, bio: Object.keys(BIOMAS)[Math.floor(n / 5) % 5], pend: r() < .25 ? (r() < .5 ? 3 : -3) : 0, tr: mezcla, td: mezcla, tipos, W: base > 14 ? 18 : 14 };
  if (modo === 'defensa') { m.muroYo = 1 + Math.min(4, Math.floor(n / 80)); m.r += 3; m.ol = Array.from({ length: m.r }, (_, i) => 2 + Math.floor(i / 3) * 17); } if (modo === 'asalto') { m.muroRival = 1 + Math.min(4, Math.floor(n / 80)); m.rm = 2; if (solo === null) m.td = [...mezcla, n >= 130 ? T : A]; else m.el = [...m.el, e('brasero', 0, -6)]; } if (modo === 'jefe') m.jefe = 3 + n / 40;
  return m;
}
export function nivel(n, k = 1, sem = 0) { n = Math.max(1, n | 0); return arma(n, n <= ULTIMO ? MANO[n - 1] : generar(n, sem), k); }
// ---------- sala de pruebas: todas las tropas, para probar cómo se ganan unas a otras
const PRUEBAS = [
  { tit: 'De todo un poco', d: 8, r: 8, td: [A, A, G, E, LN, C, H, G], tr: [A, G, G, E, LN, C, A, H], h: .5, el: [e('trinchera', -6, 2), e('colina', 6, -1)], tiempo: 200 },
  { tit: 'Solo caballería', d: 6, r: 6, td: [C], tr: [C], h: .4, el: [], tiempo: 150, bio: 'desierto' }, { tit: 'Solo guerreros', d: 6, r: 6, td: [G], tr: [G], h: .4, el: [], tiempo: 150, bio: 'otono' },
  { tit: 'Caballos contra lanzas', d: 5, r: 5, td: [LN, LN, A], tr: [C], h: .4, plan: 'todos', el: [], tiempo: 150 }, { tit: 'Escudos y flechas', d: 6, r: 7, td: [E, A, A], tr: [G, A], h: .4, el: [], tiempo: 160, bio: 'montana', pend: 2.5 },
  { tit: 'A quemar la muralla', modo: 'asalto', d: 9, r: 7, td: [T, G, A, E, T, G, A, C, G], tr: [A, A, G, E], rm: 2, muroRival: 2, h: .5, plan: 'goteo', el: [e('mantelete', -5, 0), e('mantelete', 5, 0)], tiempo: 220, bio: 'nieve' },
  { tit: 'Muralla de piedra', modo: 'defensa', d: 8, r: 14, td: [A, A, A, G, E, LN, A, H], tr: [G, C, T, A, G], muroYo: 3, h: .5, ol: [2, 2, 3, 18, 18, 20, 36, 36, 38, 54, 54, 56, 70, 70], el: [e('barril', -5, 3), e('barril', 5, 3)], tiempo: 170, bio: 'desierto' },
  { tit: 'Batalla gigante', d: 14, r: 15, td: [A, G, E, LN, A, C, H], tr: [A, G, E, C, A, LN, G], h: .6, plan: 'todos', el: [e('trinchera', -9, 3), e('trinchera', 9, -3), e('colina', 0, 0)], tiempo: 240, W: 18, grande: 24 },
];
export const NPRUEBAS = PRUEBAS.length;
export function prueba(i) { const m = PRUEBAS[i], N = arma(20, { ...m, tipos: [A, G, E, LN, C, H, T] }); const g = (m.grande || 10) / tam(20); N.rival.forEach((x) => { x.n = Math.max(2, Math.round(x.n * g / (AJUSTE[20] || 1))); }); N.dados.forEach((x) => { x.n = Math.max(2, Math.round(x.n * g)); }); N.prueba = i; N.n = 20; N.semilla = 500 + i; N.premio = 0; return N; }
