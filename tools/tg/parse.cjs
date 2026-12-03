"use strict";
/*
 * OCR мәтінін (немесе .txt жазбасын) тоғызқұмалақ жүрістеріне айналдырады.
 * Жүріс — отау нөмірі (1–9): «43» жазбасы да 4-отаудан басталған жүріс.
 * Партиялар бос жолмен, «Партия» деген тақырыппен немесе қайтадан «1.»-ден
 * басталатын жолмен бөлінеді (OCR бос жолдарды жоғалтып жіберуі мүмкін).
 */
function clean(t) {
  return String(t == null ? "" : t)
    .replace(/[×хХ]/g, "x")
    .replace(/[ОоOөӨ]/g, "0")
    .replace(/[\u00a0\u2000-\u200b]/g, " ");
}

function movesOf(block) {
  const out = [];
  for (let line of clean(block).split(/\r?\n/)) {
    line = line.replace(/[:;,.]/g, " ").trim();
    if (!line) continue;
    let ts = line.split(/\s+/).filter(Boolean);
    // «1 43 98» — жүріс нөмірін алып тастаймыз
    if (ts.length > 2 && /^\d+$/.test(ts[0]) && +ts[0] === Math.floor(out.length / 2) + 1) ts = ts.slice(1);
    for (let t of ts) {
      t = t.replace(/^\d+[)]+/, "").replace(/[^0-9xX]/g, "");
      if (!t) continue;
      if (!/^[1-9]/.test(t)) continue;
      if (t.length <= 3) out.push(+t[0]);
      else {
        // ұзын сан тізбегі (мысалы «431234»): жұп-жұп етіп аламыз
        for (let i = 0; i < t.length; i += 2) {
          const c = t[i];
          if (c >= "1" && c <= "9") out.push(+c);
        }
      }
    }
  }
  return out;
}

function games(text) {
  const out = [];
  let cur = [];
  const push = () => {
    if (cur.length >= 4) out.push(cur.slice(0, 400));
    cur = [];
  };
  for (const line of clean(text).split(/\r?\n/)) {
    if (!line.trim()) { push(); continue; }
    if (/Партия|Game|№/i.test(line)) { push(); continue; }
    if (/^\s*1\s*[.)]/.test(line) && cur.length >= 4) push();
    // Жол басындағы жүріс нөмірін («12. ») алып тастаймыз.
    cur = cur.concat(movesOf(line.replace(/^\s*\d+\s*[.)]\s*/, "")));
    if (cur.length >= 400) push();
  }
  push();
  return out;
}

module.exports = { games, movesOf };
