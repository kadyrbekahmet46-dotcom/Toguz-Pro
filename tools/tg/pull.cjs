"use strict";
/*
 * Агент: Telegram «Алтын қор» (@altynqortogyz) → Supabase public.debuts.
 *
 * Көздері:
 *   (әдепкі)  -- арнаның ашық беті (t.me/s/altynqortogyz): мәтін + сурет нұсқалары.
 *   --inbox   -- tools/tg/inbox/ ішіндегі суреттер (.jpg/.png/.webp) мен .txt жазбалар.
 *   --bot     -- TG_BOT_TOKEN ортада болса, Bot API getUpdates арқылы арнаның жаңа
 *                жазбалары (бот арнада админ болуы керек): фотоның үлкен нұсқасын жүктейді.
 *
 * Әр партия қозғалтқышпен тексеріледі (заңды жүрістер + аяқталған ойын).
 * Жарамды партиялар ғана Supabase public.debuts кестесіне «moves» болып жазылады.
 * Қайталанбайды: кестеде бар жолдар мен бұрын өңделген жазбалар өткізіледі.
 *
 * Мысал:
 *   node pull.cjs --pages 2            # арнаның соңғы 2 беті
 *   node pull.cjs --before 28000 --pages 1
 *   node pull.cjs --inbox
 *   node pull.cjs --bot
 *   node pull.cjs --dry                # Supabase-қа жазбай, тек тексеру
 */
const fs = require("fs");
const path = require("path");
const parseOCR = require("./parse.cjs");
const book = require("./book.cjs");

const CH_URL = "https://t.me/s/altynqortogyz";
const POST_URL = "https://t.me/altynqortogyz/";
const CH_ID = -1001246343979;
const CH_USER = "altynqortogyz";
const SBU = "https://iygzrmtafvkggtcnkybo.supabase.co";
const SBK = "sb_publishable_93C21ltcbaPoWGcTKM02cg_Fy9hm0qG";
const sbh = () => ({ apikey: SBK, Authorization: "Bearer " + SBK, "Content-Type": "application/json" });

const OUT = path.join(__dirname, "out");
const INBOX = path.join(__dirname, "inbox");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(INBOX, { recursive: true });
const STATE_F = path.join(OUT, "pull-state.json");
const loadState = () => {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_F, "utf8"));
    return { processed: Array.isArray(s.processed) ? s.processed : [], botOffset: +s.botOffset || 0 };
  } catch (e) {
    return { processed: [], botOffset: 0 };
  }
};
const saveState = (s) => fs.writeFileSync(STATE_F, JSON.stringify(s));

async function fetchText(url, tries = 3) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) {
      err = e;
      await new Promise((res) => setTimeout(res, 700));
    }
  }
  throw err;
}
async function fetchBuf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return Buffer.from(await r.arrayBuffer());
}

/* ---------- Supabase ---------- */
async function sbExisting() {
  const set = new Set();
  let off = 0;
  for (;;) {
    const r = await fetch(SBU + "/rest/v1/debuts?select=moves&order=id.asc&limit=1000&offset=" + off, { headers: sbh() });
    if (!r.ok) throw new Error("Supabase оқу: " + r.status);
    const a = await r.json();
    if (!Array.isArray(a) || !a.length) break;
    for (const x of a) if (x.moves) set.add(String(x.moves));
    if (a.length < 1000) break;
    off += 1000;
  }
  return set;
}
async function sbInsert(moves) {
  const r = await fetch(SBU + "/rest/v1/debuts", {
    method: "POST",
    headers: { ...sbh(), Prefer: "return=minimal" },
    body: JSON.stringify({ moves }),
  });
  if (!r.ok) throw new Error(r.status + " " + (await r.text()).slice(0, 120));
}

/* ---------- Мәтіннен партия оқу (сайттағы txtGames сияқты) ---------- */
function textGames(text) {
  const out = [];
  let block = [];
  const flush = () => {
    if (block.length >= 4) out.push(block.slice(0, 400));
    block = [];
  };
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw
      .replace(/\(\s*\d+\s*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\{[^}]*\}/g, " ")
      .trim();
    if (!line) {
      flush();
      continue;
    }
    for (let t of line.split(/\s+/)) {
      if (/^\d+[.\-]+$/.test(t)) continue;
      if (/^\d+[-/]\d+/.test(t)) {
        if (block.length) flush();
        continue;
      }
      t = t.replace(/^\d+[.)]+/, "");
      if (!/^[1-9]\d{0,2}[xX×]?$/.test(t)) continue;
      block.push(+t[0]);
    }
  }
  flush();
  return out;
}

/* ---------- Тексеру және жазу ---------- */
function validMoves(list, existing) {
  const out = [];
  for (const mv of list) {
    if (!Array.isArray(mv) || mv.length < 4) continue;
    if (!book.replay(mv)) continue; // заңды +
    const s = mv.join("");
    if (existing.has(s)) continue;
    existing.add(s);
    out.push(s);
  }
  return out;
}
async function upload(list, existing, dry) {
  if (dry) {
    for (const m of list) console.log("  (dry) жарамды партия:", m.length, "жүріс");
    return 0;
  }
  let ok = 0;
  for (const moves of list) {
    try {
      await sbInsert(moves);
      ok++;
    } catch (e) {
      console.error("Supabase жазу қатесі:", e.message);
      break;
    }
  }
  return ok;
}

/* ---------- OCR ---------- */
let ocrWorker = null;
async function ocrFile(file) {
  if (!ocrWorker) {
    const T = require("tesseract.js");
    ocrWorker = await T.createWorker("eng");
    await ocrWorker.setParameters({ tessedit_char_whitelist: "0123456789xX.,:;№ " });
  }
  // rotateAuto: сурет бұрылып түскен болса да (жаттығу парағы көбіне 90°) тану.
  let r;
  try {
    r = await ocrWorker.recognize(file, { rotateAuto: true });
  } catch (e) {
    r = await ocrWorker.recognize(file);
  }
  return (r && r.data && r.data.text) || "";
}

/* ---------- Көру моделі (Gemini) ----------
   Қолжазбаны Tesseract танымайды (0 партия). Сондықтан суретті көру
   моделіне жіберіп, жүрістерді JSON түрінде сұраймыз.
   GEMINI_API_KEY (не VISION_API_KEY) ортада болса қолданылады.
   Модель: GEMINI_MODEL (әдепкі gemini-3.5-flash-lite). */
const VISION_PROMPT = [
  "This image is a photo of a handwritten Togyz Kumalak score sheet (the photo may be rotated).",
  "The sheet has blocks of numbered columns (1-20, 21-40, 41-60, 61-80).",
  "Each block has two rows: 'Бас.' (first player / White) and 'Қост.' (second player / Black).",
  "Each filled cell contains a handwritten move number. A move is an otau (pit) number from 1 to 9.",
  "If a cell shows a two-digit code, the move is its FIRST digit (for example 43 means 4).",
  "Read each row separately in column order 1, 2, 3, ... 80 (left-to-right, top-to-bottom across blocks).",
  "Skip empty (unfilled) cells. Ignore headers, dates, names and results.",
  "Return ONLY JSON in this exact shape: {\"white\": [<first digits 1-9 of all filled Бас. cells>], \"black\": [<first digits 1-9 of all filled Қост. cells>]}.",
  "If the sheet has no readable moves, return {\"white\": [], \"black\": []}.",
].join(" ");

function visionKey() {
  return process.env.GEMINI_API_KEY || process.env.VISION_API_KEY || "";
}

function parseVisionText(txt) {
  const out = [];
  const pushArr = (a) => {
    if (!Array.isArray(a)) return;
    const mv = a.map((x) => +x).filter((x) => x >= 1 && x <= 9);
    if (mv.length >= 4) out.push(mv.slice(0, 400));
  };
  let j = null;
  try {
    j = JSON.parse(txt);
  } catch (e) {
    const m = String(txt).match(/\{[\s\S]*\}/);
    if (m) try { j = JSON.parse(m[0]); } catch (e2) {}
  }
  if (j) {
    const dig = (a) => (Array.isArray(a) ? a.map((x) => +x).filter((x) => x >= 1 && x <= 9) : []);
    if (Array.isArray(j)) {
      if (j.every((x) => typeof x === "number")) pushArr(j);
      else for (const x of j) pushArr(x);
    } else {
      if (j.white || j.black) {
        const w = dig(j.white), b = dig(j.black), mv = [];
        for (let i = 0; i < Math.max(w.length, b.length); i++) {
          if (w[i]) mv.push(w[i]);
          if (b[i]) mv.push(b[i]);
        }
        pushArr(mv);
      }
      if (Array.isArray(j.moves)) pushArr(j.moves);
      if (Array.isArray(j.games))
        for (const g of j.games) {
          if (Array.isArray(g)) pushArr(g);
          else if (g && Array.isArray(g.moves)) pushArr(g.moves);
        }
    }
  }
  if (!out.length && txt) {
    try { out.push(...parseOCR.games(txt)); } catch (e) {}
  }
  return out;
}

async function geminiJson(b64, mime, prompt) {
  const key = visionKey();
  if (!key) throw new Error("GEMINI_API_KEY жоқ");
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const body = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json" },
  };
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key);
  let r, j;
  for (let attempt = 0; attempt < 4; attempt++) {
    r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) {
      j = await r.json();
      break;
    }
    const t = await r.text();
    if ([429, 500, 503].includes(r.status) && attempt < 3) {
      await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
      continue;
    }
    throw new Error("Gemini HTTP " + r.status + " " + t.slice(0, 200));
  }
  const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  return parts.map((p) => p.text || "").join("");
}

/* ---------- Блок бойынша көру (1–20, 21–40, 41–60, 61–80) ----------
   Бүкіл парақты бірден бергенде модель қолжазбаны жиі шатастырады.
   Төрт блокты бөлек қиып, 2× үлкейтіп жібереміз. */
const BLOCK_SPECS = [
  { cols: "1-20", frac: [0, 0.22, 0.5, 0.47] },
  { cols: "21-40", frac: [0.5, 0.22, 1, 0.47] },
  { cols: "41-60", frac: [0, 0.5, 0.5, 0.8] },
  { cols: "61-80", frac: [0.5, 0.5, 1, 0.8] },
];

function blockPrompt(cols) {
  return [
    "This image is one block (columns " + cols + ") of a handwritten Togyz Kumalak score sheet.",
    "The block has numbered columns and two rows: 'Бас.' (first player / White) and 'Қост.' (second player / Black).",
    "Each filled cell contains a handwritten move: an otau (pit) number 1-9. If a cell shows a two-digit code, use its FIRST digit (for example 43 means 4).",
    "Read each row from the smallest column number to the largest. Skip empty cells.",
    "If a cell contains a check mark, signature or other non-number mark, skip it.",
    'Return ONLY JSON: {"white": [digits 1-9 of filled Бас. cells], "black": [digits 1-9 of filled Қост. cells]}.',
  ].join(" ");
}

function parseJsonLoose(txt) {
  try {
    return JSON.parse(txt);
  } catch (e) {}
  const m = String(txt).match(/\{[\s\S]*\}/);
  if (m) try { return JSON.parse(m[0]); } catch (e2) {}
  return null;
}

function rotate90ccw(img) {
  const W = img.width, H = img.height;
  const out = { width: H, height: W, data: Buffer.alloc(W * H * 4) };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const nx = y, ny = W - 1 - x;
      const o = (ny * out.width + nx) * 4;
      out.data[o] = img.data[i];
      out.data[o + 1] = img.data[i + 1];
      out.data[o + 2] = img.data[i + 2];
      out.data[o + 3] = img.data[i + 3];
    }
  return out;
}

function cropScaleJpeg(img, frac, s) {
  const jpeg = require("jpeg-js");
  const [x0f, y0f, x1f, y1f] = frac;
  const sx = Math.max(0, Math.round(x0f * img.width)), sy = Math.max(0, Math.round(y0f * img.height));
  const cw = Math.max(1, Math.min(img.width - sx, Math.round((x1f - x0f) * img.width)));
  const ch = Math.max(1, Math.min(img.height - sy, Math.round((y1f - y0f) * img.height)));
  const ow = cw * s, oh = ch * s;
  const d = Buffer.alloc(ow * oh * 4);
  for (let y = 0; y < oh; y++)
    for (let x = 0; x < ow; x++) {
      const ix = sx + Math.min(cw - 1, Math.floor(x / s)), iy = sy + Math.min(ch - 1, Math.floor(y / s));
      const i = (iy * img.width + ix) * 4, o = (y * ow + x) * 4;
      d[o] = img.data[i];
      d[o + 1] = img.data[i + 1];
      d[o + 2] = img.data[i + 2];
      d[o + 3] = img.data[i + 3];
    }
  return jpeg.encode({ data: d, width: ow, height: oh }, 92).data;
}

async function visionBlocks(file) {
  const jpeg = require("jpeg-js");
  let img = jpeg.decode(fs.readFileSync(file), { useTArray: true, formatAsRGBA: true });
  // Парақ әдетте тік (портрет); көлденең түссе — 90° сағат тіліне қарсы бұрамыз.
  if (img.width > img.height) img = rotate90ccw(img);
  const white = [], black = [];
  for (const b of BLOCK_SPECS) {
    const buf = cropScaleJpeg(img, b.frac, 2);
    const txt = await geminiJson(buf.toString("base64"), "image/jpeg", blockPrompt(b.cols));
    const j = parseJsonLoose(txt) || {};
    const dig = (a) => (Array.isArray(a) ? a.map((x) => +x).filter((x) => x >= 1 && x <= 9) : []);
    if (process.env.VISION_DEBUG) console.log("блок", b.cols, "white", dig(j.white).join(""), "black", dig(j.black).join(""), "| raw:", txt.slice(0, 160));
    white.push(...dig(j.white));
    black.push(...dig(j.black));
  }
  const mv = [];
  for (let i = 0; i < Math.max(white.length, black.length); i++) {
    if (white[i]) mv.push(white[i]);
    if (black[i]) mv.push(black[i]);
  }
  return mv.length >= 4 ? [mv.slice(0, 400)] : [];
}

async function visionMoves(file) {
  // 1) Блоктар бойынша (дәлірек)
  try {
    const g = await visionBlocks(file);
    if (g.length) return g;
  } catch (e) {
    console.error("Блоктық оқу қатесі:", e.message);
  }
  // 2) Бүкіл сурет (қосалқы)
  const b64 = fs.readFileSync(file).toString("base64");
  const mime = /\.png$/i.test(file) ? "image/png" : /\.webp$/i.test(file) ? "image/webp" : "image/jpeg";
  const txt = await geminiJson(b64, mime, VISION_PROMPT);
  return parseVisionText(txt);
}

/* Бір суреттен партиялар: кілт болса көру моделі, әйтпесе Tesseract. */
async function imageCandidates(file) {
  if (visionKey()) {
    try {
      return await visionMoves(file);
    } catch (e) {
      console.error("Көру моделі қатесі:", file, e.message);
      return [];
    }
  }
  const txt = await ocrFile(file);
  return txt ? parseOCR.games(txt) : [];
}

/* ---------- Арнаның ашық беті ---------- */
function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}
function htmlText(s) {
  return decodeEntities(s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .trim();
}
function parsePreview(html) {
  const av = html.match(/tgme_widget_message_user_photo[^>]*>\s*<img src="([^"]+)"/);
  const avatar = av ? av[1] : "";
  const blocks = html.split('<div class="tgme_widget_message ').slice(1);
  const msgs = [];
  for (const b of blocks) {
    const im = b.match(/data-post="altynqortogyz\/(\d+)"/);
    if (!im) continue;
    const id = +im[1];
    const tm = b.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
    const text = tm ? htmlText(tm[1]) : "";
    const photos = (b.match(/tgme_widget_message_photo_wrap/g) || []).length;
    const video = /tgme_widget_message_video|tgme_widget_message_roundvideo/.test(b);
    const doc = /tgme_widget_message_document/.test(b);
    msgs.push({ id, text, photos, video, doc });
  }
  return { avatar, msgs };
}
/* Арнаның embed беті бір жазбаның барлық фотосын 800×600 ұсынады
   (t.me/s бетіндегі нұсқа 320×240 — ғана, ұсақ жазуға жетпейді). */
async function embedPhotos(id) {
  let html;
  try {
    html = await fetchText(POST_URL + id + "?embed=1", 2);
  } catch (e) {
    return [];
  }
  if (/tgme_widget_message_video|tgme_widget_message_document/.test(html)) return [];
  return [...new Set([...html.matchAll(/background-image:url\('(https:\/\/cdn[^']+)'\)/g)].map((m) => m[1]))];
}

async function runPreview(opts) {
  const state = loadState();
  const done = new Set(state.processed.map(String));
  const existing = await sbExisting();
  let before = opts.before || 0;
  let added = 0, valid = 0, checked = 0, processed = 0;
  for (let p = 0; p < opts.pages; p++) {
    const html = await fetchText(CH_URL + (before ? "?before=" + before : ""));
    const { avatar, msgs } = parsePreview(html);
    if (!msgs.length) break;
    msgs.sort((a, b) => a.id - b.id);
    for (const m of msgs) {
      if (done.has(String(m.id))) continue;
      const cands = [];
      if (m.text) cands.push(...textGames(m.text));
      if (m.photos && opts.ocr && !m.video && !m.doc) {
        const urls = await embedPhotos(m.id);
        let n = 0;
        for (const u of urls) {
          const file = path.join(INBOX, "tg-" + m.id + "-" + n++ + ".jpg");
          try {
            if (!fs.existsSync(file)) fs.writeFileSync(file, await fetchBuf(u));
          } catch (e) {
            continue;
          }
          try {
            cands.push(...(await imageCandidates(file)));
          } catch (e) {
            console.error("Суретті оқу қатесі:", file, e.message);
          }
        }
      }
      checked += cands.length;
      const ok = validMoves(cands, existing);
      if (ok.length) {
        valid += ok.length;
        const n = await upload(ok, existing, opts.dry);
        added += n;
        console.log("хабарлама " + m.id + ": " + ok.length + " жарамды партия" + (opts.dry ? "" : " (" + n + " жазылды)"));
      }
      done.add(String(m.id));
      if (!opts.dry) state.processed.push(String(m.id));
      processed++;
    }
    const minId = Math.min(...msgs.map((x) => x.id));
    if (!before || minId < before) before = minId;
    else break;
    saveState({ ...state, processed: state.processed.slice(-5000) });
  }
  if (ocrWorker) try { await ocrWorker.terminate(); } catch (e) {}
  console.log(
    "Ашық бет (" + (visionKey() ? "көру моделі" : "Tesseract") + "): өңделді " + processed + " жазба, тексерілген партия " + checked + ", жарамды " + valid + ", Supabase-қа жазылды " + added + "."
  );
}

/* ---------- tools/tg/inbox ---------- */
async function runInbox(opts) {
  const state = loadState();
  const existing = await sbExisting();
  const files = fs.readdirSync(INBOX).filter((f) => !/^\./.test(f));
  let added = 0, valid = 0, checked = 0, processed = 0;
  for (const f of files) {
    const key = "inbox:" + f;
    if (state.processed.includes(key)) continue;
    const full = path.join(INBOX, f);
    let cands = [];
    if (/\.(txt|text)$/i.test(f)) {
      const txt = fs.readFileSync(full, "utf8");
      cands = [...textGames(txt), ...parseOCR.games(txt)];
    } else if (/\.(png|jpe?g|webp|bmp)$/i.test(f)) {
      if (!opts.ocr) continue;
      try {
        cands = await imageCandidates(full);
      } catch (e) {
        console.error("Суретті оқу қатесі:", f, e.message);
        continue;
      }
    } else continue;
    checked += cands.length;
    const ok = validMoves(cands, existing);
    if (ok.length) {
      valid += ok.length;
      const n = await upload(ok, existing, opts.dry);
      added += n;
      console.log(f + ": " + ok.length + " жарамды партия" + (opts.dry ? "" : " (" + n + " жазылды)"));
    }
    if (!opts.dry) { state.processed.push(key); saveState(state); }
    processed++;
  }
  if (ocrWorker) try { await ocrWorker.terminate(); } catch (e) {}
  console.log("Inbox: файл " + processed + ", тексерілген партия " + checked + ", жарамды " + valid + ", жазылды " + added + ".");
}

/* ---------- Bot API (TG_BOT_TOKEN) ---------- */
async function runBot(opts) {
  const token = process.env.TG_BOT_TOKEN;
  if (!token) {
    console.log("TG_BOT_TOKEN жоқ — бот режимі өткізілді. Токенді жобаның құпиясына (Secrets) TG_BOT_TOKEN деп сақтаңыз.");
    return;
  }
  const state = loadState();
  const existing = await sbExisting();
  const api = "https://api.telegram.org/bot" + token + "/";
  let offset = state.botOffset || 0;
  const r = await fetch(
    api + "getUpdates?timeout=0&offset=" + offset + "&allowed_updates=" + encodeURIComponent(JSON.stringify(["channel_post"]))
  );
  const j = await r.json();
  if (!j.ok) {
    console.log("Bot API қате:", j.description || "");
    if (j.error_code === 409) console.log("Ескерту: басқа жерде getUpdates жұмыс істеп тұр (409). Ботты арнаға админ қосып, тек бір тұтынушы қалдырыңыз.");
    return;
  }
  let added = 0, valid = 0, checked = 0, processed = 0;
  for (const u of j.result || []) {
    if (u.update_id >= offset) offset = u.update_id + 1;
    const post = u.channel_post;
    if (!post) continue;
    const chat = post.chat || {};
    if (chat.username !== CH_USER && chat.id !== CH_ID) continue;
    const key = "tg:" + post.message_id;
    if (state.processed.includes(key)) continue;
    const cands = [];
    if (post.caption) cands.push(...textGames(post.caption));
    const photos = post.photo || [];
    if (photos.length && opts.ocr) {
      const ph = photos[photos.length - 1];
      try {
        const fr = await (await fetch(api + "getFile?file_id=" + encodeURIComponent(ph.file_id))).json();
        if (fr.ok) {
          const buf = await fetchBuf("https://api.telegram.org/file/bot" + token + "/" + fr.result.file_path);
          const file = path.join(INBOX, "bot-" + post.message_id + ".jpg");
          fs.writeFileSync(file, buf);
          cands.push(...(await imageCandidates(file)));
        }
      } catch (e) {
        console.error("фото жүктеу қатесі:", e.message);
      }
    }
    checked += cands.length;
    const ok = validMoves(cands, existing);
    if (ok.length) {
      valid += ok.length;
      added += await upload(ok, existing, opts.dry);
    }
    if (!opts.dry) state.processed.push(key);
    processed++;
  }
  state.botOffset = offset;
  if (!opts.dry) saveState(state);
  if (ocrWorker) try { await ocrWorker.terminate(); } catch (e) {}
  console.log("Бот: жазба " + processed + ", тексерілген партия " + checked + ", жарамды " + valid + ", жазылды " + added + ".");
}

/* ---------- CLI ---------- */
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const opts = {
  pages: Math.max(1, +val("--pages", "1") || 1),
  before: +val("--before", "0") || 0,
  ocr: !flag("--no-ocr"),
  dry: flag("--dry"),
};

if (require.main === module) {
  (async () => {
    if (flag("--bot")) await runBot(opts);
    if (flag("--inbox")) await runInbox(opts);
    if (flag("--bot") || flag("--inbox")) return;
    await runPreview(opts);
  })().catch((e) => {
    console.error("Агент қатесі:", e.message || e);
    process.exit(1);
  });
}
module.exports = { visionMoves, parseVisionText, imageCandidates, textGames, validMoves };
