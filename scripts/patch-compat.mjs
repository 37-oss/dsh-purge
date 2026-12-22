/**
 * 对着一份已安装的 dsh 跑补丁兼容性体检：列出 applied / pattern_found / skipped / missing_file / drifted，
 * 并把 drifted 的 pattern 与目标文件里最相近的几行打出来，便于逐条改写。
 *
 * 一个补丁可以映射到多个文件（file 数组 + map 里 allExisting 的数组），体检按「任一文件命中」算。
 *
 * 用法：
 *   node scripts/patch-compat.mjs <aiBase> [--only=13,14,67] [--dump]
 * 例：
 *   node scripts/patch-compat.mjs /opt/node24/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai --only=67 --dump
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const core = await import(pathToFileURL(path.join(root, "lib", "core.js")).href);

const args = process.argv.slice(2);
const aiBase = args.find((a) => !a.startsWith("-"));
if (!aiBase) {
  console.error("usage: node scripts/patch-compat.mjs <aiBase> [--only=1,2] [--dump]");
  process.exit(2);
}
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean).map(Number);
const dump = args.includes("--dump");

const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const toList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : typeof v === "string" ? [v] : []);
const patHits = (pat, t) => {
  if (typeof pat === "string") return t.includes(pat);
  if (pat instanceof RegExp) return new RegExp(pat.source, pat.flags.replace(/g/g, "")).test(t);
  return false;
};
const map = core.targetFiles(aiBase, process.env.DSH_HOME || path.join(process.env.HOME || "/root", ".dsh"));

const rows = [];
for (const p of core.ALL_PATCHES) {
  if (only.length && !only.includes(p.id)) continue;
  const keys = Array.isArray(p.file) ? p.file : [p.file];
  const fps = [...new Set(keys.flatMap((k) => toList(map[k])))].filter((fp) => fp && fs.existsSync(fp));
  const pats = p.replacements ? p.replacements.map((r) => r.pattern) : p.patterns || [];
  const reps = p.replacements ? p.replacements.map((r) => r.replace) : [p.replace];
  const pat0 = typeof pats[0] === "string" ? pats[0] : pats[0]?.source ?? "";
  const markers = [].concat(p.markers || [], p.marker || []);
  let state = "missing_file";
  let hitFile = "";
  if (fps.length > 0) {
    const texts = fps.map((fp) => [fp, fs.readFileSync(fp, "utf8")]);
    const hitMarker = texts.find(([, t]) => markers.some((m) => t.includes(m)));
    const hitPattern = texts.find(([, t]) => pats.some((x) => patHits(x, t)));
    if (hitMarker) { state = "applied"; hitFile = hitMarker[0]; }
    else if (hitPattern) { state = "pattern_found"; hitFile = hitPattern[0]; }
    else { state = "drifted"; hitFile = fps[0]; }
  }
  // optional / softSettle 补丁本来就可能不匹配（迁移清理、平台限定），不算需要改写的 drifted
  if (state === "drifted" && (p.optional || p.softSettle)) state = "optional";
  rows.push({ p, fps, fp: hitFile || fps[0] || "", pat0, rep0: typeof reps[0] === "string" ? reps[0] : "", state });
}

const count = {};
for (const r of rows) count[r.state] = (count[r.state] || 0) + 1;
console.log(JSON.stringify(count));

for (const r of rows) {
  if (r.state === "applied") continue;
  console.log("\n#### #" + r.p.id + " " + r.p.name + "  [" + r.state + "]  " + (r.fp ? String(r.fp) : "?"));
  console.log("  OLD pat: " + JSON.stringify(norm(r.pat0).slice(0, 170)));
  console.log("  OLD rep: " + JSON.stringify(norm(r.rep0).slice(0, 170)));
  if (!dump || !r.fp || !fs.existsSync(r.fp)) continue;
  const t = fs.readFileSync(r.fp, "utf8");
  const words = [...new Set(norm(r.pat0).split(/[^A-Za-z0-9_$]+/).filter((w) => w.length >= 5))];
  const lines = t.split("\n");
  const scored = lines
    .map((l, i) => ({ i, l, s: words.filter((w) => l.includes(w)).length }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  for (const c of scored) console.log("  L" + (c.i + 1) + " (" + c.s + "/" + words.length + "): " + c.l.trim().slice(0, 180));
}
