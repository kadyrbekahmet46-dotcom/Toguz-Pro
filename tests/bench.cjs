/*
 * Қозғалтқыш сынағы мен күш өлшемі.
 *   node tests/bench.cjs            — ескіге қарсы 10 партия (100 мс/жүріс)
 *   node tests/bench.cjs 20 200     — 20 партия, 200 мс/жүріс
 */
"use strict";

const path = require("path");
const load = require("./load.cjs");

const NEW = load(path.join(__dirname, "..", "engine.js"));
const OLD = require("./legacy.cjs");

let failures = 0;
function check(ok, msg) {
  if (!ok) {
    failures++;
    console.error("✗ " + msg);
  }
}

/* ---------- 1. Ережеге қатысты қарапайым тексерістер ---------- */

const s0 = NEW.init();
check(s0.p.length === 18 && s0.p.every((x) => x === 9), "бастапқы 18 отауда 9 тас");
check(NEW.legal(s0).length === 9, "бастапқыда 9 жүріс");
for (let i = 0; i < 9; i++) {
  const c = NEW.cl(s0);
  NEW.mov(c, i);
  const total = c.p.reduce((a, b) => a + b, 0) + c.k[0] + c.k[1];
  check(total === 162, i + "-жүрістен кейін тас саны 162: " + total);
  check(c.turn === 1, "жүрістен кейін кезек ауысады");
}

// жалғыз тас келесі отауға түседі
{
  const s = NEW.init();
  s.p[0] = 0;
  s.p[1] = 1;
  const c = NEW.cl(s);
  NEW.mov(c, 1);
  check(c.p[2] === 10, "жалғыз тас келесі отауға барады, алынды: " + c.p[2]);
}

// жұп сан қазанға түседі
{
  const t = NEW.init();
  t.p = new Array(18).fill(0);
  t.p[0] = 1;
  t.p[8] = 2; // 8 -> 8,9
  t.p[9] = 3; // 9-отауда 4 тас (жұп) — қазанға
  t.p[17] = 1; // ойын жалғассын
  const d = NEW.cl(t);
  NEW.mov(d, 8);
  check(d.k[0] === 4 && d.p[9] === 0, "жұп сан қазанға түседі: к=" + d.k[0] + " p9=" + d.p[9]);
}

// тұздық: қарсыластың отауына дәл 3 тас түссе
{
  const t = NEW.init();
  t.p = new Array(18).fill(0);
  t.p[0] = 1;
  t.p[8] = 2; // 8 -> 8,9
  t.p[9] = 2; // 9-отауда 3 тас — тұздық
  t.p[17] = 1; // ойын жалғассын
  const d = NEW.cl(t);
  NEW.mov(d, 8);
  check(
    d.t[0] === 9 && d.k[0] === 3 && d.p[9] === 0,
    "3 тас тұздық жасайды: t=" + d.t[0] + " к=" + d.k[0]
  );
}

// атсырау: қарсылас жағында тас қалмаса — қалған тас қазанға кетеді
{
  const t = NEW.init();
  t.p = new Array(18).fill(0);
  t.p[0] = 3; // 0 -> 1,2,3 (бәрі өз жағында)
  t.k = [40, 39];
  const d = NEW.cl(t);
  NEW.mov(d, 0);
  check(
    d.over && d.k[0] === 43 && d.k[1] === 39 && d.p.every((x) => x === 0),
    "атсырау: қарсылас жағы бос — қалған тас қазанға түсті: " + d.k.join(":")
  );
}

// атсырату бағасы: қарсылас тасы азайған/отаулары босаған сайын өседі
const mkPos = (opp, pits) => {
  const s = NEW.init();
  s.p = new Array(18).fill(0);
  for (let i = 0; i < 8; i++) s.p[i] = 4;
  s.p[8] = 2;
  const per = Math.floor(opp / pits);
  const rest = opp % pits;
  for (let i = 0; i < pits; i++) s.p[9 + i] = per + (i < rest ? 1 : 0);
  return s;
};
{
  const w = [mkPos(36, 9), mkPos(16, 6), mkPos(4, 3), mkPos(1, 1)].map((s) =>
    NEW.asyW(s, 0)
  );
  check(
    w[0] < w[1] && w[1] < w[2] && w[2] < w[3],
    "атсырату бағасы тас азайғанда өседі: " + w.map((x) => Math.round(x)).join(" < ")
  );
}

// қазаннан артта қалсақ — атсырату жолы қымбат бағаланады
{
  const near = mkPos(6, 2);
  const far = mkPos(30, 9);
  near.k = far.k = [40, 10]; // алдамыз
  const ahead = NEW.ev0(near) - NEW.ev0(far);
  near.k = far.k = [10, 40]; // арттамыз
  const behind = NEW.ev0(near) - NEW.ev0(far);
  check(
    behind > ahead,
    "артта қалғанда атсырату бағасы күшейеді: " +
      Math.round(ahead) +
      " < " +
      Math.round(behind)
  );
}

/* ---------- 2. Өзін-өзі ойнау: тұрақтылық ---------- */

function playGame(engineW, engineB, ms, maxPly, randomPly) {
  const g = NEW.init();
  let ply = 0;
  while (!g.over && ply < maxPly) {
    let move;
    const legal = NEW.legal(g);
    if (ply < (randomPly || 0)) {
      // ашылуларды әртараптандыру: екі жақ та кездейсоқ жүреді
      move = legal[(Math.random() * legal.length) | 0];
    } else {
      const engine = g.turn === 0 ? engineW : engineB;
      const list = engine.think(NEW.cl(g), ms, 14);
      if (!list || !list.length) break;
      move = list[0].i;
    }
    if (!(move >= 0 && move < 9)) break;
    NEW.mov(g, move);
    ply++;
    const total = g.p.reduce((a, b) => a + b, 0) + g.k[0] + g.k[1];
    if (total !== 162) {
      check(false, "ойын ортасында тас саны бұзылды: " + total);
      break;
    }
  }
  return { g, ply };
}

console.log("— өзін-өзі ойнау (жаңа қозғалтқыш, 2 партия) —");
for (let i = 0; i < 2; i++) {
  const { g, ply } = playGame(NEW, NEW, 60, 400);
  console.log(
    `  партия ${i + 1}: ${ply} жүріс, есеп ${g.k[0]}:${g.k[1]}${g.over ? "" : " (шегіне жетті)"}`
  );
}

/* ---------- 3. Жаңа vs ескі ---------- */

const GAMES = parseInt(process.argv[2] || "10", 10);
const MS = parseInt(process.argv[3] || "100", 10);

let w = 0,
  d = 0,
  l = 0;
let eloSum = 0;
console.log(`— жаңа қозғалтқыш vs ескі: ${GAMES} партия, ${MS} мс/жүріс —`);
for (let i = 0; i < GAMES; i++) {
  const newIsWhite = i % 2 === 0;
  const white = newIsWhite ? NEW : OLD;
  const black = newIsWhite ? OLD : NEW;
  const t0 = Date.now();
  const { g, ply } = playGame(white, black, MS, 400, 2);
  const newScore = newIsWhite ? g.k[0] : g.k[1];
  const oldScore = newIsWhite ? g.k[1] : g.k[0];
  let res;
  if (!g.over) res = "тең (шегі)";
  else if (newScore > oldScore) res = "жаңа жеңді";
  else if (newScore < oldScore) res = "ескі жеңді";
  else res = "тең";
  if (res === "жаңа жеңді") w++;
  else if (res === "ескі жеңді") l++;
  else d++;
  console.log(
    `  ${i + 1}. ${newIsWhite ? "жаңа=ақ" : "жаңа=қара"}  ${g.k[0]}:${g.k[1]}  ${res}  (${ply} жүріс, ${((Date.now() - t0) / 1000).toFixed(1)}с)`
  );
}
if (w + l > 0 && l + d * 0.5 > 0) {
  eloSum = (400 * Math.log10((w + d * 0.5) / (l + d * 0.5))) | 0;
} else if (l === 0) {
  eloSum = null;
}
console.log(
  `\nНәтиже: +${w} =${d} -${l}  →  ${w + d * 0.5}/${GAMES} (${(((w + d * 0.5) / GAMES) * 100).toFixed(0)}%)`
);
console.log(
  eloSum === null
    ? "Болжамды Эло айырмасы: > 800 ұпай (ескі қозғалтқыш бір партия да ұтпады)"
    : `Болжамды Эло айырмасы: ~${eloSum} ұпай`
);
console.log(failures ? `\n${failures} ТЕКСЕРІС СӘТСІЗ` : "\nТексерістер өтті");
process.exit(failures ? 1 : 0);
