/* PlayOK .txt жазбасын үйрету жолын тексереді:
 *   1) файл дұрыс оқыла ма (партия, жүріс саны);
 *   2) кітап бастапқы позицияға түсе ме;
 *   3) кітаптан таңдалған жүріс (bookBest) қозғалтқыштың үздік жүрісіне жақын ба;
 *      бұрынғы кездейсоқ таңдау қаншалықты нашар болуы мүмкін екенін салыстырамыз.
 *   node tests/txtcheck.cjs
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

const BK = { b: {}, g: 0 };
const box = {
  TZ: E,
  BK,
  console,
  key: (s) => s.p.join() + "|" + s.k + "|" + s.t + "|" + s.turn,
  $: () => null,
};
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
  { filename: "app1-txt.js" }
);
const T = box.__t;

// PlayOK үлгісі: тақырып, партия нөмірлері, уақыт жақшасы, X, нәтиже.
function playok(seq, res) {
  const lines = ['[Event "Togyzkumalak"]', '[Site "playok.com"]'];
  let line = "";
  seq.forEach((p, k) => {
    const tok = p + (k % 3 === 2 ? "(10)" : k % 5 === 4 ? "X" : "");
    line += (k % 2 === 0 ? k / 2 + 1 + ". " : "") + tok + " ";
    if (k % 8 === 7) {
      lines.push(line.trim());
      line = "";
    }
  });
  if (line) lines.push(line.trim());
  lines.push(res, "");
  return lines.join("\n");
}
const seqs = [
  [43, 98, 67, 44, 12, 13, 45, 56, 34, 21, 65, 32, 23, 51, 62, 41, 15, 26, 63, 24],
  [43, 87, 67, 44, 12, 13, 45, 56, 34, 21, 65, 32, 23, 51, 62, 41, 15, 26, 63, 25],
  [43, 98, 67, 44, 12, 13, 45, 56, 34, 21, 65, 33, 23, 51, 62, 41, 15, 27, 63, 24],
  [53, 98, 67, 44, 12, 13, 45, 56, 34, 21, 65, 32, 23, 51, 62, 41, 15, 26, 64, 24],
];
const text = seqs.map((s, k) => playok(s, k % 2 ? "0-1" : "1-0")).join("\n");

const gs = T.txtGames(text);
let mv = 0, sw = 0, sb = 0, cutn = 0, skip = 0;
for (const g of gs) {
  const r = T.igLearn(g);
  mv += r.mv; sw += r.w || 0; sb += r.b || 0; cutn += r.cut || 0;
  if (!r.mv) skip++;
}
console.log(
  "партия:", gs.length, "(күтілді " + seqs.length + ")",
  "· жүрістер:", gs.map((g) => g.length).join("/"),
  "· үйренген жүріс:", mv, "(ақ " + sw + ", қара " + sb + ")",
  "· өткізілген:", cutn, "· қабылданбаған:", skip
);
if (gs.length !== seqs.length) { console.log("ҚАТЕ: партиялар дұрыс бөлінбеді"); process.exit(1); }
if (skip) { console.log("ҚАТЕ: партия қабылданбады"); process.exit(1); }

const s0 = E.init();
const b0 = BK.b[box.key(s0)];
if (!b0) { console.log("ҚАТЕ: бастапқы позиция кітапта жоқ"); process.exit(1); }
console.log("бастапқы позиция кітабы:", JSON.stringify(b0));

// Кітап позицияларын аралаймыз: bookBest таңдауы мен кездейсоқ салмақты
// таңдаудың үздік жүрістен қанша қалатынын өлшейміз (шектеу жоқ, тек өлшем).
let worstNew = 0, worstOld = 0, nodes = 0, miss = 0;
function walk(s, d) {
  if (nodes > 60 || d > 8) return;
  const b = BK.b[box.key(s)];
  if (!b) return;
  const legal = E.legal(s);
  const bc = Object.entries(b).map((x) => ({ i: +x[0] - 1, w: +x[1] })).filter((x) => legal.includes(x.i));
  if (!bc.length) return;
  let sc = E.root(s, 4);
  sc.sort((a, b) => b.v - a.v);
  nodes++;
  const best = sc[0].v;
  const bb = T.bookBest(sc, bc);
  if (bb) worstNew = Math.max(worstNew, best - bb.v);
  else miss++;
  for (const x of bc) {
    const m = sc.find((y) => y.i === x.i);
    if (m) worstOld = Math.max(worstOld, best - m.v);
  }
  // Тереңірек тексеру үшін кітаптың ең ауыр жүрісімен жалғастырамыз.
  const heavy = bc.slice().sort((a, b) => b.w - a.w)[0];
  walk(E.mov(E.cl(s), (bb || heavy).i), d + 1);
}
walk(s0, 0);
console.log(
  "тексерілген кітап позициясы:", nodes,
  "· bookBest қолданбаған позиция:", miss,
  "· bookBest үздіктен қашықтығы (ең үлкен):", worstNew.toFixed(1),
  "· кітаптағы ең нашар жүріс үздіктен:", worstOld.toFixed(1)
);
if (!nodes) { console.log("ҚАТЕ: кітап позициялары табылмады"); process.exit(1); }
