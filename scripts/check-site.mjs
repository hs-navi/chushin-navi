// 公開サイト（GitHub Pages）のデータが、手元の data/*.json と同じ中身で読めるかを確かめる。
// push のあとに実行する： node scripts/check-site.mjs
// 公開の反映を最大 10 分待つ（--wait 秒 で変更可）。すべて一致すれば OK（終了コード 0）、だめなら NG（終了コード 1）。
import { readFileSync, readdirSync } from "node:fs";

const BASE = "https://hs-navi.github.io/chushin-navi/";
const waitArg = process.argv.indexOf("--wait");
const WAIT_SEC = waitArg > 0 ? Number(process.argv[waitArg + 1]) : 600;
const INTERVAL_SEC = 30;

const dataDir = new URL("../data/", import.meta.url);
const files = readdirSync(dataDir).filter((f) => f.endsWith(".json")).sort();
const local = Object.fromEntries(files.map((f) => [f, JSON.stringify(JSON.parse(readFileSync(new URL(f, dataDir), "utf8")))]));

async function checkOnce() {
  const problems = [];
  for (const f of files) {
    try {
      const r = await fetch(`${BASE}data/${f}?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) { problems.push(`${f}: HTTP ${r.status}`); continue; }
      const text = await r.text();
      if (!text.trim()) { problems.push(`${f}: 中身が空`); continue; }
      let pub;
      try { pub = JSON.stringify(JSON.parse(text)); } catch { problems.push(`${f}: JSONとして読めない`); continue; }
      if (pub !== local[f]) problems.push(`${f}: 手元と内容が違う（まだ反映されていない可能性）`);
    } catch (e) { problems.push(`${f}: 取得できない (${e.message})`); }
  }
  for (const p of ["", "nyushi.html", "events.html"]) {
    try {
      const r = await fetch(`${BASE}${p}?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) problems.push(`${p || "index.html"}: HTTP ${r.status}`);
    } catch (e) { problems.push(`${p || "index.html"}: 取得できない (${e.message})`); }
  }
  return problems;
}

const deadline = Date.now() + WAIT_SEC * 1000;
let problems;
for (;;) {
  problems = await checkOnce();
  if (!problems.length || Date.now() + INTERVAL_SEC * 1000 > deadline) break;
  await new Promise((r) => setTimeout(r, INTERVAL_SEC * 1000));
}
if (problems.length) {
  console.log(`NG: 公開サイトのデータに問題があります（${BASE}）`);
  for (const p of problems) console.log("  - " + p);
  process.exit(1);
}
console.log(`OK: 公開サイトのデータ ${files.length} 件が手元と一致しています（${BASE}）`);
