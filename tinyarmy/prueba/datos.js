// TinyArmy P7 · lo que se guarda, la economía y el mapa del mundo. Todo lo que se pueda ajustar con números está AQUÍ.
import * as L from './niveles.js'; import { TROPAS, ARQUERO } from './sim.js';
export const Q = new URLSearchParams(location.search);
export const guarda = (k, v) => { try { localStorage.setItem('ta7_' + k, JSON.stringify(v)); } catch (e) {} }, lee = (k, d) => { try { const v = localStorage.getItem('ta7_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
export const D = { nivel: +(Q.get('nivel') || lee('nivel', 1)), monedas: lee('monedas', 5), estrellas: lee('estrellas', {}), vistos: lee('vistos', []), listos: lee('listos', 0), cama: lee('cama', []), usaVet: lee('usaVet', true), muro: lee('muro', 1), vMus: lee('vMus', .7), vSon: lee('vSon', .8), vib: lee('vib', true), tumbado: lee('tumbado', false), zurdo: lee('zurdo', false), fallos: lee('fallos', {}), mej: lee('mej', {}), cartas: lee('cartas', {}), sobres: lee('sobres', 0), graf: lee('graf', 'auto'), hora: lee('hora', 'auto'), batallas: lee('batallas', 0), reto: lee('reto', ''), abierto: lee('abierto', false) };
export const salva = () => { for (const k in D) guarda(k, D[k]); };
// ---- regiones: se abren con un % de las estrellas de la anterior (de las que haya diseñadas en ese momento). lon/lat = sitio en el mapa
export const PIDE = .6;
export const REGIONES = [
  { id: 'pradera', n: 'La Pradera', de: 'Clanes bárbaros', ico: 'casco', lon: 15, lat: 52.6, niveles: 300, gana: 'Guerreros, escuderos, lanceros y caballería', d: 'Tu clan empieza aquí, con un solo arquero. Clan a clan, la pradera será tuya.' },
  { id: 'galia', n: 'La Galia', de: 'Tribus galas', ico: 'g_neolitico', lon: 1.6, lat: 47.6, niveles: 300, gana: 'Jinete con cuerno: anima a los de su lado', d: 'Bosques cerrados, aldeas con empalizada y emboscadas entre los árboles.' },
  { id: 'iberia', n: 'Iberia', de: 'Íberos y celtas', ico: 'toro', lon: -4.5, lat: 40, niveles: 300, gana: 'Honderos de las islas', d: 'Castros en lo alto: aquí se pelea cuesta arriba.' },
  { id: 'cartago', n: 'Cartago', de: 'Cartagineses', ico: 'g_elefante', lon: 9.2, lat: 34.2, niveles: 300, gana: 'Elefante de guerra', d: 'Costa, puertos y elefantes. Mejor no estar delante.' },
  { id: 'roma', n: 'Roma', de: 'Legiones romanas', ico: 'g_coliseo', lon: 12.8, lat: 42.4, niveles: 400, gana: 'Legionarios en tortuga y ariete', d: 'Murallas de piedra y legiones que no rompen la fila.' },
  { id: 'grecia', n: 'Grecia', de: 'Ciudades griegas', ico: 'g_partenon', lon: 23.2, lat: 38.8, niveles: 300, gana: 'Hoplitas: el muro de lanzas', d: 'Pasos estrechos entre montañas y el mar.' },
  { id: 'egipto', n: 'Egipto', de: 'Ejército del faraón', ico: 'g_piramide', lon: 30.6, lat: 27.4, niveles: 400, gana: 'Carro de guerra', d: 'Desierto, el Nilo y carros a toda velocidad.' },
  { id: 'persia', n: 'Persia', de: 'Los Inmortales', ico: 'g_persepolis', lon: 51, lat: 32.4, niveles: 400, gana: 'Arqueros Inmortales y camellos', d: 'El ejército más grande del mundo antiguo te está esperando.' },
];
export const jugables = () => [...Array.from({ length: L.ULTIMO }, (_, i) => i + 1), ...Object.keys(L.CLAVE).map(Number)];
export const totalEst = () => Object.values(D.estrellas).reduce((a, b) => a + b, 0), maxEst = () => jugables().length * 3, conquista = () => Math.round(totalEst() / maxEst() * 100);
// ---- mejoras por pieza: cada nivel pide tarjetas de esa pieza y monedas
export const PIEZAS = { arma: { n: 'Arco', n2: 'Arma', i: 'arco', d: '+6 % de daño' }, traje: { n: 'Traje', i: 'traje', d: '+6 % de vida' }, botas: { n: 'Botas', i: 'botas', d: '+4 % de velocidad' }, punteria: { n: 'Puntería', i: 'reto', d: 'Fallan menos flechas' } };
export const NMAX = 8, pideC = (n) => [3, 5, 8, 12, 17, 23, 30][n - 1] ?? 99, pideM = (n) => [6, 12, 20, 32, 48, 70, 100][n - 1] ?? 999;
export const nivelDe = (t, p) => (D.mej[t]?.[p] ?? 1), cartasDe = (t, p) => D.cartas[t + p] || 0;
export const mejoras = () => { const m = {}; for (const t in D.mej) { m[t] = {}; for (const p in D.mej[t]) m[t][p] = D.mej[t][p] - 1; } return m; }, punteria = () => .62 + .032 * (nivelDe(ARQUERO, 'punteria') - 1);
export const abiertas = () => TROPAS.map((_, t) => t).filter((t) => [1, 25, 120, 180, 240, 330, 360][t] <= Math.max(D.nivel, ...Object.keys(D.estrellas).map(Number), 1));
export function sortea() { const ts = abiertas(), t = ts[Math.random() < .6 ? 0 : (Math.random() * ts.length) | 0], ps = Object.keys(PIEZAS).filter((p) => p !== 'punteria' || TROPAS[t].lejos), p = ps[(Math.random() * ps.length) | 0]; D.cartas[t + p] = cartasDe(t, p) + 1; salva(); return [t, p]; }
// ---- supervivientes: los que no han recibido ni una flecha pelean ya; con una herida descansan 1 batalla; con dos o más, 2
export const TOPE = 40;
export const enCama = () => D.cama.reduce((a, c) => a + c.n, 0);
export function pasaBatalla() { for (const c of D.cama) c.q--; let s = 0; D.cama = D.cama.filter((c) => { if (c.q > 0) return true; s += c.n; return false; }); D.listos = Math.min(TOPE, D.listos + s); return s; }
export function vuelven(p) { D.listos = Math.min(TOPE, D.listos + p.listos); if (p.leves) D.cama.push({ n: p.leves, q: 1 }); if (p.graves) D.cama.push({ n: p.graves, q: 2 }); while (enCama() > TOPE) D.cama.shift(); }
// ---- hora del móvil
export const horaAhora = () => { const h = new Date(); return Q.has('hora') ? +Q.get('hora') : h.getHours() + h.getMinutes() / 60; };
export const REG = [2, 3, 4, 5, 6, 8, 0], hoy = (d = 0) => { const f = new Date(Date.now() - d * 864e5); return `${f.getFullYear()}-${f.getMonth() + 1}-${f.getDate()}`; };
