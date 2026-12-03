"use strict";
/*
 * Сынақ суретін жасайды (тек тексеру үшін): цифрлармен жазылған партиялар.
 *   node mk-test.cjs  → inbox/test-1.png, inbox/test-2.png
 * Ешқандай тәуелділік жоқ: PNG өзі жиналады (zlib).
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const F = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "001", "001"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  x: ["101", "101", "010", "101", "101"],
  ".": ["000", "000", "000", "000", "010"],
  ":": ["000", "010", "000", "010", "000"],
  " ": ["000", "000", "000", "000", "000"],
  "\n": [],
};

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, pix) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    pix.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function render(lines, file) {
  const S = 8, GW = 3, GH = 5, GWID = S + S, LINE = S * 9;
  const cols = Math.max(...lines.map((l) => l.length));
  const w = Math.max(200, 30 + cols * GWID);
  const h = 30 + lines.length * LINE;
  const pix = Buffer.alloc(w * h * 3, 255);
  const rect = (x, y) => {
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const p = ((y + j) * w + x + i) * 3;
      pix[p] = 20; pix[p + 1] = 20; pix[p + 2] = 20;
    }
  };
  lines.forEach((line, li) => {
    let cx = 20;
    const cy = 20 + li * LINE;
    for (const ch of line) {
      const g = F[ch] || F[" "];
      for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) if (g[r][c] === "1") rect(cx + c * S, cy + r * S);
      cx += GWID;
    }
  });
  fs.writeFileSync(file, png(w, h, pix));
}

const dir = path.join(__dirname, "inbox");
fs.mkdirSync(dir, { recursive: true });
render(
  [
    "1. 43 98",
    "2. 99 44x",
    "3. 12 13",
    "4. 57 26",
    "5. 81 65",
    "6. 34 92",
    "7. 76 18",
    "8. 25 57",
  ],
  path.join(dir, "test-1.png")
);
render(
  [
    "1. 72 41",
    "2. 18 36",
    "3. 95 24",
    "4. 63 87",
    "5. 29 51",
    "6. 46 73",
    "7. 84 19",
    "8. 57 62",
  ],
  path.join(dir, "test-2.png")
);
console.log("Сынақ суреттері дайын: tools/tg/inbox/test-1.png, test-2.png");
