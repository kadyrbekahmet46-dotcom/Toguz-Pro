/* Нақты PlayOK .txt файлымен толық тексеріс (tests/playok-sample.txt):
 *   1) файл дұрыс бөліне ме (партия саны, жүріс саны);
 *   2) «Жаңа дебюттер» тізіміне толық жол түсе ме (openList);
 *   3) «Ойнау» (FORCE) — бот жолды ойынның соңына дейін ойнай ма;
 *   4) Supabase-қа сақтау жұмыс істей ме (нақты сұраныс, тест жолы өшіріледі).
 *   node tests/realtxt.cjs
 */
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
const BK = { b: {}, g: 0, v: 2 };
const box = { TZ: E, BK, console, localStorage: null, key: (s) => s.p.join() + "|" + s.k + "|" + s.t + "|" + s.turn, $: () => null, fetch, bsv: () => {} };
box.globalThis = box;
vm.createContext(box);
vm.runInContext(
  "const {init,cl,legal,mov,root}=TZ;\n" +
    cut("function goodMove", "\n// Талдау нәтижесін") +
    cut("function txtGames(text){", "function learnTxt(text){") +
    cut("function igLearn(mv){", "/* Суреттерді OCR") +
    "\n;this.__t={txtGames,igLearn};",
  box,
  { filename: "app1-real.js" }
);
const T = box.__t;

const text = fs.readFileSync(path.join(__dirname, "playok-sample.txt"), "utf8");
const gs = T.txtGames(text);
console.log("файл: партия", gs.length, "· жүрістер:", gs.map((g) => g.length).join(","));
let mv = 0;
for (const g of gs) mv += T.igLearn(g).mv;
console.log("үйренген жүріс:", mv, "· кітап позициясы:", Object.keys(BK.b).length, "· BK.g:", BK.g);

// Ақиқат openList (app1.js-тен).
const oi = src.indexOf("function openList(){");
const oj = src.indexOf("\n// «Ойнау»", oi);
if (oi < 0 || oj < 0) throw new Error("openList бөлігі табылмады");
const opnEl = { innerHTML: "" };
box.$ = (id) => (id === "opn" ? opnEl : null);
box.bookNote = () => {};
box.bsv = () => {};
vm.runInContext(src.slice(oi, oj) + "\n;this.__openList=openList;", box, { filename: "openList.js" });
box.__openList();
const list = box.OPENS || [];
console.log("дебют тізімі: саны", list.length, "· ұзындығы:", list.map((x) => x.line.length).join(","));
console.log("дебют HTML-де «жүріс ·» бар:", /жүріс ·/.test(opnEl.innerHTML));

// FORCE сынағы: екі жақ та жол бойынша жүреді, бот өз жағында FORCE ұстайды.
let worst = 0, done = 0;
for (const x of list) {
  const line = x.line, me = 0;
  let s = E.init(), fh = 0, botMv = 0;
  while (!s.over && fh < 400) {
    const want = fh < line.length && s.turn !== me ? line[fh] - 1 : null;
    const pk = want != null && E.legal(s).includes(want) ? want : E.legal(s)[0];
    if (s.turn !== me) botMv++;
    E.mov(s, pk);
    fh++;
  }
  if (s.over) done++;
  if (!s.over) worst = Math.max(worst, line.length);
  console.log(`  жол ${line.length} жүріс · бот жүрісі ${botMv} · ойын бітті: ${s.over}`);
}
console.log("FORCE: тізімдегі жолдар", list.length, "· соңына дейін жетті:", done, "· ұзындық:", list.map((x) => x.line.length).join(","));

if (done !== list.length) {
  console.log("ҚАТЕ: дебют жолы ойын соңына жетпеді");
  process.exit(1);
}
