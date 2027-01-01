// TinyArmy P8 · niveles: 1–50 a mano (solo arqueros hasta el 45; guerreros desde el 46) + niveles clave salteados + generador infinito + sala de pruebas con todas las tropas.
import { ARQUERO as A, GUERRERO as G, ESCUDERO as E, LANCERO as LN, CABALLO as C, HONDERO as H, ANTORCHA as T, ESCALA as X, TROPAS, ELEM, rng } from './sim.js';
import { AJUSTE } from './ajuste.js';
export const BIOMAS = { pradera: 'Pradera', otono: 'Bosque de otoño', desierto: 'Desierto', montana: 'Montaña', nieve: 'Nieve' };
export const MODOS = {
  batalla: { n: 'Batalla', d: 'Gana quien quede en pie.' }, expres: { n: 'Exprés', d: 'Un minuto. Gana quien tenga más gente viva.' }, contrarreloj: { n: 'Contrarreloj', d: 'Cuando suene el reloj, gana quien tenga más gente viva.' },
  oleadas: { n: 'Oleadas', d: 'Llegan por turnos. Entre uno y otro, retírate a curarte y a por flechas.' },
  defensa: { n: 'Defensa', d: 'Vienen por oleadas. Que quede alguien en pie.' }, asalto: { n: 'Asalto', d: 'Rompe su puerta y acaba con todos antes de que se acabe el tiempo.' }, bandera: { n: 'La bandera', d: 'Sé el único junto a la bandera hasta llenar tu barra.' },
  incursion: { n: 'Incursión', d: 'Campo muy largo. No saben que vienes: cae sobre cada grupo por sorpresa y cúrate en sus tótems.' },
  rescate: { n: 'Rescate', d: 'Abre la jaula: los prisioneros pelean contigo.' }, emboscada: { n: 'Emboscada', d: 'Te han rodeado. Vienen por todos lados.' }, jefe: { n: 'El capitán', d: 'Si cae su capitán, se rinden todos.' },
};
// gente por escuadrón: crece muy despacio
const CHICO = [1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 4, 5, 5, 5, 6, 5, 6, 6, 6, 7, 6, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9, 10, 10, 10, 10, 10, 10, 11, 11, 10, 11, 11, 12, 12];
export const tam = (n) => CHICO[n - 1] || Math.round(6 + 94 * Math.pow(Math.max(0, n - 1) / 2999, .6)); export const tamTropa = (t, n) => Math.max(1, Math.round(tam(n) * TROPAS[t].n));
const e = (t, x, z, o = {}) => ({ t, x, z, ...o });
// d = escuadrones que te dan · r = escuadrones rivales · h = lo listo que es (0–1)
// REGLA (Jose 23 y 24 dic): UNA sola cosa nueva cada vez y MÍNIMO 5 batallas con cada orden antes de la siguiente; dentro de cada tanda, unas piden usarla y otras no, para que se entienda para qué sirve.
// apr = lo que se está aprendiendo · quiere = el bot que debería ganar claramente (el taller lo comprueba)
const MANO = [
  // 1–5 · ATACAR
  { tit: 'Uno contra uno', sal: 10, d: 1, r: 1, h: 0, plan: 'goteo', el: [], tiempo: 110 },
  { tit: 'Dos contra dos', sal: 11, d: 1, r: 1, h: 0, plan: 'goteo', el: [], tiempo: 120 },
  { tit: 'El claro del bosque', sal: 12, d: 1, r: 1, h: .02, plan: 'aguanta', el: [], tiempo: 130 },
  { tit: 'Dos escuadrones', sal: 14, d: 2, r: 2, h: .04, plan: 'goteo', el: [], tiempo: 150 },
  { tit: 'Tres por barba', sal: 15, d: 2, r: 3, h: .05, plan: 'goteo', el: [], tiempo: 160 },
  // 6–10 · DIRIGIR: tocas a quién y tocas adónde (con Atacar ya sabido)
  { tit: 'Tú decides adónde', sal: 15, d: 1, r: 1, h: .04, plan: 'aguanta', el: [e('colina', -5, -1, { r: 3, h: 1.4 })], tiempo: 150 },
  { tit: 'Cada uno a su lado', sal: 15, d: 2, r: 2, h: .05, plan: 'aguanta', el: [e('colina', -7, -1, { r: 3, h: 1.4 }), e('colina', 7, -1, { r: 3, h: 1.4 })], tiempo: 160 },
  { tit: 'Uno delante, otro detrás', sal: 16, d: 2, r: 2, h: .05, plan: 'goteo', el: [], tiempo: 160 },
  { tit: 'Tres caminos', sal: 17, d: 3, r: 3, h: .07, plan: 'aguanta', el: [], tiempo: 170 },
  { tit: 'El primer capitán', modo: 'jefe', d: 3, r: 3, h: .1, plan: 'ataca', jefe: 1, el: [], tiempo: 190 },
  // 11–15 · DEFENDER: firmes llegan más lejos y apuntan mejor; a veces conviene esperar y a veces no
  { tit: 'Que vengan ellos', sal: 16, d: 2, r: 3, h: .05, plan: 'ataca', el: [], tiempo: 160, quiere: 'espera' },
  { tit: 'Firmes', sal: 17, d: 2, r: 3, h: .08, plan: 'ataca', el: [], tiempo: 160, quiere: 'espera' },
  { tit: 'No piensan moverse', sal: 17, d: 3, r: 2, h: .08, plan: 'aguanta', el: [], tiempo: 170, quiere: 'todo' },
  { tit: 'La gran espera', sal: 18, d: 3, r: 5, h: .1, plan: 'ataca', el: [], tiempo: 180, quiere: 'espera' },
  { tit: 'Uno ataca, otro defiende', sal: 18, d: 3, r: 4, h: .12, plan: 'goteo', el: [], tiempo: 190 },
  // 16–20 · RETIRADA: a casa a curarse y a por flechas
  // P12 (Jose: «que solo ganes con retirada»): vienen por oleadas y aquí nadie vuelve solo. Quien no se retira entre una y otra se queda sin flechas y sin vida
  { tit: 'Ida y vuelta', modo: 'oleadas', manual: true, d: 2, r: 2, h: .1, ol: [1, 40], el: [], tiempo: 200, quiere: 'turnos' },
  { tit: 'Que se curen', modo: 'oleadas', manual: true, d: 2, r: 3, h: .12, ol: [1, 38, 76], el: [], tiempo: 220, quiere: 'turnos' },
  { tit: 'Por turnos', modo: 'oleadas', manual: true, d: 3, r: 5, h: .14, ol: [1, 2, 42, 43, 84], el: [], tiempo: 240, quiere: 'turnos' },
  { tit: 'Se acaban las flechas', modo: 'oleadas', manual: true, d: 3, r: 6, h: .15, ol: [1, 2, 40, 41, 80, 81], el: [], tiempo: 250, quiere: 'turnos' },
  { tit: 'La tarde más larga', modo: 'oleadas', manual: true, d: 4, r: 9, h: .17, ol: [1, 2, 3, 44, 45, 46, 88, 89, 90], el: [], tiempo: 280, quiere: 'turnos' },
  // 21–24 · MURO DE TIERRA
  { tit: 'El muro de tierra', d: 2, r: 3, h: .16, plan: 'ataca', el: [e('trinchera', 0, 6)], tiempo: 170 },
  { tit: 'Ahora el muro es suyo', d: 3, r: 2, h: .18, plan: 'aguanta', el: [e('trinchera', 0, -7)], tiempo: 180 },
  { tit: 'Un muro a cada lado', d: 3, r: 3, h: .2, plan: 'ataca', el: [e('trinchera', -7.5, 5), e('trinchera', 7.5, -5)], tiempo: 180 },
  { tit: 'Muro contra muro', d: 4, r: 4, h: .22, plan: 'aguanta', el: [e('trinchera', 0, 6), e('trinchera', 0, -8)], tiempo: 200 },
  // 25–28 · LA COLINA
  { tit: 'La colina', d: 3, r: 3, h: .22, plan: 'ataca', el: [e('colina', 0, 1, { r: 4, h: 2 })], tiempo: 180 },
  { tit: 'Dos lomas', d: 3, r: 4, h: .22, plan: 'ataca', el: [e('colina', -7.5, 3, { r: 3, h: 1.6 }), e('colina', 7.5, -3, { r: 3, h: 1.6 })], tiempo: 190 },
  { tit: 'La loma y el muro', d: 4, r: 4, h: .24, plan: 'aguanta', el: [e('colina', 7, 4, { r: 3.4, h: 1.8 }), e('trinchera', -4, -6)], tiempo: 200 },
  { tit: 'El rey de la colina', d: 4, r: 4, h: .25, plan: 'aguanta', el: [e('colina', 0, -4, { r: 4.6, rz: 3.2, h: 2.2 }), e('trinchera', 0, 7)], tiempo: 210 },
  // 29–32 · REAGRUPAR
  { tit: 'Todos a una', d: 3, r: 4, h: .25, plan: 'goteo', el: [], tiempo: 190, pos: [[-11, 16], [0, 24], [11, 16]] },
  { tit: 'Desperdigados', d: 4, r: 5, h: .25, plan: 'ataca', el: [e('trinchera', -5, 9), e('trinchera', 6, 7)], tiempo: 190 },
  { tit: 'Un minuto', modo: 'expres', d: 3, r: 3, h: .26, plan: 'todos', el: [e('trinchera', 0, 2)], tiempo: 75 },
  { tit: 'Como una piña', d: 5, r: 5, h: .28, plan: 'ataca', el: [e('trinchera', -7, 6), e('trinchera', 7, 6)], tiempo: 210 },
  // 33–36 · RODEAR
  { tit: 'Por los lados', d: 4, r: 3, h: .26, plan: 'aguanta', el: [e('trinchera', -4, -7), e('trinchera', 4, -7)], tiempo: 200 },
  { tit: 'La vuelta larga', d: 4, r: 4, h: .28, plan: 'aguanta', el: [e('trinchera', 0, -6), e('colina', -9, 0, { r: 3, h: 1.5 })], tiempo: 210 },
  { tit: 'Ahora te rodean', modo: 'emboscada', d: 4, r: 5, h: .26, plan: 'goteo', W: 16, el: [e('trinchera', 0, -7), e('trinchera', 0, 7)], tiempo: 190 },
  { tit: 'La pinza', d: 5, r: 5, h: .3, plan: 'aguanta', el: [e('trinchera', 0, -6), e('colina', 8, 3, { r: 3, h: 1.6 })], tiempo: 220 },
  // 37–39 · LA HIERBA ALTA
  { tit: 'Hierba alta', d: 3, r: 4, h: .26, plan: 'ataca', el: [e('hierba', 0, 4)], tiempo: 190 },
  { tit: 'Emboscada en la hierba', d: 4, r: 5, h: .28, plan: 'goteo', el: [e('hierba', -7, 3), e('hierba', 7, 3)], tiempo: 200 },
  { tit: 'La colina es suya', d: 5, r: 5, h: .31, plan: 'ataca', el: [e('colina', 0, -5, { r: 4.6, rz: 3.2, h: 2.2 }), e('hierba', -7, 5), e('trinchera', 6, 7)], tiempo: 220 },
  // 40–42 · EL RÍO Y EL VIENTO
  { tit: 'El río', d: 4, r: 5, h: .3, plan: 'ataca', el: [e('rio', 0, 0)], tiempo: 200 },
  { tit: 'Día de viento', d: 4, r: 4, h: .3, plan: 'ataca', clima: 'viento', el: [e('trinchera', 0, 3)], tiempo: 200 },
  { tit: 'Contra el viento', d: 5, r: 5, h: .32, plan: 'aguanta', clima: 'viento', vx: -1, el: [e('hierba', -6, 1), e('trinchera', 5, -6)], tiempo: 210 },
  // 43–45 · LA CESTA DE FLECHAS
  { tit: 'La cesta de flechas', d: 4, r: 6, h: .32, plan: 'goteo', el: [e('cesta', 0, 6)], tiempo: 200 },
  { tit: 'No para de llover flechas', d: 5, r: 6, h: .34, plan: 'ataca', el: [e('cesta', -7, 4), e('trinchera', 5, 6)], tiempo: 200 },
  { tit: 'La última cesta', d: 6, r: 6, h: .35, plan: 'ataca', el: [e('cesta', 0, 7), e('colina', -7, -3, { r: 3.4, h: 1.8 }), e('hierba', 7, 4)], tiempo: 230 },
  // 46–50 · LLEGAN LOS GUERREROS
  { tit: 'Llegan los guerreros', d: 5, r: 5, h: .32, plan: 'ataca', td: [G, A, A, G, A], tr: [A], tipos: [A, G], el: [], tiempo: 200 },
  { tit: 'Espadas por delante', d: 5, r: 6, h: .34, plan: 'ataca', td: [G, A, A, G, A], tr: [A], tipos: [A, G], el: [e('trinchera', 0, 6)], tiempo: 200 },
  { tit: 'Ahora los tienen ellos', d: 5, r: 6, h: .36, plan: 'ataca', td: [A, G, A, A, G], tr: [G, A, A], tipos: [A, G], el: [e('trinchera', 0, 7)], tiempo: 200 },
  { tit: 'Guerreros en la hierba', d: 5, r: 6, h: .38, plan: 'ataca', td: [G, A, A, G, A], tr: [G, A], tipos: [A, G], el: [e('hierba', 0, 3), e('colina', 9, 2, { r: 3, h: 1.5 })], tiempo: 210 },
  { tit: 'La gran batalla', modo: 'jefe', d: 7, r: 9, h: .44, plan: 'ataca', jefe: 1.3, jt: G, td: [G, A, A, G, A, A, G], tr: [A, A, G], tipos: [A, G], el: [e('colina', 0, 1, { r: 5, rz: 3.4, h: 2.3 }), e('trinchera', -8, 7), e('hierba', 8, 6), e('cesta', 7, 10)], tiempo: 260 },
];
// niveles CLAVE que ya se pueden jugar aunque falten los de en medio: el estreno de cada cosa, en el número en el que saldrá de verdad
const AG = { td: [G, A, A, G, A, A], tr: [G, A, A], tipos: [A, G] };
export const CLAVE = {
  90: { tit: 'La barricada', d: 5, r: 7, h: .36, plan: 'ataca', el: [e('barricada', -5, 5), e('barricada', 5, 5)], tiempo: 190, nu: 'Barricada', ...AG }, 105: { tit: '¡Que vienen rocas!', d: 5, r: 5, h: .32, plan: 'aguanta', pend: -3, el: [e('trinchera', -6, -6), e('trinchera', 6, -6)], ruedas: [{ t: 5, de: 1, tipo: 'roca' }, { t: 16, de: 1, tipo: 'roca' }, { t: 27, de: 1, tipo: 'roca' }, { t: 40, de: 1, tipo: 'roca' }, { t: 54, de: 1, tipo: 'roca' }], tiempo: 190, nu: 'Rocas rodantes', ...AG },
  145: { tit: 'Paja ardiendo', d: 6, r: 6, h: .38, plan: 'aguanta', pend: -3, td: [E, A, A, G, A, G], tr: [G, A, A], tipos: [A, G, E], el: [e('hierba', -6, 4), e('hierba', 6, 2)], ruedas: [{ t: 6, de: 1, tipo: 'paja' }, { t: 18, de: 1, tipo: 'paja' }, { t: 30, de: 1, tipo: 'paja' }, { t: 45, de: 1, tipo: 'paja' }], tiempo: 200, nu: 'Paja ardiendo' }, 160: { tit: 'El escudo con ruedas', d: 6, r: 7, h: .4, plan: 'aguanta', td: [G, A, A, E, A, G], tr: [A, A, G], tipos: [A, G, E], el: [e('mantelete', -6, -8), e('mantelete', 6, -8)], maq: [{ t: 'mantelmovil', x: 0, z: 15, de: 0 }], tiempo: 220, nu: 'Mantelete con ruedas' },
  185: { tit: 'Aceite hirviendo', modo: 'defensa', d: 6, r: 10, h: .44, ol: [2, 3, 4, 26, 27, 28, 50, 51, 52, 53], muroYo: 1, td: [A, A, G, A, E, G], tr: [G, X, G, A], tipos: [A, G, E, LN], el: [e('aceite', 0, 21)], tiempo: 170, nu: 'Aceite hirviendo' }, 195: { tit: 'El ariete', modo: 'asalto', d: 7, r: 6, h: .4, plan: 'goteo', muroRival: 1, rm: 2, td: [G, E, A, A, G, A, G], tr: [A, A, G], tipos: [A, G, E, X, LN], el: [], maq: [{ t: 'ariete', x: 0, z: 13, de: 0 }], tiempo: 250, nu: 'Ariete' },
  210: { tit: 'Cuidado con las minas', modo: 'defensa', d: 6, r: 10, h: .44, ol: [2, 3, 4, 26, 27, 28, 50, 51, 52, 53], muroYo: 1, td: [A, A, G, A, E, LN], tr: [G, E, G, A], tipos: [A, G, E, LN], el: [e('mina', -5, 7), e('mina', 0, 5), e('mina', 5, 7)], tiempo: 170, nu: 'Mina' }, 220: { tit: 'La línea de fuego', d: 6, r: 8, h: .44, plan: 'ataca', td: [E, A, A, LN, A, G], tr: [G, A, G], tipos: [A, G, E, LN], el: [e('ascuas', -6, 2), e('ascuas', 0, 2), e('ascuas', 6, 2)], tiempo: 200, nu: 'Línea de fuego' },
  60: { tit: 'Tu muralla', modo: 'defensa', d: 4, r: 5, h: .3, ol: [2, 4, 24, 26, 46], muroYo: 1, el: [], tiempo: 130, nu: 'Muralla', ...AG }, 68: { tit: 'Aguanta la puerta', modo: 'defensa', d: 5, r: 8, h: .34, ol: [2, 3, 22, 24, 26, 46, 48, 50], muroYo: 1, el: [e('jaula', 7, 4, { k: 1.8 }), e('colina', -8, 3, { r: 3.6, rz: 2.6, h: 1.6 })], tiempo: 160, nu: 'Prisioneros', ...AG },
  75: { tit: 'Flechas de fuego', d: 5, r: 5, h: .34, plan: 'ataca', el: [e('fogata', 0, 6)], tiempo: 180, nu: 'Fuego', td: [A], tr: [A], tipos: [A, G] }, 82: { tit: 'Quema los parapetos', d: 5, r: 5, h: .36, plan: 'aguanta', el: [e('fogata', 0, 4), e('mantelete', -6, -7), e('mantelete', 0, -8), e('mantelete', 6, -7)], tiempo: 190, nu: 'Parapetos', ...AG },
  88: { tit: 'Fuego bajo la lluvia', d: 5, r: 6, h: .36, plan: 'ataca', clima: 'lluvia', el: [e('fogata', 0, 5), e('trinchera', -7, 6), e('trinchera', 7, 6)], tiempo: 200, nu: 'La lluvia', ...AG }, 95: { tit: 'Barriles de brea', d: 5, r: 7, h: .3, plan: 'ataca', el: [e('barril', -5, 0), e('barril', 1, -2), e('barril', 7, 1), e('trinchera', 0, 9)], tiempo: 180, nu: 'Barriles', ...AG }, 110: { tit: 'El tambor de guerra', d: 5, r: 7, h: .4, plan: 'ataca', el: [e('tambor', 0, 4)], tiempo: 190, nu: 'Tambor', ...AG },
  115: { tit: 'El foso', modo: 'defensa', d: 5, r: 8, h: .4, ol: [2, 3, 4, 28, 29, 30, 54, 55], muroYo: 1, td: [A, A, G, A, G], tr: [G, G, A], el: [e('foso', 0, 13)], tiempo: 160, nu: 'Foso', tipos: [A, G] }, 135: { tit: 'Estacas en el camino', modo: 'defensa', d: 5, r: 8, h: .42, ol: [2, 3, 4, 26, 27, 28, 50, 51], muroYo: 1, td: [A, G, A, A, G], tr: [G, A, G], el: [e('pinchos', -5, 9), e('pinchos', 5, 9)], tiempo: 160, nu: 'Pinchos', tipos: [A, G] }, 155: { tit: 'Cuidado dónde pisas', modo: 'defensa', d: 6, r: 9, h: .42, ol: [2, 3, 4, 26, 27, 28, 50, 51, 52], muroYo: 1, td: [E, A, A, G, A, G], tr: [G, X, G, A], el: [e('trampa', -4, 6), e('trampa', 0, 5), e('trampa', 4, 6), e('trampa', -2, 8), e('trampa', 2, 8), e('foso', 0, 13)], tiempo: 170, nu: 'Trampas', tipos: [A, G, E] },
  120: { tit: 'Los prisioneros', modo: 'rescate', d: 4, r: 6, h: .38, plan: 'aguanta', el: [e('jaula', -8, 1, { k: 1.6 }), e('hierba', -6, 8), e('trinchera', 6, -6)], tiempo: 190, nu: 'Rescate', ...AG }, 100: { tit: 'La batalla del 100', modo: 'jefe', cambia: { t: 55, a: 'lluvia' }, d: 9, r: 11, h: .45, plan: 'ataca', jefe: 1.5, jt: G, el: [e('colina', 0, 0, { r: 5, rz: 3.6, h: 2.4 }), e('fogata', -8, 6), e('trinchera', 7, 7), e('barril', 5, -6)], tiempo: 260, W: 17, nu: 'Batalla épica', ...AG },
  130: { tit: 'Incursión de noche', modo: 'incursion', hora: 'noche', largo: 1.75, d: 5, r: 7, h: .3, plan: 'espera', quietos: true, velas: [[-7, 19, 0], [6, 8, 1], [-5, -3, 0], [4, -14, 1], [-7, -25, 0], [3, -38, 0], [-4, -40, 0]], el: [e('totem', -7, 15), e('totem', -2, -6), e('totem', 0, -36), e('hierba', 3, 36), e('hierba', 1, 22), e('hierba', -6, 5), e('hierba', 7, -21)], tiempo: 330, nu: 'Incursión', ...AG },
  140: { tit: 'Llegan los escuderos', d: 6, r: 7, h: .42, plan: 'ataca', td: [E, A, A, E, A, G], tr: [A, G, A], tipos: [A, G, E], el: [], tiempo: 200, nu: 'Escuderos' }, 150: { tit: 'La bandera', modo: 'bandera', d: 6, r: 7, h: .42, plan: 'ataca', td: [E, A, A, G, A, G], tr: [G, A, A], tipos: [A, G, E], el: [e('bandera', 0, 0), e('trinchera', 0, 7)], tiempo: 200, nu: 'La bandera' },
  165: { tit: 'Al asalto', modo: 'asalto', d: 7, r: 6, h: .4, plan: 'goteo', muroRival: 1, rm: 2, td: [E, A, A, G, A, A, G], tr: [A, A, G], tipos: [A, G, E], el: [e('fogata', 0, -8), e('mantelete', -7, -7), e('mantelete', 7, -7)], tiempo: 230, nu: 'Asalto' }, 172: { tit: '¡Escaleras!', modo: 'asalto', d: 7, r: 6, h: .4, plan: 'goteo', muroRival: 1, rm: 2, td: [X, E, A, G, G, A, G], tr: [A, A, G], tipos: [A, G, E, X], el: [e('mantelete', -7, -7), e('mantelete', 7, -7)], tiempo: 240, nu: 'Escaladores' }, 180: { tit: 'Llegan los lanceros', d: 7, r: 8, h: .44, plan: 'ataca', td: [LN, A, A, LN, A, E, G], tr: [G, A, E], tipos: [A, G, E, X, LN], el: [e('trinchera', 0, 7)], tiempo: 210, nu: 'Lanceros' },
  200: { tit: 'La batalla del 200', modo: 'jefe', d: 10, r: 12, h: .48, plan: 'aguanta', jefe: 1.6, jt: G, td: [E, A, LN, G, A, A, LN], tr: [G, A, E, A], tipos: [A, G, E, LN], el: [e('rio', 0, 0), e('colina', -8, 7, { r: 3.4, h: 1.8 }), e('tambor', 7, 7)], tiempo: 280, W: 18, nu: 'Batalla épica' }, 215: { tit: 'El caldero de veneno', d: 6, r: 8, h: .44, plan: 'goteo', td: [A, E, A, G, A, LN], tr: [G, A, E], tipos: [A, G, E, LN], el: [e('caldero', 0, 6), e('totem', -9, 9)], tiempo: 230, nu: 'Veneno' }, 240: { tit: 'Caballo contra caballo', quietos: true, tm: 2, d: 1, r: 1, h: .2, plan: 'aguanta', td: [C], tr: [C], tipos: [C], el: [], tiempo: 70, nu: 'Caballería' }, 242: { tit: 'Al galope', tm: 8, d: 2, r: 2, h: .3, plan: 'todos', td: [C, A], tr: [C, A], tipos: [A, C], el: [], tiempo: 150 }, 245: { tit: 'La carga', d: 7, r: 8, h: .46, plan: 'todos', td: [C, A, A, LN, G, C, A], tr: [A, G, A], tipos: [A, G, E, LN, C], el: [], tiempo: 200 },
  250: { tit: 'Rey de la Pradera', modo: 'asalto', d: 11, r: 11, h: .5, plan: 'goteo', muroRival: 1, rm: 3, td: [E, A, X, G, A, LN, C], tr: [A, G, A, E], tipos: [A, G, E, X, LN, C], el: [e('fogata', -5, -7), e('fogata', 5, -7), e('mantelete', 0, -8), e('tambor', 0, 6)], tiempo: 420, W: 18, nu: 'Conquista la región' },
};
export const ULTIMO = MANO.length, TOTAL = 250, NUEVO = { 1: 'Atacar', 6: 'Dirigir tropas', 10: 'Capitán', 11: 'Defender', 16: 'Retirada', 21: 'Muro de tierra', 25: 'La colina', 29: 'Reagrupar', 31: 'Contrarreloj', 33: 'Rodear', 35: 'Emboscada', 37: 'Hierba alta', 40: 'El río', 41: 'El viento', 43: 'Cesta de flechas', 46: 'Guerreros' };
export const jugable = (n) => n <= ULTIMO || !!CLAVE[n];
function arma(n, m, k = 1) {
  const tm = m.tm || tam(n), f = (AJUSTE[n] ?? 1) * k, r = [], tipos = m.tr || [A]; const nr = m.r;
  for (let i = 0; i < nr; i++) { const t = tipos[i % tipos.length]; const q = tm * TROPAS[t].n * f * (n < 3 ? 1 : i % 3 === 1 ? .85 : i % 3 === 2 ? 1.12 : 1), c = n < 3 ? tm : Math.max(1, Math.round(q)); r.push({ tipo: t, n: c, k: Math.max(.3, Math.min(1.5, q / c)), idx: i, muro: m.rm ? i < m.rm : false }); if (m.velas?.[i]) { const [X_, Z_, ro] = m.velas[i], o = r[r.length - 1]; o.vela = true; o.pos = { x: X_, z: Z_ }; if (ro) o.ronda = [{ x: X_ - 7, z: Z_ }, { x: X_ + 5, z: Z_ + 2 }]; } }   // k: lo que no cabe en el redondeo se ajusta con la vida
  if (m.jefe) r.push({ tipo: m.jt ?? A, n: 1, jefe: m.jefe, idx: nr }); m.el.forEach((x) => { if (x.t === 'jaula') x.n = Math.max(3, Math.round(tm * (x.k || 1.5))); });
  const td = m.td || [A], dados = Array.from({ length: m.d }, (_, i) => ({ tipo: td[i % td.length], n: Math.max(1, Math.round(tm * TROPAS[td[i % td.length]].n)), idx: i, ...(m.pos?.[i] ? { pos: { x: m.pos[i][0], z: m.pos[i][1] } } : {}) }));
  return { n, sal: m.sal || 0, tit: m.tit, modo: m.modo || 'batalla', h: m.h, plan: m.plan || 'ataca', oleadas: m.ol || null, W: m.W || 14, elem: m.el, largo: m.largo || 1, quietos: !!m.quietos, plano: !m.pend && !m.el.some((x) => x.t === 'colina' || x.t === 'rio'), pend: m.pend || 0, bio: m.bio || 'pradera', clima: m.clima || '', lento: m.bio === 'nieve' ? .85 : 1, muroYo: m.muroYo || 0, muroRival: m.muroRival || 0, tiempo: m.tiempo, rival: r, dados, tipos: m.tipos || [A], semilla: n * 7919 + 13, punt: [.4, .42, .45, .48, .5, .5, .5, .52, .52, .53, .54, .55, .56][n - 1] ?? Math.min(.82, .56 + n * .0024), vx: m.vx || 1, quiere: m.quiere || '', nu: m.nu || NUEVO[n] || '', premio: n % 100 === 0 ? 5 : 0, manual: !!m.manual, ruedas: m.ruedas || null, maq: m.maq || null, mision: m.mision || null, cambia: m.cambia || null, hora: m.hora || '', epica: n % 100 === 0 };
}
// ---------- generador: mezcla modo + terreno + piezas simétricas con sentido + tropas. El taller (pruebas/taller.mjs) lo simula con bots y ajusta la fuerza.
export const LLEGAN = [[A, 1], [G, 46], [E, 140], [X, 172], [LN, 180], [C, 240], [H, 330], [T, 360]];                                          // cuándo entra cada tropa: cada 25 al principio, luego más espaciadas
const lad = (r) => (r() < .5 ? -1 : 1);
const PLANT = [
  (r) => [e('trinchera', 0, 5 + r() * 2), e('trinchera', 0, -5 - r() * 2)], (r) => { const k = lad(r); return [e('trinchera', k * 7, 5), e('trinchera', -k * 7, -5)]; }, (r) => [e('trinchera', lad(r) * (2 + r() * 5), 6)], (r) => { const x = 5 + r() * 3; return [e('mantelete', -x, 6), e('mantelete', x, 6), e('mantelete', -x, -6), e('mantelete', x, -6)]; },
  (r) => [e('colina', 0, 0, { r: 3.4 + r() * 1.8, rz: 2.8 + r() * 1.2, h: 1.6 + r() * .8 })], (r) => { const x = 7 + r() * 2; return [e('colina', -x, 2, { r: 2.4 + r() * 1.2, h: 1.1 + r() * .8 }), e('colina', x, -2, { r: 2.4 + r() * 1.2, h: 1.1 + r() * .8 })]; }, (r) => { const x = (r() - .5) * 12; return [e('fogata', x, 8), e('fogata', -x, -8)]; }, (r) => { const x = 3 + r() * 4; return [e('barril', -x, -1), e('barril', x, 1), e('barril', 0, r() < .5 ? -5 : 4)]; },
  () => [e('hierba', -8, 1), e('hierba', 8, -1)], (r) => [e('hierba', lad(r) * 6, 6)], () => [e('rio', 0, 0)], (r) => [e('tambor', (r() - .5) * 12, .5)], (r) => [e('cesta', r() < .5 ? -8 : 8, 1)],
];
export function generar(n, sem = 0) {
  const r = rng(n * 104729 + sem * 31), el = [], usa = new Set(), ps = [...PLANT].sort(() => r() - .5).slice(0, 2 + (r() < .5 ? 1 : 0)); for (const p of ps) for (const x of p(r)) if (el.every((o) => o.t === 'rio' || x.t === 'rio' ? Math.abs(o.z - x.z) > 4.6 || o.t === x.t : Math.hypot(o.x - x.x, (o.z - x.z) * 1.3) > 6.2)) { el.push(x); usa.add(x.t); }
  const epica = n % 100 === 0, ciclo = ['batalla', 'defensa', 'batalla', 'expres', 'emboscada', 'asalto', 'batalla', 'bandera', 'contrarreloj', 'jefe'], modo = epica ? 'jefe' : ciclo[n % 10], tipos = LLEGAN.filter(([, k]) => n >= k).map(([t]) => t), solo = n % 7 === 0 ? A : n % 14 === 3 ? tipos[(n / 14 | 0) % tipos.length] : null;
  const base = 6 + Math.min(18, Math.floor(Math.pow(n, .55))), h = Math.min(1, .35 + Math.log10(n / 20 + 1) * .4), mezcla = solo !== null ? [solo] : [A, ...tipos.slice(-3).sort(() => r() - .5), tipos[(r() * tipos.length) | 0]];
  const m = { tit: MODOS[modo].n, modo, d: base + (epica ? 3 : 0), r: base + (epica ? 5 : 1) + (r() * 3 | 0), h, plan: ['ataca', 'aguanta', 'todos', 'goteo', 'espera'][(r() * 5) | 0], el: modo === 'emboscada' ? el.filter((x) => Math.hypot(x.x, x.z) > 5) : modo === 'bandera' ? [e('bandera', 0, 0), ...el.filter((x) => Math.hypot(x.x, x.z) > 4.2 && x.t !== 'rio')] : el, tiempo: { expres: 60, contrarreloj: 120, asalto: 240, defensa: 170 }[modo] || 210, bio: 'pradera', pend: r() < .25 ? (r() < .5 ? 3 : -3) : 0, tr: mezcla, td: mezcla, tipos, W: base > 14 ? 18 : 14 };
  if (modo === 'defensa') { m.muroYo = 1 + Math.min(4, Math.floor(n / 80)); m.r += 3; m.ol = Array.from({ length: m.r }, (_, i) => 2 + Math.floor(i / 3) * 17); } if (modo === 'asalto') { m.muroRival = 1 + Math.min(4, Math.floor(n / 80)); m.rm = 2; if (solo === null) m.td = [...mezcla, n >= 130 ? T : A]; else m.el = [...m.el, e('fogata', 0, -8)]; } if (modo === 'jefe') { m.jefe = epica ? 1.6 : 1.2; m.jt = n % 100 ? A : G; if (epica) { m.muroYo = 1 + Math.min(4, Math.floor(n / 150)); m.tiempo = 300; m.W = 18; m.tit = `La batalla del ${n}`; } }
  return m;
}
export function nivel(n, k = 1, sem = 0) { n = Math.max(1, n | 0); return arma(n, n <= ULTIMO ? MANO[n - 1] : CLAVE[n] || generar(n, sem), k); }
// ---------- sala de pruebas: todas las tropas, para probar cómo se ganan unas a otras
const PRUEBAS = [
  { tit: 'De todo un poco', d: 8, r: 8, td: [A, A, G, E, LN, C, H, G], tr: [A, G, G, E, LN, C, A, H], h: .5, el: [e('trinchera', -6, 2), e('colina', 6, -1)], tiempo: 200 },
  { tit: 'Solo caballería', d: 6, r: 6, td: [C], tr: [C], h: .4, el: [], tiempo: 150, bio: 'desierto' }, { tit: 'Solo guerreros', d: 6, r: 6, td: [G], tr: [G], h: .4, el: [], tiempo: 150, bio: 'otono' },
  { tit: 'Caballos contra lanzas', d: 5, r: 5, td: [LN, LN, A], tr: [C], h: .4, plan: 'todos', el: [], tiempo: 150 }, { tit: 'Escudos y flechas', d: 6, r: 7, td: [E, A, A], tr: [G, A], h: .4, el: [], tiempo: 160, bio: 'montana', pend: 2.5 },
  { tit: 'A quemar la muralla', modo: 'asalto', d: 9, r: 7, td: [T, G, A, E, T, G, A, C, G], tr: [A, A, G, E], rm: 2, muroRival: 2, h: .5, plan: 'goteo', el: [e('mantelete', -5, 0), e('mantelete', 5, 0)], tiempo: 220, bio: 'nieve' },
  { tit: 'Muralla de piedra', modo: 'defensa', d: 8, r: 14, td: [A, A, A, G, E, LN, A, H], tr: [G, C, T, A, G], muroYo: 3, h: .5, ol: [2, 2, 3, 18, 18, 20, 36, 36, 38, 54, 54, 56, 70, 70], el: [e('barril', -5, 3), e('barril', 5, 3)], tiempo: 170, bio: 'desierto' },
  { tit: 'Escaleras y caldero', modo: 'asalto', d: 8, r: 7, td: [X, A, G, X, E, A, G, A], tr: [A, A, G, E], rm: 2, muroRival: 1, h: .4, plan: 'goteo', el: [e('caldero', 0, 2)], tiempo: 240 },
  { tit: 'Foso, pinchos y trampas', modo: 'defensa', d: 6, r: 10, td: [A, A, G, A, E, G], tr: [G, A, G], muroYo: 2, h: .4, ol: [2, 3, 4, 26, 27, 28, 50, 51, 52, 53], el: [e('foso', 0, 13), e('pinchos', -5, 9), e('pinchos', 5, 9), e('trampa', -2, 6), e('trampa', 0, 5), e('trampa', 2, 6)], tiempo: 150 },
  { tit: 'Batalla gigante', d: 14, r: 15, td: [A, G, E, LN, A, C, H], tr: [A, G, E, C, A, LN, G], h: .6, plan: 'todos', el: [e('trinchera', -9, 4), e('trinchera', 9, -4), e('colina', 0, 0, { r: 5, h: 2.2 })], tiempo: 240, W: 18, grande: 24 },
];
export const NPRUEBAS = PRUEBAS.length;
export function prueba(i) { const m = PRUEBAS[i], N = arma(20, { ...m, tipos: [A, G, E, LN, C, H, T, X] }); const g = (m.grande || 10) / tam(20); N.rival.forEach((x) => { x.n = Math.max(2, Math.round(x.n * g / (AJUSTE[20] || 1))); }); N.dados.forEach((x) => { x.n = Math.max(2, Math.round(x.n * g)); }); N.prueba = i; N.n = 20; N.semilla = 500 + i; N.premio = 0; return N; }
// ---------- reto del día: el mismo para todos (sale de la fecha). Se juega solo con lo que te dan.
// R13 (Jose): muchos días no basta con ganar. Cada misión es una condición clara que se ve durante la batalla
const MISION = [
  { k: 'bajas', q: (n) => Math.max(1, Math.round(n * .15)), i: 'corazon', t: 'Casi intactos', d: (q) => `Gana y que caigan como mucho ${q} de los tuyos` },
  { k: 'tiempo', q: () => 75, i: 'crono', t: 'Con prisa', d: (q) => `Gana en menos de ${q} segundos` },
  { k: 'solo', q: () => C, i: 'caballo', t: 'Solo a caballo', d: () => 'Gana usando solo caballería' },
  { k: 'solo', q: () => A, i: 'arquero', t: 'Solo arqueros', d: () => 'Gana usando solo arqueros' },
  { k: 'solo', q: () => G, i: 'guerrero', t: 'Solo espadas', d: () => 'Gana usando solo guerreros' },
  { k: 'retirada', q: () => 0, i: 'retirada', t: 'Ni un paso atrás', d: () => 'Gana sin tocar «Retirada»' },
  { k: 'menos', q: () => .7, i: 'todos', t: 'Pocos pero valientes', d: () => 'Gana con mucha menos gente que ellos' },
];
export function reto(dia) { let h = 7; for (const c of dia) h = (h * 31 + c.charCodeAt(0)) >>> 0; const l = [20, 24, 27, 30, 32, 34, 36, 39, 42, 44, 45, 47, 48, 49, 75, 82, 88, 90, 95, 105, 110, 120], n = l[h % l.length], M = (h >> 5) % 3 ? MISION[(h >> 7) % MISION.length] : null, so = M?.k === 'solo'; let N = nivel(so ? [24, 27, 30, 36, 39, 48][h % 6] : n, M ? { bajas: .74, tiempo: .82, retirada: .9, menos: .62, solo: .92 }[M.k] : 1.0);
  if (so) { const t = M.q(), q = t === C ? .55 : 1; N.dados.forEach((d) => { d.n = Math.max(2, Math.round(d.n * (d.tipo === t ? 1 : q))); d.tipo = t; }); if (t === C) N.rival.forEach((d) => { if (d.tipo !== A) d.tipo = A; }); N.tipos = [t]; } if (M?.k === 'menos') N.dados = N.dados.slice(0, Math.max(2, Math.ceil(N.dados.length * .7)));
  const tot = N.dados.reduce((a, d) => a + d.n, 0); N.mision = M ? { k: M.k, q: M.q(tot), i: M.i, t: M.t, d: M.d(M.q(tot)) } : null; N.semilla = h % 99991; N.prueba = 'reto'; N.reto = true; N.sub = M ? M.t : N.tit; N.tit = 'Reto del día'; N.base = n; N.premio = 0; return N; }
