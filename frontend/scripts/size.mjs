// The initial JavaScript of the build, gzip: the entry chunk of dist/.vite/manifest.json and every chunk it imports
// statically (what the browser must load before the first screen). Lazy chunks (dynamicImports) are not counted.
// Exits 1 over the budget (docs/FRONTEND.md «Сборка»). Run after npm run build. The budget is an alarm for a gross
// mistake (a heavy library in the initial chunk), not a goal to optimise for: there are about ten students (D-109).
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const BUDGET_KB = 250;
const dist = new URL("../dist/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL(".vite/manifest.json", dist), "utf8"));

const entries = Object.entries(manifest).filter(([, chunk]) => chunk.isEntry);
if (entries.length !== 1) throw new Error(`expected one entry chunk, found ${String(entries.length)}`);

const seen = new Set();
const css = new Set();
const todo = [entries[0][0]];
while (todo.length > 0) {
  const key = todo.pop();
  if (seen.has(key)) continue;
  seen.add(key);
  const chunk = manifest[key];
  for (const file of chunk.css ?? []) css.add(file);
  todo.push(...(chunk.imports ?? []));
}

async function gzipKb(file) {
  const bytes = await readFile(new URL(file, dist));
  return { raw: bytes.length / 1024, gz: gzipSync(bytes, { level: 9 }).length / 1024 };
}

let js = 0;
for (const key of seen) {
  const { raw, gz } = await gzipKb(manifest[key].file);
  js += gz;
  console.log(`js   ${manifest[key].file}  ${raw.toFixed(1)} KB, gzip ${gz.toFixed(1)} KB`);
}
for (const file of css) {
  const { raw, gz } = await gzipKb(file);
  console.log(`css  ${file}  ${raw.toFixed(1)} KB, gzip ${gz.toFixed(1)} KB`);
}
console.log(`initial JS, gzip: ${js.toFixed(1)} KB of ${String(BUDGET_KB)} KB`);
if (js > BUDGET_KB) {
  console.error("over the budget");
  process.exitCode = 1;
}
