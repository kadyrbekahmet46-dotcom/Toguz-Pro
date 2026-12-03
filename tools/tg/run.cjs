"use strict";
/*
 * 10 (немесе N) агентті параллель іске қосып, нәтижелерін біріктіреді.
 *   node run.cjs        — 10 агент
 *   node run.cjs 4      — 4 агент
 * Кіріс: tools/tg/inbox/ ішіндегі суреттер (.png/.jpg/.webp) немесе .txt жазбалар.
 * Шығыс: tools/tg/out/book.json (сайттың «book.json қосу» түймесіне), out/games.txt
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const book = require("./book.cjs");

const N = Math.max(1, Math.min(10, +(process.argv[2] || 10)));
const OUT = path.join(__dirname, "out");

function runAgent(i) {
  return new Promise((res) => {
    const p = spawn(process.execPath, [path.join(__dirname, "agent.cjs"), "--id", String(i), "--total", String(N)], {
      stdio: "inherit",
    });
    p.on("exit", (c) => res(c || 0));
    p.on("error", (e) => {
      console.error("агент " + i + ": " + e.message);
      res(1);
    });
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const inbox = path.join(__dirname, "inbox");
  const count = fs.existsSync(inbox) ? fs.readdirSync(inbox).length : 0;
  console.log("Агенттер: " + N + " дана параллель іске қосылады (inbox: " + count + " файл).");
  const codes = await Promise.all(Array.from({ length: N }, (_, i) => runAgent(i)));

  const all = [];
  for (let i = 0; i < N; i++) {
    const f = path.join(OUT, "agent-" + i + ".jsonl");
    if (!fs.existsSync(f)) continue;
    for (const ln of fs.readFileSync(f, "utf8").split("\n")) {
      if (!ln.trim()) continue;
      try { all.push(JSON.parse(ln)); } catch (e) {}
    }
  }
  let games = [];
  for (const r of all) if (r.games) games = games.concat(r.games);
  const b = book.build(games);
  fs.writeFileSync(path.join(OUT, "games.txt"), games.map((g) => g.join(" ")).join("\n\n") + "\n");
  fs.writeFileSync(path.join(OUT, "book.json"), JSON.stringify(b));
  console.log("\nНәтиже: " + games.length + " партия, " + Object.keys(b.b).length + " позиция оқу қорына қосылды.");
  if (b.skip) console.log("Ережеге сай емес немесе аяқталмаған партиялар: " + b.skip);
  console.log("book.json → " + path.join(OUT, "book.json"));
  const bad = codes.filter((c) => c).length;
  if (bad) console.log("Ескерту: " + bad + " агент қатемен аяқталды.");
})();
