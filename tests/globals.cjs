/* app1.js пен app2.js бір бетте бір глобалдық аумақта жүреді: бірдей атау
 * қайталанса, браузер «Identifier ... has already been declared» деп екінші
 * файлды тұтас тоқтатады (осыдан «Онлайн» бөлімі істемей қалған).
 *   node tests/globals.cjs
 */
"use strict";
const fs = require("fs");
const path = require("path");

function names(file) {
  const s = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const out = new Set();
  for (const m of s.matchAll(/^(?:async\s+)?(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/gm)) out.add(m[1]);
  // «const a=1,b=2» сияқты қосарланып жазылған атаулар.
  for (const m of s.matchAll(/^(?:const|let|var)\s+([^;]*?)=(?==|[^;]*;)/gm)) {
    for (const part of m[1].split(",")) {
      const n = part.trim().match(/^([A-Za-z_$][\w$]*)$/);
      if (n) out.add(n[1]);
    }
  }
  return out;
}

const a = names("app1.js"); for (const x of names("app1b.js")) a.add(x);
const b = names("app2.js");
const dup = [...a].filter((x) => b.has(x));
console.log("app1 атауы:", a.size, "· app2 атауы:", b.size, "· қайталанған:", dup.length ? dup.join(", ") : "жоқ");
if (dup.length) { console.log("ҚАТЕ: бірдей глобалдық атау — app2.js тоқтайды"); process.exit(1); }
