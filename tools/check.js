// npm run check: syntax-check every JS file, then run the secret scan.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set([".git", ".work", "node_modules", ".vercel", ".freebuff"]);
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs)$/.test(e.name)) files.push(p);
  }
}
walk(ROOT);
files.sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ["--check", f], { encoding: "utf8" });
  if (r.status !== 0) {
    failed++;
    console.error(`SYNTAX FAIL ${path.relative(ROOT, f)}`);
    console.error(r.stderr || r.stdout);
  }
}
console.log(`node --check: ${files.length - failed}/${files.length} JS files OK`);
const scan = spawnSync(process.execPath, [path.join(ROOT, "tools", "secret-scan.js")], { stdio: "inherit" });
if (scan.status !== 0) failed++;
process.exit(failed ? 1 : 0);
