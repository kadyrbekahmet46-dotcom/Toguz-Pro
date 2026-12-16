/* Уақытша зерттеу: .txt кітабы толық партияға жетеді ме және дебют тізімі таба ма. */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const load = require("./load.cjs");

const E = load(path.join(__dirname, "..", "engine.js"));
const src = ["app1.js","app1b.js"].map(f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8")).join("\n");
function cut(a, b) {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i + 1);
  if (i < 0 || j < 0) throw new Error("бөлік табылмады: " + a);
  return src.slice(i, j);
}
const BK = { b: {}, g: 0 };
const box = { TZ: E, BK, console, key: (s) => s.p.join() + "|" + s.k + "|" + s.t + "|" + s.turn, $: () => null };
box.globalThis = box;
vm.createContext(box);
vm.runInContext(
  "const {init,cl,legal,mov,root}=TZ;\n" +
    cut("function goodMove", "\n// Талдау нәтижесін") +
    cut("function learn(st,gs,sd,opt){", "\n// Жүріс статикалық") +
    cut("function txtGames(text){", "function learnTxt(text){") +
    cut("function igLearn(mv){", "/* Суреттерді OCR") +
    "\n;this.__t={txtGames,igLearn,bookBest};",
  box,
  { filename: "app1-probe.js" }
);
const T = box.__t;

function playok(seq, res) {
  const lines = ['[Event "Togyzkumalak"]', '[Site "playok.com"]'];
  let line = "";
  seq.forEach((p, k) => {
    const tok = p + (k % 3 === 2 ? "(10)" : k % 5 === 4 ? "X" : "");
    line += (k % 2 === 0 ? k / 2 + 1 + ". " : "") + tok + " ";
    if (k % 8 === 7) { lines.push(line.trim()); line = ""; }
  });
  if (line) lines.push(line.trim());
  lines.push(res, "");
  return lines.join("\n");
}
// Нақты партияны генерациялаймыз: екі жақ заңды жүріс ойнайды.
function gen(n) {
  const s = E.init(), out = [];
  while (!s.over && out.length < n) {
    const l = E.legal(s);
    if (!l.length) break;
    const i = l[Math.random() * l.length | 0];
    out.push(i + 1); E.mov(s, i);
  }
  return out;
}
const seqs = [gen(40), gen(40), gen(40)];
const text = seqs.map((s, k) => playok(s, k % 2 ? "1-0" : "0-1")).join("\n");

const gs = T.txtGames(text);
console.log("файлдан табылған партия:", gs.length, "· жүріс:", gs.map((g) => g.length).join(","));
let mv = 0, ok = 0;
for (const g of gs) { const r = T.igLearn(g); mv += r.mv; if (r.mv) ok++; }
console.log("үйренген жүріс:", mv, "· қабылданған партия:", ok, "· кітап позициясы:", Object.keys(BK.b).length, "· BK.g:", BK.g);

const k0 = box.key(E.init());
console.log("бастапқы позиция кітапта:", !!BK.b[k0], BK.b[k0]);

// Толық ойын бойы кітап тізбегі үзілмей ме?
let s = E.init(), cov = 0, step0 = -1;
while (!s.over) {
  const b = BK.b[box.key(s)];
  if (!b) break;
  const e = Object.entries(b).filter(([i]) => s.p[s.turn * 9 + +i - 1] > 0).sort((a, c) => c[1] - a[1]);
  if (!e.length) break;
  if (step0 < 0) step0 = cov;
  E.mov(s, +e[0][0] - 1);
  cov++;
}
console.log("кітап тізбегі:", cov, "жүріс, ойын бітті:", s.over);

// Ақиқат openList — app1.js-тен алынады.
const oi = src.indexOf("function openList(){");
const oj = src.indexOf("\n// «Ойнау»", oi);
if (oi < 0 || oj < 0) throw new Error("openList бөлігі табылмады");
const opnEl = { innerHTML: "" };
box.$ = (id) => (id === "opn" ? opnEl : null);
box.bookNote = () => {};
box.OPENS = undefined;
vm.runInContext(src.slice(oi, oj) + "\n;this.__openList=openList;", box, { filename: "openList.js" });
box.__openList();
const list = box.OPENS || [];
console.log("openList: дебют саны:", list.length, "· ұзындығы:", list.map((x) => x.line.length).join(","), "· салмағы:", list.map((x) => x.sc).join(","));
console.log("дебют HTML бос емес:", opnEl.innerHTML.length > 40);

// «Ойнау» сынағы: FORCE — бүкіл жол. Бот өз жағында FORCE бойынша жүреді.
const line = list.length ? list[0].line : [];
let gs2 = E.init(), fh = 0, me2 = 1, played = 0;
while (!gs2.over && fh < 200) {
  let pk = null;
  if (fh < line.length && gs2.turn !== me2) pk = line[fh] - 1;
  if (pk == null || !E.legal(gs2).includes(pk)) pk = E.legal(gs2)[0];
  if (gs2.turn !== me2) played++;
  E.mov(gs2, pk); fh++;
}
console.log("FORCE бойынша бот жүрісі:", played, "/ жол ұзындығы:", line.length, "· ойын бітті:", gs2.over);
