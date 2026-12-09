// TinyArmy v2 · lógica «a lo Food Hunt» (sin three.js, determinista).
// Arriba: el ejército rival en CARRILES; en cada carril, escuadrones en fila (el de delante es el que se puede atacar).
// Abajo: tus escuadrones en MONTONES; solo se toca el de arriba de cada montón. Un toque = salen y atacan solos.
// Cada tipo gana a otro (como un color): ⚔ soldados → 🏹 arqueros · 🏹 arqueros → ⚔ soldados.
// Cada muñeco tuyo tumba a UN rival. Si no hay a quién atacar, el escuadrón espera en el CAMPAMENTO (huecos limitados).
// Campamento lleno y llega otro que no puede atacar = derrota. Rival vacío = victoria.
export const SOLDIER = 0, ARCHER = 1;
export const GANA_A = { [SOLDIER]: ARCHER, [ARCHER]: SOLDIER };

export function crearPartida(nivel) {
  const P = {
    nivel: nivel.id, huecos: nivel.huecos,
    carriles: nivel.rival.map((c) => c.map(([t, n]) => ({ t, n, res: 0 }))),  // res = rivales ya «sentenciados»
    montones: nivel.tuyos.map((m) => m.map(([t, n]) => ({ t, n }))),
    campamento: [], resultado: null, motivo: '', trabajos: [],
  };
  return P;
}

// Reparte los muñecos de un escuadrón entre los rivales que puede tumbar.
// Un escuadrón rival ya sentenciado del todo (res == n) cuenta como caído: se mira el siguiente de su carril.
function repartir(P, t, n) {
  const objetivo = GANA_A[t], trabajos = [];
  for (let c = 0; c < P.carriles.length && n > 0; c++) {
    const fila = P.carriles[c];
    let f = 0; while (f < fila.length && fila[f].res >= fila[f].n) f++;
    const e = fila[f];
    if (!e || e.t !== objetivo) continue;
    const k = Math.min(n, e.n - e.res);
    e.res += k; n -= k;
    trabajos.push({ carril: c, fila: f, k, t });
  }
  return { trabajos, sobra: n };
}

function vaciarCampamento(P) {
  const salidas = [];
  let cambio = true;
  while (cambio) {
    cambio = false;
    for (let i = 0; i < P.campamento.length; i++) {
      const s = P.campamento[i];
      const r = repartir(P, s.t, s.n);
      if (r.trabajos.length) {
        salidas.push({ desde: s.id, trabajos: r.trabajos });
        s.n = r.sobra; cambio = true;
        if (s.n === 0) { P.campamento.splice(i, 1); i--; }
      }
    }
  }
  return salidas;
}

let sigId = 1;
// Tocar el montón m. Devuelve qué pasa (para animarlo) o null si no se puede.
export function tocar(P, m) {
  if (P.resultado) return null;
  const mon = P.montones[m];
  if (!mon || !mon.length) return null;
  const s = mon.shift();
  const r = repartir(P, s.t, s.n);
  const out = { m, t: s.t, n: s.n, trabajos: r.trabajos, alCampamento: null, salidas: [] };
  if (r.sobra > 0) {
    if (P.campamento.length >= P.huecos) {
      P.resultado = 'derrota'; P.motivo = '¡El campamento está lleno!';
      out.sobraSinSitio = r.sobra;
      return out;
    }
    const c = { id: sigId++, t: s.t, n: r.sobra };
    P.campamento.push(c); out.alCampamento = c;
  }
  out.salidas = vaciarCampamento(P);
  comprobar(P);
  return out;
}

function quedanRivales(P) { return P.carriles.some((f) => f.some((e) => e.res < e.n)); }
function comprobar(P) {
  if (!quedanRivales(P)) { P.resultado = 'victoria'; return; }
  if (P.montones.every((m) => !m.length)) { P.resultado = 'derrota'; P.motivo = 'Te has quedado sin tropas'; }
}
export function totalRival(P) { let a = 0; for (const f of P.carriles) for (const e of f) a += e.n - e.res; return a; }

// ------------------------------------------------------------------ niveles (generados y comprobados con resolver.mjs)
export const NIVELES = [{"id": 1, "huecos": 4, "rival": [[[0, 6], [0, 6]], [[1, 6], [1, 6]]], "tuyos": [[[0, 6], [0, 6]], [[1, 6], [1, 6]]]}, {"id": 2, "huecos": 4, "rival": [[[1, 9], [0, 6]], [[1, 6], [0, 6]], [[1, 6], [0, 9]]], "tuyos": [[[1, 3], [1, 6], [0, 3], [0, 3]], [[1, 3], [0, 3], [0, 6], [0, 3]], [[1, 3], [0, 3], [1, 3], [1, 3]]]}, {"id": 3, "huecos": 4, "rival": [[[0, 6], [1, 9], [0, 6]], [[1, 9], [0, 9], [0, 6]], [[1, 6], [1, 9], [0, 6]]], "tuyos": [[[0, 3], [1, 9], [0, 3], [1, 6], [0, 6]], [[1, 3], [1, 6], [0, 9], [0, 3]], [[0, 3], [1, 3], [1, 6], [0, 6]]]}, {"id": 4, "huecos": 4, "rival": [[[1, 12], [0, 6], [1, 9], [1, 6]], [[0, 12], [1, 12], [1, 9], [0, 6]], [[1, 9], [0, 12], [0, 12], [0, 9]]], "tuyos": [[[1, 6], [0, 3], [1, 9], [0, 3], [0, 6], [1, 3], [0, 3]], [[1, 3], [1, 9], [0, 9], [1, 6], [0, 9], [0, 6], [1, 9]], [[0, 3], [1, 3], [0, 3], [1, 9], [0, 9], [0, 3]]]}, {"id": 5, "huecos": 4, "rival": [[[0, 9], [1, 6], [0, 12], [1, 12]], [[0, 12], [0, 9], [1, 12], [1, 9]], [[0, 12], [1, 12], [1, 12], [1, 6]], [[0, 6], [0, 12], [0, 9], [1, 12]]], "tuyos": [[[0, 9], [0, 9], [1, 9], [1, 3], [1, 3], [1, 3], [1, 3], [1, 3]], [[0, 3], [0, 9], [0, 6], [0, 6], [0, 3], [1, 6], [1, 9]], [[1, 6], [0, 3], [0, 6], [1, 6], [1, 6], [0, 3], [0, 6]], [[1, 9], [0, 3], [1, 9], [0, 9], [1, 3], [1, 3], [0, 6]]]}];
