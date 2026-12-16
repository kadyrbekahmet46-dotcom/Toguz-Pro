"use strict";
/*
 * Бір жүріс жазуы суретін көру моделімен (Gemini) тексеру:
 *   node vision-test.cjs inbox/tg-27978-0.jpg
 * Модель қайтарған жүрістерді қозғалтқышпен (book.replay) тексереді.
 */
const path = require("path");
const book = require("./book.cjs");
const pull = require("./pull.cjs");

const f = process.argv[2] || "inbox/tg-32217-0.jpg";
const full = path.isAbsolute(f) ? f : path.resolve(__dirname, f);

(async () => {
  if (!process.env.GEMINI_API_KEY && !process.env.VISION_API_KEY) {
    console.log("Кілт жоқ: GEMINI_API_KEY ортада табылмады. Кілтті Settings → Project settings → Secrets бөліміне GEMINI_API_KEY деп сақтаңыз.");
    process.exit(2);
  }
  console.log("Сурет:", full);
  const games = await pull.visionMoves(full);
  console.log("Модель қайтарған партия:", games.length);
  for (const mv of games) {
    console.log("  жүрістер (" + mv.length + "):", mv.join(""));
    const r = book.replay(mv);
    if (!r) console.log("  тексеру: ЖАРАМСЫЗ (ережеге сай емес немесе аяқталмаған)");
    else console.log("  тексеру: ЖАРАМДЫ · жеңімпаз:", r.winner === 0 ? "Ақ" : "Қара", "· қазандар:", r.k.join("-"));
  }
})().catch((e) => {
  console.error("Қате:", e.message || e);
  process.exit(1);
});
