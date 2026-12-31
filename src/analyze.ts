import { SourceFile, stripNoise, isComment } from "./walker.js";
import type { Finding, Severity } from "./types.js";
import type { AnalysisResult } from "./report.js";

const snip = (line: string) => line.trim().slice(0, 160);

function push(
  out: Finding[],
  rule: string,
  severity: Severity,
  impact: number,
  f: SourceFile,
  i: number,
  message: string
) {
  out.push({
    rule,
    severity,
    file: f.rel,
    line: i + 1,
    message,
    snippet: snip(f.lines[i] ?? ""),
    impact,
  });
}

/* ---------------------------------------------------------------- rules */

function ruleSwallowedErrors(f: SourceFile, out: Finding[]) {
  const L = f.lines;
  for (let i = 0; i < L.length; i++) {
    const s = stripNoise(L[i]);
    if (/\bcatch\s*(\([^)]*\))?\s*\{/.test(s) || /\bcatch\s*(\([^)]*\))?\s*\{/.test(L[i])) {
      const body = L.slice(i, i + 6).join(" ").replace(/\s+/g, " ");
      if (/\bcatch\s*(\([^)]*\))?\s*\{\s*\}/.test(body)) {
        push(out, "swallowed-error", "critical", 9, f, i, "Empty catch block — the failure is silent.");
      } else if (/\bcatch\s*(\([^)]*\))?\s*\{\s*(console\.(log|error|warn)|log(ger)?\.\w+|logger\.\w+|print\()/.test(body) && !/\bthrow\b/.test(body)) {
        push(out, "swallowed-error", "high", 7, f, i, "catch only logs — the caller keeps going as if it worked.");
      }
    }
    if (/^\s*except\b.*:\s*$/.test(L[i]) && /^\s*(pass|\.\.\.)\s*$/.test(L[i + 1] ?? "")) {
      push(out, "swallowed-error", "critical", 9, f, i, "except: pass — error discarded.");
    }
    if (/\.catch\s*\(\s*\(\)\s*=>\s*(\{\s*\}|null|undefined|true)\s*\)/.test(s)) {
      push(out, "swallowed-error", "critical", 9, f, i, "Promise .catch swallows the rejection.");
    }
  }
}

function ruleSilentFallback(f: SourceFile, out: Finding[]) {
  for (let i = 0; i < f.lines.length; i++) {
    const s = stripNoise(f.lines[i]);
    if (
      /\b(await\s+|fetch\(|axios|api\.|service\.|repo\.|query\(|findMany|findOne|get[A-Z])/.test(s) &&
      /(\?\?|\|\|)\s*(\[\]|\{\}|""|null|false|0)\s*;?\s*\)?\s*;?\s*$/.test(s)
    ) {
      push(out, "silent-fallback", "high", 7, f, i, "Network/DB result silently replaced by an empty fallback — real failure looks like 'no data'.");
    }
  }
}

function ruleAny(f: SourceFile, out: Finding[]) {
  let n = 0;
  for (let i = 0; i < f.lines.length; i++) {
    const s = stripNoise(f.lines[i]);
    if (/:\s*any\b|\bas\s+any\b|<any>|@ts-ignore|@ts-expect-error|@ts-nocheck/.test(s)) {
      n++;
      if (n <= 6) push(out, "type-escape", "medium", 4, f, i, "`any` / ts-ignore — the type checker can no longer catch this bug.");
    }
  }
  return n;
}

function ruleTodo(f: SourceFile, out: Finding[]) {
  let n = 0;
  for (let i = 0; i < f.lines.length; i++) {
    if (/\b(TODO|FIXME|HACK|XXX|WIP)\b/.test(f.lines[i])) {
      n++;
      if (n <= 6) push(out, "unfinished", "medium", 4, f, i, "Unfinished marker (TODO/FIXME/WIP) shipped in the code.");
    }
  }
  return n;
}

function ruleMock(f: SourceFile, out: Finding[]) {
  for (let i = 0; i < f.lines.length; i++) {
    const s = stripNoise(f.lines[i]);
    if (/\b(dummyData|mockData|fakeData|hardcoded|placeholder|sampleData|DUMMY|MOCK_)\b/i.test(s)) {
      push(out, "mock-data", "high", 7, f, i, "Mock/dummy data left in production source.");
    }
  }
}

function ruleRiskyQueries(f: SourceFile, out: Finding[]) {
  for (let i = 0; i < f.lines.length; i++) {
    const raw = f.lines[i];
    // template interpolation is OK when it only expands a list of `?` placeholders
    const interpolated = [...raw.matchAll(/\$\{([^}]+)\}/g)].map((m) => m[1]);
    const isPlaceholderList = interpolated.length > 0 && interpolated.every((x) => /placeholder|marks|quest|params|ids\.map/i.test(x));
    // real SQL needs a statement shape: keyword + (FROM|INTO|WHERE|SET|VALUES) + concatenation
    const looksLikeSql =
      /\b(SELECT|UPDATE|DELETE|INSERT)\s+(DISTINCT\s+)?[\w*`."]+\s+.*\b(FROM|INTO|WHERE|SET|VALUES)\b/i.test(raw) ||
      /\b(SELECT|UPDATE|DELETE|INSERT)\s+.*\b(FROM|INTO|WHERE|SET|VALUES)\b/.test(raw);
    const concatenates = /(\$\{\s*[a-zA-Z_$]|\+\s*[a-zA-Z_$]|%\s*\(|%\s*[a-zA-Z_$]|\bformat\()/.test(raw);
    if (!isPlaceholderList && looksLikeSql && concatenates) {
      push(out, "sql-injection-risk", "critical", 10, f, i, "SQL built by string concatenation/interpolation — injection risk.");
    }
    if (/SELECT\s+\*/i.test(raw)) {
      push(out, "select-star", "low", 2, f, i, "SELECT * — pulls every column.");
    }
    const ctx = f.lines.slice(Math.max(0, i - 4), i + 1).join(" ");
    if (/(\.findOne|\.find|\.query|SELECT)\s*\(/.test(raw) && /Promise\.all\(|\.map\(\s*async\s*\(/.test(ctx)) {
      push(out, "n-plus-one", "high", 7, f, i, "Query inside a loop/Promise.all — N+1 queries (the usual AI-generated slowdown).");
    }
  }
}

function ruleSecurity(f: SourceFile, out: Finding[]) {
  for (let i = 0; i < f.lines.length; i++) {
    const s = stripNoise(f.lines[i]);
    if (/\beval\s*\(|new Function\s*\(/.test(s)) {
      push(out, "eval", "critical", 10, f, i, "eval / new Function — remote code execution surface.");
    }
    if (/dangerouslySetInnerHTML|innerHTML\s*=/.test(s)) {
      push(out, "xss", "high", 8, f, i, "Raw HTML injection without sanitizing.");
    }
    if (/(SECRET|API_KEY|TOKEN|PASSWORD)\s*[:=]\s*["'][A-Za-z0-9_\-]{12,}["']/.test(f.lines[i])) {
      push(out, "secret-hardcoded", "critical", 10, f, i, "Secret/API key hardcoded in source.");
    }
  }
}

/* ------------------------------------------------------------ structure */

function structural(f: SourceFile) {
  const L = f.lines;
  const fnStarts: number[] = [];
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    if (
      /^\s*(export\s+)?(async\s+)?function\s+\w+/.test(s) ||
      /^\s*(export\s+)?const\s+\w+\s*=\s*(async\s*)?\(/.test(s) ||
      /^\s*(public|private|protected)?\s*(async\s+)?\w+\s*\([^)]*\)\s*(:\s*[\w<>\[\]| ]+)?\s*\{/.test(s) ||
      /^\s*def\s+\w+/.test(s)
    ) {
      fnStarts.push(i);
    }
  }
  const lens: number[] = [];
  for (let k = 0; k < fnStarts.length; k++) {
    const start = fnStarts[k];
    const end = k + 1 < fnStarts.length ? fnStarts[k + 1] : L.length;
    lens.push(end - start);
  }
  const maxNest = L.reduce((m, l) => {
    const indent = l.match(/^\s*/)?.[0].length ?? 0;
    return Math.max(m, Math.floor(indent / 2));
  }, 0);
  return {
    avgFn: lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) : 0,
    maxFn: lens.reduce((a, b) => Math.max(a, b), 0),
    maxNest,
  };
}

/** duplicated windows of >= 5 meaningful consecutive lines, cross-file */
function duplication(files: SourceFile[]) {
  const seen = new Set<string>();
  const blocks: { file: string; line: number; len: number }[] = [];
  let total = 0;
  const W = 5;
  for (const f of files) {
    if (f.isTest) continue;
    const norm = f.lines.map((l) => stripNoise(l)).filter((l) => l.length > 1 && l !== "{" && l !== "}" && l !== ");" && l !== "},");
    for (let i = 0; i + W <= norm.length; i++) {
      total++;
      const key = norm.slice(i, i + W).join("\n");
      if (seen.has(key)) blocks.push({ file: f.rel, line: f.lines.findIndex((l) => stripNoise(l) === norm[i]) + 1, len: W });
      else seen.add(key);
    }
  }
  return { pct: total ? Math.round((blocks.length / total) * 1000) / 10 : 0, blocks: blocks.slice(0, 60) };
}

/* -------------------------------------------------------------- analyse */

export function analyse(root: string, files: SourceFile[]): AnalysisResult {
  const findings: Finding[] = [];
  let totalLines = 0;
  let testLines = 0;

  const reports = files.map((f) => {
    const fs: Finding[] = [];
    if (!f.isTest) {
      ruleSwallowedErrors(f, fs);
      ruleSilentFallback(f, fs);
      ruleAny(f, fs);
      ruleTodo(f, fs);
      ruleMock(f, fs);
      ruleRiskyQueries(f, fs);
      ruleSecurity(f, fs);
    }
    findings.push(...fs);
    totalLines += f.lines.length;
    if (f.isTest) testLines += f.lines.length;
    const st = structural(f);
    return {
      file: f.rel,
      lines: f.lines.length,
      findings: fs,
      maxNesting: st.maxNest,
      averageFunctionLength: st.avgFn,
      maxFunctionLength: st.maxFn,
      todoCount: f.lines.filter((l) => /\b(TODO|FIXME|WIP)\b/.test(l)).length,
      anyCount: f.lines.filter((l) => /:\s*any\b|\bas\s+any\b|@ts-ignore/.test(l)).length,
      duplicationPct: 0,
      meaningfulLines: f.lines.filter((l) => !isComment(l)).length,
    };
  });

  const dup = duplication(files);
  for (const r of reports) {
    const n = dup.blocks.filter((b) => b.file === r.file).length;
    r.duplicationPct = r.meaningfulLines ? Math.round((n / r.meaningfulLines) * 1000) / 10 : 0;
  }

  const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  const byRule: Record<string, number> = {};
  for (const f of findings) {
    bySeverity[f.severity]++;
    byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
  }

  const testFiles = files.filter((f) => f.isTest).length;
  const srcLines = Math.max(1, totalLines - testLines);
  const testRatio = Math.round((testLines / srcLines) * 100) / 100;

  const scoreRaw =
    bySeverity.critical * 9 +
    bySeverity.high * 5 +
    bySeverity.medium * 2 +
    bySeverity.low * 0.5 +
    Math.min(25, dup.pct) * 0.6 +
    (testRatio < 0.1 ? 10 : testRatio < 0.3 ? 5 : 0);

  const riskScore = Math.max(0, Math.min(100, Math.round(scoreRaw)));
  const grade = riskScore >= 70 ? "F" : riskScore >= 50 ? "D" : riskScore >= 30 ? "C" : riskScore >= 15 ? "B" : "A";

  return {
    root,
    files: files.length,
    totalLines,
    findings,
    bySeverity,
    byRule,
    duplicationPct: dup.pct,
    dupBlocks: dup.blocks,
    testFiles,
    testRatio,
    riskScore,
    grade,
    estimatedRescueDays: Math.max(1, Math.round(riskScore / 8)),
    reports,
  };
}
