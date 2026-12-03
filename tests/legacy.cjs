/* Бастапқы (2025 жылғы) қозғалтқыш — күш салыстыруы үшін ғана. tests/bench.cjs қолданады. */
"use strict";

const init = () => ({ p: Array(18).fill(9), k: [0, 0], t: [-1, -1], turn: 0, over: false });
const cl = (s) => ({ p: s.p.slice(), k: s.k.slice(), t: s.t.slice(), turn: s.turn, over: s.over });
const legal = (s) => {
  const r = [];
  for (let i = 0; i < 9; i++) if (s.p[s.turn * 9 + i] > 0) r.push(i);
  return r;
};
function drop(s, x) {
  if (x === s.t[0]) s.k[0]++;
  else if (x === s.t[1]) s.k[1]++;
  else s.p[x]++;
}
function mov(s, i) {
  const pl = s.turn,
    f = pl * 9 + i,
    n = s.p[f];
  s.p[f] = 0;
  let last;
  if (n === 1) {
    last = (f + 1) % 18;
    drop(s, last);
  } else {
    for (let k = 0; k < n; k++) drop(s, (f + k) % 18);
    last = (f + n - 1) % 18;
  }
  const opp = pl === 0 ? last >= 9 : last < 9;
  if (opp && last !== s.t[0] && last !== s.t[1]) {
    const c = s.p[last];
    if (c % 2 === 0) {
      s.k[pl] += c;
      s.p[last] = 0;
    } else if (
      c === 3 &&
      s.t[pl] < 0 &&
      last % 9 !== 8 &&
      (s.t[1 - pl] < 0 || s.t[1 - pl] % 9 !== last % 9)
    ) {
      s.t[pl] = last;
      s.k[pl] += 3;
      s.p[last] = 0;
    }
  }
  s.turn = 1 - pl;
  if (!legal(s).length) {
    for (let j = pl * 9; j < pl * 9 + 9; j++) {
      s.k[pl] += s.p[j];
      s.p[j] = 0;
    }
    s.over = true;
  }
  if (s.k[0] >= 82 || s.k[1] >= 82) s.over = true;
  return s;
}
function ev(s, pl) {
  const d0 = s.k[0] - s.k[1];
  let v;
  if (s.over) {
    v = d0 > 0 ? 1000 + d0 : d0 < 0 ? -1000 + d0 : 0;
  } else {
    let a = 0,
      b = 0;
    for (let i = 0; i < 9; i++) {
      a += s.p[i];
      b += s.p[9 + i];
    }
    v = d0 + 14 * (s.t[0] >= 0) - 14 * (s.t[1] >= 0) + 0.15 * (a - b);
  }
  return pl === 0 ? v : -v;
}
let DL = 1e18,
  AB = false,
  NC = 0;
function nm(s, d, a, b) {
  if (++NC % 512 === 0 && Date.now() > DL) AB = true;
  if (AB) return 0;
  if (s.over || d === 0) return ev(s, s.turn);
  let best = -1e9;
  const ch = legal(s)
    .map((i) => {
      const c = mov(cl(s), i);
      return { c, e: ev(c, s.turn) };
    })
    .sort((x, y) => y.e - x.e);
  for (const x of ch) {
    const v = -nm(x.c, d - 1, -b, -a);
    if (v > best) best = v;
    if (best > a) a = best;
    if (a >= b) break;
  }
  return best;
}
const root = (s, d) => legal(s).map((i) => ({ i, v: -nm(mov(cl(s), i), d - 1, -1e9, 1e9) }));
function think(s, ms, md) {
  DL = Date.now() + ms;
  let res = root(s, 2);
  for (let d = 3; d <= md; d++) {
    AB = false;
    const r = root(s, d);
    if (AB) break;
    res = r;
  }
  AB = false;
  DL = 1e18;
  return res;
}
const wp = (v) => 100 / (1 + Math.exp(-v / 14));

module.exports = { init, cl, legal, mov, ev, root, think, wp };
