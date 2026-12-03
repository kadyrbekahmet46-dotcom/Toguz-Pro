"use strict";
/*
 * Партиялардан оқу қорын жинау: сайттағы формат ({v:2,g,b}).
 * Ереже: тек жеңіспен аяқталған партияның жеңген жағының жүрістері,
 * әрі статикалық баға бойынша үздіктен 160 сантиқазаннан артық
 * жоғалтпайтын «дұрыс» жүрістер ғана жазылады.
 */
const path = require("path");
const fs = require("fs");
const vm = require("vm");
// Жобаның package.json ішінде "type":"module", сондықтан engine.js-ті require ету
// бос модуль қайтарады: браузерлік скрипт ретінде vm-мен жүктейміз.
function loadEngine() {
  const file = path.join(__dirname, "..", "..", "engine.js");
  const sandbox = { module: { exports: {} }, exports: {}, console: console, performance: performance };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file });
  return sandbox.module.exports;
}
const TZ = loadEngine();

const V = 2;
const keyOf = (s) => s.p.join() + "|" + s.k + "|" + s.t + "|" + s.turn;

function ok(s, i) {
  const sc = TZ.root(s, 1);
  if (!sc.length) return true;
  const flip = s.turn === 1;
  const val = (x) => (flip ? -x.v : x.v);
  const best = val(sc[0]);
  const p = sc.find((x) => x.i === i);
  return !p || best - val(p) <= 160;
}

// Жазбаны тексеріп ойнау; заңсыз жүріс немесе аяқталмаған партия — null.
function replay(mv) {
  const s = TZ.init();
  const seq = [];
  for (const p of mv) {
    if (s.over) break;
    if (!(p >= 1 && p <= 9)) return null;
    if (s.p[s.turn * 9 + p - 1] <= 0) return null;
    seq.push({ pos: TZ.cl(s), pit: p - 1, side: s.turn });
    TZ.mov(s, p - 1);
  }
  if (!s.over) return null;
  const w = s.k[0] > s.k[1] ? 0 : s.k[1] > s.k[0] ? 1 : -1;
  if (w < 0) return null;
  return { winner: w, seq: seq, k: s.k };
}

function build(games) {
  const b = {};
  let g = 0, skip = 0;
  for (const mv of games) {
    const r = replay(mv);
    if (!r) { skip++; continue; }
    g++;
    for (const t of r.seq) {
      if (t.side !== r.winner) continue;
      if (!ok(t.pos, t.pit)) continue;
      const k = keyOf(t.pos), o = b[k] || (b[k] = {});
      o[t.pit + 1] = (o[t.pit + 1] || 0) + 3;
    }
  }
  return { v: V, g: g, b: b, skip: skip };
}

module.exports = { build: build, replay: replay };
