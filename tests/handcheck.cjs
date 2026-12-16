/* Қолмен терілген жазбаны («76 90» жолдары) үйретуге жарамдылығын тексереді.
 *   node tests/handcheck.cjs
 */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const load = require("./load.cjs");

const E = load(path.join(__dirname, "..", "engine.js"));
const src = ["app1.js","app1b.js"].map(f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8")).join("\n");

// app1.js-тен goodMove/ig* функцияларын аламыз (DOM бөлігінсіз).
const start = src.indexOf("function goodMove");
const end = src.indexOf("const IGM=");
const l1 = src.indexOf("function igLearn(mv){");
const l2 = src.indexOf("/* Суреттерді OCR-ға дайындау");
if (start < 0 || end < 0 || l1 < 0 || l2 < 0) throw new Error("ig* бөлігі табылмады");
const gm = src.slice(start, src.indexOf("\n", start));
const ls = src.indexOf("function learn(st,gs,sd,opt){");
const le = src.indexOf("\n// Жүріс статикалық", ls);
if (ls < 0 || le < 0) throw new Error("learn бөлігі табылмады");
const code =
  "const {init,cl,legal,mov,root}=TZ;\n" +
  gm + "\n" +
  src.slice(ls, le) + "\n" +
  src.slice(src.indexOf("function igClean"), end) + "\n" +
  src.slice(l1, l2);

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
vm.runInContext(code + "\n;this.__t={igGames,igLearn,igMoves,learn};", box, {
  filename: "app1-ig.js",
});
const T = box.__t;

// Хаттамадан оқылған жұптар (№ жоқ, жай екі сан).
const pairs = [
  "76 90", "66 87", "42 76", "25 72", "98 56x", "56 4", "84 72", "97 87",
  "78 51", "78 26", "41 23", "82 23", "89 83", "24 43", "94 64", "3 21",
  "25 52", "45 51", "31 82", "81 34",
];

// index.html-дегідей: әр «76 90» жолына нөмір қосылады.
let n = 0;
const text = pairs
  .map((s) => {
    if (/^\d{1,2}\s+\d{1,2}x?$/.test(s.trim())) return ++n + ". " + s;
    return s;
  })
  .join("\n");

const gs = T.igGames(text);
let games = 0, mv = 0, skip = 0, sw = 0, sb = 0;
for (const g of gs) {
  games++;
  const r = T.igLearn(g);
  mv += r.mv;
  sw += r.w || 0;
  sb += r.b || 0;
  if (!r.mv) skip++;
}
console.log("жұп:", pairs.length, "партия:", games, "үйренген жүріс:", mv, "(ақ " + sw + ", қара " + sb + ")", "қабылданбаған:", skip);
if (!games || !mv) process.exit(1);
// Екі жақ та үйретілуі керек — әйтпесе бот қарсылас жақта кітапсыз қалады.
if (!sw || !sb) {
  console.log("ҚАТЕ: тек бір жақ үйретілді (ақ " + sw + ", қара " + sb + ")");
  process.exit(1);
}
// Боттың бірінші жүрісі: бастапқы позиция кітапта бар ма, ойнаған соң қарсылас
// жауабы да кітапта бар ма — «бот үйретілген ойынды ойнайды» дегені осы.
const s0 = E.init();
const k0 = s0.p.join() + "|" + s0.k + "|" + s0.t + "|" + s0.turn;
const b0 = BK.b[k0];
if (!b0) {
  console.log("ҚАТЕ: бастапқы позиция кітапта жоқ");
  process.exit(1);
}
const pit = +Object.keys(b0)[0];
E.mov(s0, pit - 1);
const k1 = s0.p.join() + "|" + s0.k + "|" + s0.t + "|" + s0.turn;
if (!BK.b[k1]) {
  console.log("ҚАТЕ: ақ " + pit + "-отаудан ойнаған соң қараның жауабы кітапта жоқ");
  process.exit(1);
}
console.log("бот жауабы кітаптан табылды: ақ " + pit + "-отау -> қара " + Object.keys(BK.b[k1]).join("/") + "-отау");

// «Қозғалтқышқа ойын үйрету» батырмасы: аяқталмаған жазба да, екі жақ та оқылуы керек.
const moves = [];
for (const s of pairs) {
  for (const t of s.replace(/[x×]/g, "").split(/\s+/)) if (/^[1-9]/.test(t)) moves.push({ p: +t[0] });
}
const BK2 = { b: {}, g: 0 };
box.BK = BK2;
const before = Object.keys(BK2.b).length;
const m = T.learn(BK2, [moves], 2, { q: 1, all: 1 });
const after = Object.keys(BK2.b).length;
console.log("қолмен үйрету: жүріс " + m.mv + ", өткізілді " + m.sk + ", позиция " + before + "->" + after);
if (!m.mv) {
  console.log("ҚАТЕ: «Үйрету» батырмасы еш жүріс үйретпеді");
  process.exit(1);
}
if (after < 20) {
  console.log("ҚАТЕ: жазбаның бәрі оқылмады — тек " + after + " позиция");
  process.exit(1);
}
