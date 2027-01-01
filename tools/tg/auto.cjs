"use strict";
/*
 * Автоматты алу: «Алтын қор» арнасының ашық беті (t.me/s/altynqortogyz) →
 * Supabase public.debuts. GitHub Actions әр 6 сағат сайын іске қосады:
 *   node auto.cjs --pages 1
 *   node auto.cjs --pages 1 --dry
 *
 * Суретті көру моделі (Gemini) оқымаса (мысалы 429 квота), жазба «өңделді»
 * деп белгіленбейді — келесі жүрісте қайта оқылады.
 */
const fs = require("fs");
const path = require("path");
const pull = require("./pull.cjs");
const book = require("./book.cjs");

const CH_URL = "https://t.me/s/altynqortogyz";
const POST_URL = "https://t.me/altynqortogyz/";
const SBU = "https://iygzrmtafvkggtcnkybo.supabase.co";
const SBK = "sb_publishable_93C21ltcbaPoWGcTKM02cg_Fy9hm0qG";
const sbh = () => ({ apikey: SBK, Authorization: "Bearer " + SBK, "Content-Type": "application/json" });

const OUT = path.join(__dirname, "out");
const INBOX = path.join(__dirname, "inbox");
const STATE_F = path.join(OUT, "pull-state.json");
fs.mkdirSync(INBOX, { recursive: true });

function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_F, "utf8"));
    return { processed: Array.isArray(s.processed) ? s.processed : [] };
  } catch (e) {
    return { processed: [] };
  }
}
const saveState = (s) => fs.writeFileSync(STATE_F, JSON.stringify({ processed: s.processed.slice(-5000) }));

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

/* ---------- Арна беті ---------- */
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
  return msgs;
}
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

async function main() {
  const args = process.argv.slice(2);
  const val = (n, d) => {
    const i = args.indexOf(n);
    return i >= 0 && args[i + 1] ? args[i + 1] : d;
  };
  const pages = Math.max(1, +val("--pages", "1") || 1);
  const dry = args.includes("--dry");
  const key = process.env.GEMINI_API_KEY || process.env.VISION_API_KEY || "";

  const state = loadState();
  const done = new Set(state.processed.map(String));
  const existing = await sbExisting();
  let before = 0, added = 0, valid = 0, checked = 0, processed = 0, skipped = 0;

  for (let p = 0; p < pages; p++) {
    const html = await fetchText(CH_URL + (before ? "?before=" + before : ""));
    const msgs = parsePreview(html);
    if (!msgs.length) break;
    msgs.sort((a, b) => a.id - b.id);
    for (const m of msgs) {
      if (done.has(String(m.id))) continue;
      const cands = [];
      if (m.text) cands.push(...pull.textGames(m.text));
      let failed = false;
      if (m.photos && !m.video && !m.doc) {
        if (!key) {
          failed = true; // кілт жоқ — суретті кейін оқу үшін өткізіп тұрамыз
        } else {
          const urls = await embedPhotos(m.id);
          let n = 0;
          for (const u of urls) {
            const file = path.join(INBOX, "tg-" + m.id + "-" + n++ + ".jpg");
            try {
              if (!fs.existsSync(file)) fs.writeFileSync(file, await fetchBuf(u));
              const g = await pull.visionMoves(file);
              cands.push(...g);
            } catch (e) {
              failed = true;
              console.error("хабарлама " + m.id + ": " + e.message.slice(0, 120));
              break;
            }
          }
        }
      }
      if (failed) {
        skipped++;
        continue; // өңделді деп белгіленбейді
      }
      checked += cands.length;
      const ok = pull.validMoves(cands, existing);
      if (ok.length) {
        valid += ok.length;
        for (const moves of ok) {
          if (dry) {
            console.log("  (dry) жарамды партия:", moves.length, "жүріс");
            continue;
          }
          try {
            await sbInsert(moves);
            added++;
          } catch (e) {
            console.error("Supabase жазу қатесі:", e.message);
            failed = true;
            break;
          }
        }
      }
      if (failed) {
        skipped++;
        continue;
      }
      done.add(String(m.id));
      processed++;
      if (!dry) {
        state.processed.push(String(m.id));
        saveState(state);
      }
    }
    const minId = Math.min(...msgs.map((x) => x.id));
    if (!before || minId < before) before = minId;
    else break;
  }
  console.log(
    "Авто: өңделді " + processed + ", өткізілді " + skipped + ", тексерілген партия " + checked +
      ", жарамды " + valid + ", Supabase-қа жазылды " + added + (dry ? " (dry)" : "") + "."
  );
  if (skipped && !key) console.log("GEMINI_API_KEY жоқ — суретті жазбалар кейін қайталанады.");
}

main().catch((e) => {
  console.error("Авто қатесі:", e.message || e);
  process.exit(1);
});
