#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { walk } from "./walker.js";
import { analyse } from "./analyze.js";
import { renderJson, renderMarkdown, renderCompact, type AnalysisResult } from "./report.js";

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : fallback;
}
const has = (name: string) => process.argv.includes(name);

function usage() {
  console.log(`rescue-audit — audit code AI/vibe-coded, đo trước/sau

  rescue-audit audit <dir> [--md out.md] [--json out.json] [--compare before.json] [--quiet]
  rescue-audit --version

  Không cần cài gì thêm, không gọi mạng. Chỉ đọc file trong <dir>.`);
}

async function main() {
  const cmd = process.argv[2];

  if (!cmd || cmd === "-h" || cmd === "--help") return usage();
  if (cmd === "--version") return console.log("rescue-audit 0.1.0");

  if (cmd !== "audit") {
    console.error(`Lệnh không rõ: ${cmd}`);
    return usage();
  }

  const dir = resolve(process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : ".");
  const files = await walk(dir);
  if (!files.length) {
    console.error(`Không tìm thấy file source nào trong ${dir}`);
    process.exitCode = 2;
    return;
  }

  const result = analyse(dir, files);

  // optional comparison against a previous JSON snapshot
  let before: AnalysisResult | undefined;
  const cmp = arg("--compare");
  if (cmp) {
    try {
      before = JSON.parse(await readFile(resolve(cmp), "utf8")) as AnalysisResult;
    } catch (e) {
      console.error(`--compare: không đọc được ${cmp}`);
    }
  }

  const jsonOut = arg("--json");
  if (jsonOut) {
    await writeFile(resolve(jsonOut), renderJson(result), "utf8");
    console.log(`json → ${resolve(jsonOut)}`);
  }

  const mdOut = arg("--md");
  if (mdOut) {
    const md = renderMarkdown(result, before);
    await writeFile(resolve(mdOut), md, "utf8");
    console.log(`markdown → ${resolve(mdOut)}`);
  }

  if (!has("--quiet")) {
    console.log("");
    console.log(renderCompact(result));
    if (before) {
      console.log("");
      console.log(`  so với snapshot trước: risk ${before.riskScore} → ${result.riskScore} (${result.riskScore - before.riskScore >= 0 ? "+" : ""}${result.riskScore - before.riskScore})`);
      console.log(`  critical ${before.bySeverity.critical} → ${result.bySeverity.critical}, high ${before.bySeverity.high} → ${result.bySeverity.high}`);
      console.log(`  duplication ${before.duplicationPct}% → ${result.duplicationPct}%`);
    }
    console.log("");
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
