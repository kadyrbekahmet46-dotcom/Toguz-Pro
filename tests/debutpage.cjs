/* Supabase-тан дебюттер толық оқыла ма: бұрын бір сұраныс 40 жазбамен
   шектелетін. Тест жалған сервермен 120 жазба қайтарады да, барлығы
   оқылғанын тексереді.  node tests/debutpage.cjs */
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const load = require("./load.cjs");

const E = load(path.join(__dirname, "..", "engine.js"));
const src = ["app1.js","app1b.js"].map(f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8")).join("\n");
const i = src.indexOf("async function sbLoadDebut(){");
const j = src.indexOf("function learnTxt(", i);
if (i < 0 || j < 0) throw new Error("sbLoadDebut бөлігі табылды");

const ROWS = Array.from({ length: 120 }, (_, k) => ({ id: k + 1, moves: "3467891234" }));
let calls = 0;
const box = {
  TZ: E, console,
  SBU: "https://fake.test", SBK: "", sbdh: () => ({}), DBS: [],
  BK: { b: {}, g: 0, v: 2 },
  key: (s) => s.p.join() + "|" + s.k + "|" + s.t + "|" + s.turn,
  bsv: () => {}, bookNote: () => {}, openList: () => {},
  localStorage: { getItem: () => null, setItem: () => {} },
  fetch: async (url) => {
    calls++;
    const off = +(/offset=(\d+)/.exec(url) || [0, 0])[1];
    const lim = +(/limit=(\d+)/.exec(url) || [0, 500])[1];
    return { json: async () => ROWS.slice(off, off + lim) };
  },
};
box.globalThis = box;
vm.createContext(box);
vm.runInContext(
  "const {init,cl,legal,mov,root}=TZ;\n" + src.slice(i, j) + "\n;this.__load=sbLoadDebut;",
  box,
  { filename: "sbLoadDebut.js" }
);

box.__load().then((n) => {
  console.log("сұраныс саны:", calls, "· оқылған дебют:", box.DBS.length, "· кітап жүрісі:", n);
  if (box.DBS.length !== 120) {
    console.log("ҚАТЕ: барлық дебют оқылмады (40 шектеуі қалды?)");
    process.exit(1);
  }
  console.log("OK");
});
