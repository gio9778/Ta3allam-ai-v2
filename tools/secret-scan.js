// Secret scan: fails if a tracked/untracked repo file looks like it contains a real key/token.
// Never prints the secret value. Run before every commit.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BINARY = /\.(png|jpe?g|gif|webp|ico|ttf|woff2?|pdf|zip|gz|tgz|mp3|mp4|woff)$/i;
const SKIP_FILES = new Set([".env.local", ".env.example"]);
const SKIP_NAMES = [/^Api\.txt$/i, /^Gemini_Generated_Image_/i, /^package-lock\.json$/i];

const PATTERNS = [
  ["Google API key (AIza...)", /AIza[0-9A-Za-z_\-]{30,}/],
  ["Google OAuth/API key (AQ....)", /AQ\.[0-9A-Za-z_\-]{20,}/],
  ["Google OAuth token (ya29...)", /ya29\.[0-9A-Za-z_\-]{20,}/],
  ["GitHub token (ghp_...)", /ghp_[0-9A-Za-z]{30,}/],
  ["GitHub token (github_pat_...)", /github_pat_[0-9A-Za-z_]{30,}/],
  ["OpenAI-style key (sk-...)", /sk-[0-9A-Za-z]{20,}/],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["Bearer token", /Bearer\s+[A-Za-z0-9._\-]{24,}/],
  ["Upstash token assignment", /UPSTASH_REDIS_REST_TOKEN\s*=\s*[A-Za-z0-9_\-]{20,}/],
];

function gitList() {
  try {
    const out = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    return out.split("\0").filter(Boolean);
  } catch {
    const files = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if ([".git", ".work", "node_modules", ".vercel", ".freebuff"].includes(e.name)) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else files.push(path.relative(ROOT, p).replace(/\\/g, "/"));
      }
    };
    walk(ROOT);
    return files;
  }
}

function stagedFiles() {
  try {
    return execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR"], { cwd: ROOT, encoding: "utf8" })
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const problems = [];
const files = gitList();
for (const rel of files) {
  const base = path.basename(rel);
  if (SKIP_FILES.has(rel) || SKIP_NAMES.some((re) => re.test(base))) continue;
  if (BINARY.test(rel)) continue;
  let text;
  try {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) continue;
    if (fs.statSync(p).size > 4 * 1024 * 1024) continue;
    text = fs.readFileSync(p, "utf8");
  } catch {
    continue;
  }
  if (/^\.env(?:\.|$)/.test(rel)) {
    problems.push(`${rel}: a real .env* file must not be in the repo (only .env.example)`);
    continue;
  }
  if (base === "GEMINI_API_KEY" || rel === "Api.txt") {
    problems.push(`${rel}: secret file must not be in the repo`);
    continue;
  }
  for (const [name, re] of PATTERNS) {
    if (re.test(text)) {
      // Ignore obvious placeholders in .env.example.
      if (rel === ".env.example" && /your_|placeholder|example/i.test(text)) continue;
      problems.push(`${rel}: looks like ${name}`);
    }
  }
  if (rel === ".env.example") {
    const bad = text
      .split(/\r?\n/)
      .filter((l) => /^\s*(GEMINI_API_KEY|UPSTASH_REDIS_REST_TOKEN)\s*=/.test(l))
      .filter((l) => !/=\s*(your_|$|placeholder|example)/i.test(l));
    if (bad.length) problems.push(`${rel}: env value must be a placeholder`);
  }
}

for (const rel of stagedFiles()) {
  if (/(^|\/)\.env(?:\.|$)/.test(rel) && rel !== ".env.example") problems.push(`${rel}: .env* file is staged`);
  if (/^Api\.txt$/i.test(rel) || /^Gemini_Generated_Image_/i.test(rel)) problems.push(`${rel}: secret/input file is staged`);
}

if (problems.length) {
  console.error(`SECRET SCAN FAILED (${problems.length}):`);
  for (const p of problems) console.error(" - " + p);
  process.exit(1);
}
console.log(`SECRET SCAN OK (${files.length} repo files checked, no keys/tokens found, no .env* staged).`);
