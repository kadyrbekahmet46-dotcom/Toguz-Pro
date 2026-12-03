"use strict";
/*
 * Бір агент: inbox/ ішіндегі өз үлесіндегі суреттерді OCR-мен оқып,
 * жүрістерді санға айналдырып, out/agent-N.jsonl ішіне жазады.
 *   node agent.cjs --id 0 --total 10
 */
const fs = require("fs");
const path = require("path");
const parse = require("./parse.cjs");

function arg(n, d) {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : d;
}

const DIR = path.join(__dirname, "inbox");
const OUT = path.join(__dirname, "out");
const id = +arg("--id", "0");
const total = Math.max(1, +arg("--total", "10"));
const IMG = /\.(png|jpe?g|webp|bmp|tiff?)$/i;
const TXT = /\.(txt|text|json|csv)$/i;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const files = fs.existsSync(DIR)
    ? fs.readdirSync(DIR).filter((f) => IMG.test(f) || TXT.test(f)).sort()
    : [];
  const mine = files.filter((f, i) => i % total === id);
  const out = path.join(OUT, "agent-" + id + ".jsonl");
  if (!mine.length) {
    fs.writeFileSync(out, "");
    console.log("агент " + id + ": кезекте файл жоқ");
    return;
  }

  let worker = null;
  async function ocr(file) {
    if (!worker) {
      const T = require("tesseract.js");
      worker = await T.createWorker("eng");
      await worker.setParameters({ tessedit_char_whitelist: "0123456789xX.,:;№ " });
    }
    const r = await worker.recognize(file);
    return (r && r.data && r.data.text) || "";
  }

  const rows = [];
  for (const f of mine) {
    const full = path.join(DIR, f);
    let text = "";
    try {
      text = TXT.test(f) ? fs.readFileSync(full, "utf8") : await ocr(full);
    } catch (e) {
      rows.push({ file: f, error: String(e.message || e) });
      console.log("агент " + id + ": " + f + " — қате: " + (e.message || e));
      continue;
    }
    const gs = parse.games(text);
    rows.push({ file: f, moves: gs.length, text: text.slice(0, 4000), games: gs });
    console.log("агент " + id + ": " + f + " → " + gs.length + " партия");
  }
  if (worker) try { await worker.terminate(); } catch (e) {}
  fs.writeFileSync(out, rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : ""));
}

main().catch((e) => {
  console.error("агент " + id + " қатесі: " + (e.message || e));
  process.exit(1);
});
