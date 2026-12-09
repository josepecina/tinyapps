// TinyArmy · simulación de batalla DETERMINISTA (misma semilla + mismas órdenes = misma batalla).
// Sin three.js: sirve igual en el navegador, en node (pruebas de equilibrio) y en la app final.
export const DT = 1 / 30;
export const SOLDIER = 0, ARCHER = 1;
export const PLAYER = 0, ENEMY = 1;

export const CFG = {
  cpInicial: 6,                 // puntos de mando por batalla
  espaciado: 0.85,              // metros entre muñecos en formación
  tiempoMax: 240,               // s; si se acaba, gana quien tenga más vida
  tropa: [
    // soldado: espada y escudo
    { vida: 100, vel: 2.6, dano: 20, cad: 1.0, alcance: 1.05, busca: 8, escudo: 0.4 },
    // arquero: alcance ~8 cuerpos
    { vida: 45, vel: 2.4, dano: 12, cad: 1.9, alcance: 12, busca: 12, melee: 6, acierto: 0.85 },
  ],
  bonusAltura: 0.07,            // +7 % de alcance por metro de altura (arqueros en la colina)
  carga: 24,
  esperaRival: 9,               // s que espera el rival antes de avanzar (te da tiempo a dar las primeras órdenes)                    // el rival (modo ATACAR) espera colocado hasta que te acercas a esta distancia
};

// Misma fórmula que el campo de Blender (tropas_y_campo.py · altura)
export function altura(x, z) {
  let h = 2.6 * Math.exp(-((x - 15) ** 2 + (z + 31) ** 2) / 230);
  h += 1.6 * Math.exp(-((x + 27) ** 2 + (z - 36) ** 2) / 170);
  h += 0.12 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
  const rx = -36 + 4 * Math.sin(z * 0.07), d = Math.abs(x - rx);
  if (d < 6) h -= 1.1 * (1 - (d / 6) ** 2);
  return h;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const MAXU = 1400;
const W = 150, D = 190, X0 = -75, Z0 = -95;
const FC = 1, FCOLS = Math.ceil(W / FC), FROWS = Math.ceil(D / FC);   // rejilla fina (choques, cuerpo a cuerpo)
const CC = 4, CCOLS = Math.ceil(W / CC), CROWS = Math.ceil(D / CC);   // rejilla gruesa (buscar enemigos)

export function crearBatalla({ modo = 'atacar', semilla = 1, porBloque = 100 } = {}) {
  const S = {
    modo, semilla, tick: 0, t: 0, rnd: rng(semilla), n: 0, porBloque,
    x: new Float32Array(MAXU), z: new Float32Array(MAXU), px: new Float32Array(MAXU), pz: new Float32Array(MAXU),
    a: new Float32Array(MAXU), hp: new Float32Array(MAXU), cd: new Float32Array(MAXU),
    team: new Uint8Array(MAXU), type: new Uint8Array(MAXU), blk: new Int16Array(MAXU),
    alive: new Uint8Array(MAXU), tgt: new Int32Array(MAXU).fill(-1), mov: new Float32Array(MAXU),
    atk: new Float32Array(MAXU).fill(9), hit: new Float32Array(MAXU).fill(9), dead: new Float32Array(MAXU).fill(-1),
    sx: new Float32Array(MAXU), sz: new Float32Array(MAXU),   // hueco en la formación
    blocks: [], arrows: [], ev: [], momentos: [], visto: new Set(), log: [],
    cp: CFG.cpInicial, resultado: null, oleadas: [], oleada: 0,
    fHead: new Int32Array(FCOLS * FROWS), cHead: new Int32Array(CCOLS * CROWS), next: new Int32Array(MAXU), cnext: new Int32Array(MAXU),
  };
  const P = porBloque;
  if (modo === 'atacar') {
    // tú (abajo): 2 bloques de soldados delante, 3 de arqueros detrás
    bloque(S, PLAYER, SOLDIER, -7, 18, P); bloque(S, PLAYER, SOLDIER, 7, 18, P);
    bloque(S, PLAYER, ARCHER, -14, 28, P); bloque(S, PLAYER, ARCHER, 0, 28, P); bloque(S, PLAYER, ARCHER, 14, 28, P);
    // rival (arriba, colocado): 2 de soldados delante y 3 de arqueros detrás (uno en la colina)
    bloque(S, ENEMY, SOLDIER, -8, -13, P); bloque(S, ENEMY, SOLDIER, 8, -14, P);
    bloque(S, ENEMY, ARCHER, -16, -25, P); bloque(S, ENEMY, ARCHER, 0, -27, P); bloque(S, ENEMY, ARCHER, 15, -30, P);
  } else {
    // DEFENDER: te colocas en el centro y el rival llega por oleadas desde arriba
    bloque(S, PLAYER, SOLDIER, -12, 8, P); bloque(S, PLAYER, SOLDIER, 0, 8, P); bloque(S, PLAYER, SOLDIER, 12, 8, P);
    bloque(S, PLAYER, ARCHER, -6.5, 18, P); bloque(S, PLAYER, ARCHER, 6.5, 18, P);
    S.oleadas = [
      { t: 3, txt: 'Oleada 1 · soldados por la izquierda', b: [[SOLDIER, -18, -46], [SOLDIER, -4, -50]] },
      { t: 38, txt: 'Oleada 2 · arqueros por el centro', b: [[ARCHER, -8, -48], [ARCHER, 8, -48]] },
      { t: 75, txt: 'Oleada 3 · todo a la vez por la derecha', b: [[SOLDIER, 14, -46], [ARCHER, 4, -54]] },
    ];
  }
  for (let i = 0; i < S.n; i++) { S.px[i] = S.x[i]; S.pz[i] = S.z[i]; }
  return S;
}

function bloque(S, team, type, cx, cz, n) {
  const b = { id: S.blocks.length, team, type, u: [], ax: cx, az: cz, dir: team === PLAYER ? Math.PI : 0,
              cx, cz, vivos: n, total: n, orden: { k: 'auto' }, activo: team === PLAYER || S.modo === 'defender', vx: 0, vz: 0 };
  const cols = type === ARCHER ? Math.ceil(Math.sqrt(n * 2)) : Math.ceil(Math.sqrt(n * 1.3));
  const rows = Math.ceil(n / cols), sp = CFG.espaciado;
  for (let k = 0; k < n; k++) {
    const i = S.n++;
    const c = k % cols, r = Math.floor(k / cols);
    S.sx[i] = (c - (cols - 1) / 2) * sp + (r % 2 ? sp * 0.25 : 0);
    S.sz[i] = (r - (rows - 1) / 2) * sp;
    const [wx, wz] = rot(S.sx[i], S.sz[i], b.dir);
    S.x[i] = cx + wx + (S.rnd() - 0.5) * 0.15; S.z[i] = cz + wz + (S.rnd() - 0.5) * 0.15;
    S.a[i] = b.dir; S.team[i] = team; S.type[i] = type; S.blk[i] = b.id; S.alive[i] = 1;
    S.hp[i] = CFG.tropa[type].vida; S.cd[i] = S.rnd() * 1.5;
    b.u.push(i);
  }
  S.blocks.push(b);
  return b;
}

function rot(x, z, a) { // forward = (sin a, cos a); la fila (eje x local) gira con ella
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

// ------------------------------------------------------------------ órdenes del jugador
export function ordenar(S, bid, cmd) {
  const b = S.blocks[bid];
  if (!b || b.team !== PLAYER || b.vivos === 0 || S.cp <= 0 || S.resultado) return false;
  if (cmd.k === 'atacar') { const t = S.blocks[cmd.b]; if (!t || t.team === PLAYER || t.vivos === 0) return false; }
  S.cp--; b.orden = { ...cmd }; S.log.push({ tick: S.tick, bid, cmd: { ...cmd } });
  for (const i of b.u) S.tgt[i] = -1;
  return true;
}

// ------------------------------------------------------------------ un paso de simulación
export function paso(S) {
  if (S.resultado) return;
  S.tick++; S.t += DT;
  for (let i = 0; i < S.n; i++) { S.px[i] = S.x[i]; S.pz[i] = S.z[i]; }
  oleadas(S);
  rejillas(S);
  bloques(S);
  for (let i = 0; i < S.n; i++) if (S.alive[i]) unidad(S, i);
  separar(S);
  flechas(S);
  momentos(S);
  fin(S);
}

function oleadas(S) {
  const o = S.oleadas[S.oleada];
  if (!o || S.t < o.t) return;
  for (const [type, cx, cz] of o.b) {
    const start = S.n; bloque(S, ENEMY, type, cx, cz, S.porBloque);
    for (let i = start; i < S.n; i++) { S.px[i] = S.x[i]; S.pz[i] = S.z[i]; }
  }
  S.momentos.push({ k: 'oleada', txt: o.txt, x: o.b[0][1], z: o.b[0][2] + 10, lento: true });
  S.oleada++;
}

function rejillas(S) {
  S.fHead.fill(-1); S.cHead.fill(-1);
  for (let i = 0; i < S.n; i++) {
    if (!S.alive[i]) continue;
    const fc = cellF(S.x[i], S.z[i]); S.next[i] = S.fHead[fc]; S.fHead[fc] = i;
    const cc = cellC(S.x[i], S.z[i]); S.cnext[i] = S.cHead[cc]; S.cHead[cc] = i;
  }
}
const clampi = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
function cellF(x, z) { return clampi(Math.floor((z - Z0) / FC), 0, FROWS - 1) * FCOLS + clampi(Math.floor((x - X0) / FC), 0, FCOLS - 1); }
function cellC(x, z) { return clampi(Math.floor((z - Z0) / CC), 0, CROWS - 1) * CCOLS + clampi(Math.floor((x - X0) / CC), 0, CCOLS - 1); }

function masCercano(S, i, r, soloBloque = -1) {
  const x = S.x[i], z = S.z[i], tm = S.team[i];
  let best = -1, bd = r * r;
  const fine = r <= 2.5;
  const C = fine ? FC : CC, cols = fine ? FCOLS : CCOLS, rows = fine ? FROWS : CROWS;
  const head = fine ? S.fHead : S.cHead, nx = fine ? S.next : S.cnext;
  const c0 = clampi(Math.floor((x - r - X0) / C), 0, cols - 1), c1 = clampi(Math.floor((x + r - X0) / C), 0, cols - 1);
  const r0 = clampi(Math.floor((z - r - Z0) / C), 0, rows - 1), r1 = clampi(Math.floor((z + r - Z0) / C), 0, rows - 1);
  for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) {
    for (let j = head[rr * cols + cc]; j !== -1; j = nx[j]) {
      if (S.team[j] === tm) continue;
      if (soloBloque >= 0 && S.blk[j] !== soloBloque) continue;
      const dx = S.x[j] - x, dz = S.z[j] - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = j; }
    }
  }
  return best;
}

function cercanoEnBloque(S, i, b) {
  let best = -1, bd = 1e9;
  for (const j of b.u) {
    if (!S.alive[j]) continue;
    const dx = S.x[j] - S.x[i], dz = S.z[j] - S.z[i], d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = j; }
  }
  return best;
}

const alcance = (S, i) => CFG.tropa[ARCHER].alcance * (1 + CFG.bonusAltura * Math.max(0, altura(S.x[i], S.z[i])));

function bloqueCercano(S, b, filtro) {
  let best = null, bd = 1e9;
  for (const o of S.blocks) {
    if (o.team === b.team || o.vivos === 0 || (filtro && !filtro(o))) continue;
    const d = (o.cx - b.cx) ** 2 + (o.cz - b.cz) ** 2;
    if (d < bd) { bd = d; best = o; }
  }
  return best ? { o: best, d: Math.sqrt(bd) } : null;
}

function bloques(S) {
  for (const b of S.blocks) {
    if (b.vivos === 0) continue;
    let sx = 0, sz = 0, n = 0;
    for (const i of b.u) if (S.alive[i]) { sx += S.x[i]; sz += S.z[i]; n++; }
    const ocx = b.cx, ocz = b.cz;
    b.cx = sx / n; b.cz = sz / n; b.vx = (b.cx - ocx) / DT; b.vz = (b.cz - ocz) / DT;
    const T = CFG.tropa[b.type];
    let gx = b.ax, gz = b.az, o = b.orden;
    if (o.k === 'atacar' && S.blocks[o.b].vivos === 0) o = b.orden = { k: 'auto' };
    if (b.team === ENEMY && !b.activo) {
      const pc = bloqueCercano(S, b);
      if ((pc && pc.d < CFG.carga) || S.t > CFG.esperaRival) { b.activo = true; for (const ob of S.blocks) if (ob.team === ENEMY && Math.hypot(ob.cx - b.cx, ob.cz - b.cz) < 22) ob.activo = true; }
    }
    if (o.k === 'mover') { gx = o.x; gz = o.z; if (Math.hypot(b.ax - gx, b.az - gz) < 0.5) b.orden = { k: 'quieto' }; }
    else if (o.k === 'atacar' || (o.k === 'auto' && b.activo && b.team === ENEMY)) {
      let tb;
      if (o.k === 'atacar') tb = { o: S.blocks[o.b], d: Math.hypot(S.blocks[o.b].cx - b.cx, S.blocks[o.b].cz - b.cz) };
      else if (b.team === ENEMY && b.type === SOLDIER) tb = bloqueCercano(S, b, (x) => x.type === ARCHER && Math.hypot(x.cx - b.cx, x.cz - b.cz) < 34) || bloqueCercano(S, b);
      else tb = bloqueCercano(S, b);
      if (tb) {
        if (b.type === SOLDIER) { gx = tb.o.cx; gz = tb.o.cz; }
        else if (b.team === ENEMY && S.modo === 'atacar' && o.k === 'auto' && S.blocks.some((x) => x.team === ENEMY && x.type === SOLDIER && x.vivos > 0)) { gx = b.ax; gz = b.az; } // sus arqueros no se mueven mientras les queden soldados
        else {
          const R = CFG.tropa[ARCHER].alcance - 2;
          if (tb.d > R) { const k = (tb.d - R) / tb.d; gx = b.ax + (tb.o.cx - b.cx) * k; gz = b.az + (tb.o.cz - b.cz) * k; }
        }
      }
    }
    const dx = gx - b.ax, dz = gz - b.az, d = Math.hypot(dx, dz);
    const lag = Math.hypot(b.cx - b.ax, b.cz - b.az);
    if (d > 0.3) {
      const v = Math.min(d, T.vel * 0.92 * DT * (lag > 4 ? 0.25 : 1));
      b.ax += dx / d * v; b.az += dz / d * v;
      if (d > 2) b.dir = angLerp(b.dir, Math.atan2(dx, dz), 0.04);
    }
  }
}

function angLerp(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; }

function unidad(S, i) {
  const b = S.blocks[S.blk[i]], T = CFG.tropa[S.type[i]], o = b.orden;
  S.cd[i] -= DT; S.atk[i] += DT; S.hit[i] += DT;
  if ((S.tick + i) % 8 === 0 || (S.tgt[i] >= 0 && !S.alive[S.tgt[i]])) buscar(S, i, b, o);
  const tg = S.tgt[i];
  let mx = 0, mz = 0, face = null;
  if (S.type[i] === SOLDIER) {
    if (tg >= 0) {
      const dx = S.x[tg] - S.x[i], dz = S.z[tg] - S.z[i], d = Math.hypot(dx, dz);
      face = Math.atan2(dx, dz);
      if (d <= T.alcance) { if (S.cd[i] <= 0) { golpe(S, i, tg, T.dano); S.cd[i] = T.cad; S.atk[i] = 0; } }
      else { mx = dx / d; mz = dz / d; }
    }
  } else {
    if (tg >= 0) {
      const dx = S.x[tg] - S.x[i], dz = S.z[tg] - S.z[i], d = Math.hypot(dx, dz);
      face = Math.atan2(dx, dz);
      if (d < 1.4) { if (S.cd[i] <= 0) { golpe(S, i, tg, T.melee); S.cd[i] = 1.2; S.atk[i] = 0; } }
      else if (d <= alcance(S, i)) { if (S.cd[i] <= 0) { disparar(S, i, tg, d); S.cd[i] = T.cad + S.rnd() * 0.4; S.atk[i] = 0; } }
      else { S.tgt[i] = -1; }
    }
  }
  if (!mx && !mz && !(tg >= 0 && face !== null && S.type[i] === ARCHER)) {
    // volver a su hueco en la formación
    const [wx, wz] = rot(S.sx[i], S.sz[i], b.dir);
    const gx = b.ax + wx - S.x[i], gz = b.az + wz - S.z[i], d = Math.hypot(gx, gz);
    if (d > 0.15) { const k = Math.min(1, d / 0.8); mx = gx / d * k; mz = gz / d * k; }
    if (face === null) face = d > 0.6 ? Math.atan2(gx, gz) : b.dir;
  }
  const sp = T.vel * DT;
  S.x[i] += mx * sp; S.z[i] += mz * sp;
  S.mov[i] = Math.hypot(mx, mz);
  if (face !== null) S.a[i] = angLerp(S.a[i], face, 0.25);
}

function buscar(S, i, b, o) {
  let t = -1;
  if (S.type[i] === SOLDIER) {
    t = masCercano(S, i, 1.8);                                    // si tiene a alguien encima, pelea
    if (t < 0) {
      if (o.k === 'atacar') t = cercanoEnBloque(S, i, S.blocks[o.b]);
      else if (o.k === 'quieto') t = masCercano(S, i, 3);
      else if (o.k === 'auto' && b.team === PLAYER) t = masCercano(S, i, 4.5);   // tus bloques sin orden: aguantan y se defienden
      else if (o.k === 'auto' && b.activo) t = masCercano(S, i, CFG.tropa[SOLDIER].busca);
    }
  } else {
    t = masCercano(S, i, 1.4);
    if (t < 0 && o.k !== 'mover' && (b.activo || b.team === PLAYER)) {
      const R = alcance(S, i);
      if (o.k === 'atacar') t = masCercano(S, i, R, o.b);
      if (t < 0) t = masCercano(S, i, R);
    }
  }
  S.tgt[i] = t;
}

function golpe(S, i, j, dano) {
  dano *= 0.85 + S.rnd() * 0.3;
  danar(S, j, dano, i);
}

function danar(S, j, dano, from) {
  if (!S.alive[j]) return;
  S.hp[j] -= dano; S.hit[j] = 0;
  S.ev.push({ k: 'golpe', i: j });
  if (S.hp[j] <= 0) {
    S.alive[j] = 0; S.dead[j] = S.t; S.blocks[S.blk[j]].vivos--;
    S.ev.push({ k: 'muere', i: j });
  }
}

function disparar(S, i, j, d) {
  const T = 0.45 + d / 24;
  // apunta adonde va a estar (velocidad del objetivo × tiempo de vuelo)
  const tx = S.x[j] + (S.x[j] - S.px[j]) / DT * T, tz = S.z[j] + (S.z[j] - S.pz[j]) / DT * T;
  S.arrows.push({ sx: S.x[i], sz: S.z[i], sy: altura(S.x[i], S.z[i]) + 0.75, tx, tz,
                  ty: altura(tx, tz) + 0.5, t: 0, T, j, team: S.team[i], fx: S.x[i], fz: S.z[i] });
  S.ev.push({ k: 'dispara', i });
}

function flechas(S) {
  const A = S.arrows, TA = CFG.tropa[ARCHER];
  let w = 0;
  for (let k = 0; k < A.length; k++) {
    const f = A[k]; f.t += DT;
    if (f.t < f.T) { A[w++] = f; continue; }
    const j = f.j;
    if (S.alive[j] && Math.hypot(S.x[j] - f.tx, S.z[j] - f.tz) < 1.6 && S.rnd() < TA.acierto) {
      let dano = TA.dano * (0.85 + S.rnd() * 0.3);
      if (S.type[j] === SOLDIER) { // escudo: -60 % si la flecha llega por delante
        const dx = f.fx - S.x[j], dz = f.fz - S.z[j], dl = Math.hypot(dx, dz) || 1;
        const dot = (Math.sin(S.a[j]) * dx + Math.cos(S.a[j]) * dz) / dl;
        if (dot > Math.cos(65 * Math.PI / 180)) { dano *= CFG.tropa[SOLDIER].escudo; S.ev.push({ k: 'escudo', i: j }); }
      }
      danar(S, j, dano, -1);
    } else S.ev.push({ k: 'clavada', x: f.tx + (S.rnd() - 0.5) * 1.2, z: f.tz + (S.rnd() - 0.5) * 1.2, sx: f.sx, sz: f.sz });
  }
  A.length = w;
}

function separar(S) {
  const R = 0.62, R2 = R * R;
  for (let i = 0; i < S.n; i++) {
    if (!S.alive[i]) continue;
    const x = S.x[i], z = S.z[i];
    const c0 = Math.floor((x - X0) / FC), r0 = Math.floor((z - Z0) / FC);
    for (let rr = r0 - 1; rr <= r0 + 1; rr++) {
      if (rr < 0 || rr >= FROWS) continue;
      for (let cc = c0 - 1; cc <= c0 + 1; cc++) {
        if (cc < 0 || cc >= FCOLS) continue;
        for (let j = S.fHead[rr * FCOLS + cc]; j !== -1; j = S.next[j]) {
          if (j <= i) continue;
          const dx = S.x[j] - S.x[i], dz = S.z[j] - S.z[i], d2 = dx * dx + dz * dz;
          if (d2 < R2 && d2 > 1e-6) {
            const d = Math.sqrt(d2), push = (R - d) * 0.5 / d;
            S.x[i] -= dx * push; S.z[i] -= dz * push; S.x[j] += dx * push; S.z[j] += dz * push;
          }
        }
      }
    }
    // límites del prado
    S.x[i] = clampi(S.x[i], -30, 30); S.z[i] = clampi(S.z[i], -70, 60);
  }
}

// Momentos clave → cámara lenta (2 s al 25 %) con aviso
function momentos(S) {
  for (const e of S.blocks) {
    if (e.vivos === 0) continue;
    for (const p of S.blocks) {
      if (p.vivos === 0 || p.team === e.team || e.type !== SOLDIER || p.type !== ARCHER) continue;
      const key = e.team === ENEMY ? 'p' + p.id : 'b' + e.team;
      if (S.visto.has(key)) continue;
      const dx = p.cx - e.cx, dz = p.cz - e.cz, d = Math.hypot(dx, dz);
      const acerca = (e.vx * dx + e.vz * dz) / (d || 1);
      if (d < 14 && acerca > 0.6) {
        S.visto.add(key);
        S.momentos.push(e.team === ENEMY
          ? { k: 'peligro', txt: '¡Sus soldados van a por tus arqueros!', x: p.cx, z: p.cz, b: p.id, lento: true }
          : { k: 'bien', txt: '¡Tus soldados llegan a sus arqueros!', x: p.cx, z: p.cz, b: p.id, lento: true });
      }
    }
  }
  for (const b of S.blocks) {
    const key = 'casi' + b.id;
    if (b.vivos > 0 && b.vivos <= b.total * 0.15 && !S.visto.has(key)) {
      S.visto.add(key);
      S.momentos.push({ k: b.team === PLAYER ? 'aviso' : 'bien', txt: b.team === PLAYER ? 'Un bloque tuyo está a punto de caer' : '¡Un bloque rival se rompe!', x: b.cx, z: b.cz, b: b.id, lento: false });
    }
  }
}

export function contar(S, team) {
  const r = [0, 0];
  for (let i = 0; i < S.n; i++) if (S.alive[i] && S.team[i] === team) r[S.type[i]]++;
  return r;
}

function fin(S) {
  if (S.tick % 15) return;
  const p = contar(S, PLAYER), e = contar(S, ENEMY), pt = p[0] + p[1], et = e[0] + e[1];
  const quedanOleadas = S.oleada < S.oleadas.length;
  if (pt === 0) S.resultado = 'derrota';
  else if (et === 0 && !quedanOleadas) S.resultado = 'victoria';
  else if (S.t > CFG.tiempoMax) {
    let hp = [0, 0]; for (let i = 0; i < S.n; i++) if (S.alive[i]) hp[S.team[i]] += S.hp[i];
    S.resultado = hp[0] >= hp[1] ? 'victoria' : 'derrota';
  }
}
