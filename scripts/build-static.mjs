// Статикалық сайтты жинау: ешқандай тәуелділік орнатпайды.
// dist/client — браузерге кететін файлдар, dist/study/index.js — Worker.
import { cpSync, mkdirSync, readdirSync, copyFileSync, rmSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, "dist");
const client = join(out, "client");

rmSync(out, { recursive: true, force: true });
mkdirSync(client, { recursive: true });

const files = ["index.html", "a.css", "b.css", "c.css", "app1.js", "app1b.js", "app2.js", "engine.js"];
for (const f of files) copyFileSync(join(root, f), join(client, f));

// public/ ішіндегі суреттер, favicon және т.б.
const pub = join(root, "public");
for (const name of readdirSync(pub)) {
  if (name.startsWith(".") || name.endsWith(".map")) continue;
  const src = join(pub, name);
  if (statSync(src).isDirectory()) cpSync(src, join(client, name), { recursive: true });
  else copyFileSync(src, join(client, name));
}

mkdirSync(join(out, "study"), { recursive: true });
copyFileSync(join(root, "worker", "index.js"), join(out, "study", "index.js"));

console.log("Жиналды: dist/client (" + (files.length + readdirSync(pub).length) + " файл) және dist/study/index.js");
