// Sync lesson knowledge from the official Ta3allam repo into generated files.
// Source order: local path argument -> .work/ta3allam-site -> shallow sparse clone -> raw GitHub files.
// Lesson text comes from the official PDFs (extracted with pdftotext). Nothing is hand-written.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORK = path.join(ROOT, ".work");
const CACHE_PDFS = path.join(WORK, "pdfs");
const SITE = process.env.SITE_URL || "https://ta3allam-five.vercel.app/#/";
const RAW = "https://raw.githubusercontent.com/gio9778/Ta3allam/main";
const OFFICIAL = "https://github.com/gio9778/Ta3allam.git";
const BIDI = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

fs.mkdirSync(CACHE_PDFS, { recursive: true });
fs.mkdirSync(path.join(ROOT, "knowledge"), { recursive: true });
fs.mkdirSync(path.join(ROOT, "server-data"), { recursive: true });

function log(...a) {
  console.log(...a);
}

function hasPdftotext() {
  try {
    execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
    return true;
  } catch (e) {
    // Poppler's `pdftotext -v` exits with code 99 on some builds (including Windows).
    return e && (e.status === 99 || e.status === 0);
  }
}

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, ...opts });
}

async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function sparseClone() {
  const dest = path.join(WORK, "ta3allam-site");
  if (fs.existsSync(path.join(dest, ".git"))) return dest;
  fs.mkdirSync(WORK, { recursive: true });
  run("git", ["clone", "--depth", "1", "--filter=blob:none", "--sparse", "--branch", "main", OFFICIAL, dest], { stdio: "pipe" });
  run("git", ["-C", dest, "sparse-checkout", "set", "assets", "css", "data", "js", "tools"], { stdio: "pipe" });
  return dest;
}

async function resolveSource() {
  const first = process.argv[2];
  const arg = first && !first.startsWith("-") ? first : "";
  if (arg) {
    const p = path.resolve(arg);
    if (fs.existsSync(path.join(p, "data", "lessons.js"))) return { kind: "local", dir: p };
    throw new Error(`Local source has no data/lessons.js: ${p}`);
  }
  const workSite = path.join(WORK, "ta3allam-site");
  if (fs.existsSync(path.join(workSite, "data", "lessons.js"))) {
    try {
      run("git", ["-C", workSite, "pull", "--ff-only"], { stdio: "pipe" });
    } catch {
      log("Note: git pull failed (offline or sparse clone); using the current local checkout.");
    }
    return { kind: "local", dir: workSite };
  }
  try {
    return { kind: "local", dir: sparseClone() };
  } catch (e) {
    log("Clone failed; falling back to raw GitHub files.");
    return { kind: "raw" };
  }
}

async function loadCatalog(source) {
  let code;
  if (source.kind === "local") {
    code = fs.readFileSync(path.join(source.dir, "data", "lessons.js"), "utf8");
  } else {
    code = (await fetchBuffer(`${RAW}/data/lessons.js`)).toString("utf8");
  }
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const data = ctx.window.TA3ALLAM_DATA;
  if (!data || !Array.isArray(data.lessons) || !Array.isArray(data.subjects)) {
    throw new Error("data/lessons.js did not define window.TA3ALLAM_DATA.subjects/lessons");
  }
  return data;
}

async function ensurePdf(source, lesson) {
  const id = lesson.id;
  const cache = path.join(CACHE_PDFS, `${id}.pdf`);
  if (source.kind === "local") {
    const localPdf = path.join(source.dir, lesson.pdf || `pdf/${id}.pdf`);
    if (fs.existsSync(localPdf) && fs.statSync(localPdf).size > 1000) return localPdf;
  }
  if (fs.existsSync(cache) && fs.statSync(cache).size > 1000) return cache;
  const url = `${RAW}/${lesson.pdf || `pdf/${id}.pdf`}`;
  log(`Downloading PDF ${id}...`);
  const buf = await fetchBuffer(url);
  if (buf.length < 1000 || buf.subarray(0, 4).toString() !== "%PDF") throw new Error(`Invalid PDF for ${id}`);
  fs.writeFileSync(cache, buf);
  return cache;
}

export function cleanPdfText(raw, { subjectName = "", title = "" } = {}) {
  let s = String(raw || "").replace(/\r\n?/g, "\n").replace(BIDI, "").replace(/\f/g, "\n");
  s = s.normalize("NFKC");
  s = s.replace(/\u200b|\u200c|\u200d|\u2060|\ufeff/g, "");
  // Font/ligature artifacts seen in the official PDFs.
  s = s.replace(/األ/g, "الأ").replace(/اإل/g, "الإ").replace(/اآل/g, "الآ");
  s = s.replace(/\s+([\u064B-\u065F\u0670])/g, "$1");
  s = s.replace(/[ \t]+/g, " ");

  const dropExact = new Set([
    "تعلّم",
    "تعلم",
    "Ta3allam",
    "الدرس",
    "المستوى السادس",
    subjectName,
    title,
  ].filter(Boolean));
  const lines = [];
  for (let line of s.split("\n")) {
    line = line.trim();
    if (!line) continue;
    if (dropExact.has(line)) continue;
    if (/^Ta3allam/.test(line) || /gio9778\.github\.io/i.test(line)) continue;
    if (/^صفحة\s*\d+\s*من\s*\d+$/.test(line)) continue;
    if (/^https?:\/\//i.test(line)) continue;
    if (/^[\s\-–—•·.]+$/.test(line)) continue;
    line = line.replace(/^(الدرس)\s*(\d+)\s+/, "$1 $2: ");
    if (lines.length && lines[lines.length - 1] === line) continue;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

function makeSummary(text, title) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter((l) => l && l !== title);
  let out = "";
  for (const line of lines) {
    if (out.length >= 260) break;
    if (line.length <= 2) continue;
    out += (out ? " " : "") + line;
    if (out.length >= 140 && /[.؟!:]$/.test(line)) break;
  }
  if (!out) out = title;
  return out.length > 320 ? out.slice(0, 317).trimEnd() + "…" : out;
}

function makeKeyPoints(text, title) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter((l) => l && l !== title);
  const picked = [];
  const seen = new Set();
  const add = (line) => {
    const t = line.replace(/^[•\-–*]\s*/, "").trim();
    if (t.length < 3 || t.length > 160 || seen.has(t)) return;
    seen.add(t);
    picked.push(t);
  };
  for (const line of lines) {
    if (/^([0-9٠-٩]+)[.)\-–:]\s+/.test(line) || /^[•\-–*]\s+/.test(line)) add(line);
    if (picked.length >= 8) break;
  }
  if (picked.length < 3) {
    for (const line of lines) {
      if (line.length <= 70 && !/[.؟!?)]$/.test(line)) add(line);
      if (picked.length >= 6) break;
    }
  }
  if (!picked.length) {
    for (const line of lines.slice(0, 3)) add(line.length > 160 ? line.slice(0, 160) : line);
  }
  return picked.slice(0, 8);
}

export function lessonUrl(id) {
  let base = SITE;
  if (base.endsWith("#/")) base = base.slice(0, -2);
  else if (base.endsWith("#")) base = base.slice(0, -1);
  if (!base.endsWith("/")) base += "/";
  return base + "#/lesson/" + encodeURIComponent(id);
}

export function buildLesson(l, subject, rawText) {
  const title = String(l.title || "").trim();
  const text = cleanPdfText(rawText, { subjectName: subject.name, title });
  return {
    id: l.id,
    subject: l.subject,
    subjectName: subject.name,
    title,
    unit: subject.name,
    summary: makeSummary(text, title),
    keyPoints: makeKeyPoints(text, title),
    text,
    url: lessonUrl(l.id),
    pages: l.pages || 0,
  };
}

async function main() {
  if (!hasPdftotext()) {
    console.error("pdftotext was not found. Install Poppler (pdftotext) and run npm run sync again.");
    process.exit(1);
  }
  const source = await resolveSource();
  log(`Source: ${source.kind === "local" ? source.dir : "raw GitHub files"}`);
  const data = await loadCatalog(source);
  const subjectById = new Map(data.subjects.map((s) => [s.id, s]));
  const only = process.argv.includes("--limit") ? Number(process.argv[process.argv.indexOf("--limit") + 1]) : 0;
  const list = only > 0 ? data.lessons.slice(0, only) : data.lessons;
  const lessons = [];
  const ocrLessons = [];
  let failed = 0;
  for (const l of list) {
    const subject = subjectById.get(l.subject) || { id: l.subject, name: l.subject, icon: "📘", color: "#2563eb" };
    try {
      const pdf = await ensurePdf(source, l);
      let raw = run("pdftotext", ["-enc", "UTF-8", pdf, "-"]);
      const text = cleanPdfText(raw, { subjectName: subject.name, title: l.title });
      if (text.length < 30) {
        // Scanned PDFs have no text layer. Fall back to local OCR text when present.
        const ocrFile = path.join(WORK, "ocr-text", `${l.id}.txt`);
        const ocrRaw = fs.existsSync(ocrFile) ? fs.readFileSync(ocrFile, "utf8") : "";
        if (cleanPdfText(ocrRaw, { subjectName: subject.name, title: l.title }).length < 30) {
          throw new Error("extracted text is too short and no OCR fallback found");
        }
        log(`OCR fallback for ${l.id} (scanned PDF, OCR text may contain errors)`);
        ocrLessons.push(l.id);
        raw = ocrRaw;
      }
      const built = buildLesson(l, subject, raw);
      lessons.push(built);
      if (lessons.length % 20 === 0) log(`Processed ${lessons.length}/${list.length}`);
    } catch (e) {
      failed++;
      console.error(`FAIL ${l.id}: ${e.message}`);
    }
  }
  if (!lessons.length) {
    console.error("No lessons were synced. Generated files were not changed.");
    process.exit(1);
  }

  const syncedAt = new Date().toISOString();
  const subjects = data.subjects.map((s) => ({ id: s.id, name: s.name, icon: s.icon, color: s.color }));
  const counts = {};
  for (const l of lessons) counts[l.subject] = (counts[l.subject] || 0) + 1;

  const serverFile = path.join(ROOT, "server-data", "lessons.js");
  fs.writeFileSync(
    serverFile,
    `// GENERATED by scripts/sync-lessons.js from the official Ta3allam repo. Do not edit by hand.\n// syncedAt: ${syncedAt}\nexport default ${JSON.stringify(lessons)};\n`,
    "utf8",
  );

  const index = {
    syncedAt,
    subjects,
    lessons: lessons.map((l) => ({ id: l.id, subject: l.subject, title: l.title })),
  };
  const indexFile = path.join(ROOT, "knowledge", "lessons-index.js");
  fs.writeFileSync(
    indexFile,
    `// GENERATED by scripts/sync-lessons.js. Do not edit by hand.\n(function (g) {\n  g.TA3ALLAM_AI_INDEX = ${JSON.stringify(index)};\n})(typeof window !== "undefined" ? window : globalThis);\n`,
    "utf8",
  );

  const meta = { count: lessons.length, failed, ocrLessons, subjects: subjects.map((s) => ({ id: s.id, name: s.name, count: counts[s.id] || 0 })), syncedAt, source: "https://github.com/gio9778/Ta3allam" };
  fs.writeFileSync(path.join(ROOT, "knowledge", "meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");

  log(`Synced ${lessons.length} lessons (${failed} failed).`);
  for (const s of meta.subjects) log(`  ${s.name}: ${s.count}`);
  log(`Wrote server-data/lessons.js, knowledge/lessons-index.js, knowledge/meta.json`);
  if (failed) process.exitCode = 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error("Sync failed:", e.message);
    process.exit(1);
  });
}
