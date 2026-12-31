import type { Finding, Severity } from "./types.js";

export type AnalysisResult = {
  root: string;
  files: number;
  totalLines: number;
  findings: Finding[];
  bySeverity: Record<Severity, number>;
  byRule: Record<string, number>;
  duplicationPct: number;
  dupBlocks: { file: string; line: number; len: number }[];
  testFiles: number;
  testRatio: number;
  riskScore: number;
  grade: string;
  estimatedRescueDays: number;
  reports: {
    file: string;
    lines: number;
    findings: Finding[];
    maxNesting: number;
    averageFunctionLength: number;
    maxFunctionLength: number;
    todoCount: number;
    anyCount: number;
    duplicationPct: number;
  }[];
};

const RULE_TITLE: Record<string, string> = {
  "swallowed-error": "Lỗi bị nuốt (catch rỗng / chỉ log)",
  "silent-fallback": "Fallback im lặng (?? [] || {}) che lỗi thật",
  "type-escape": "Thoát kiểu: any / ts-ignore",
  "unfinished": "TODO / FIXME / WIP còn sót",
  "mock-data": "Dữ liệu mock/dummy còn trong code production",
  "sql-injection-risk": "SQL nối chuỗi — nguy cơ injection",
  "select-star": "SELECT * (chậm, lộ trường)",
  "n-plus-one": "Query trong vòng lặp — N+1",
  "eval": "eval / new Function",
  "xss": "Chèn HTML thô (dangerouslySetInnerHTML / innerHTML)",
  "secret-hardcoded": "Secret/API key hardcode",
};

const ORDER: Severity[] = ["critical", "high", "medium", "low"];
const LABEL: Record<Severity, string> = { critical: "NGHIÊM TRỌNG", high: "CAO", medium: "TRUNG BÌNH", low: "THẤP" };

export function renderMarkdown(a: AnalysisResult, before?: AnalysisResult): string {
  const now = new Date().toISOString().slice(0, 10);
  const L: string[] = [];

  L.push(`# Báo cáo audit code (rescue-audit)`);
  L.push("");
  L.push(`- Thư mục: \`${a.root}\``);
  L.push(`- Ngày: ${now}`);
  L.push(`- Tệp quét: **${a.files}** · Tổng dòng: **${a.totalLines}**`);
  L.push(`- Risk score: **${a.riskScore}/100** · Điểm: **${a.grade}** · Ước thời gian dọn: **~${a.estimatedRescueDays} ngày công**`);
  L.push("");

  if (before) {
    const d = (x: number, y: number) => {
      const diff = y - x;
      const sign = diff > 0 ? "+" : "";
      return `${x} → ${y} (${sign}${diff})`;
    };
    L.push(`## Trước / Sau`);
    L.push("");
    L.push(`| Chỉ số | Trước | Sau |`);
    L.push(`|---|---|---|`);
    L.push(`| Risk score | ${before.riskScore} | ${a.riskScore} |`);
    L.push(`| Điểm | ${before.grade} | ${a.grade} |`);
    L.push(`| Lỗi nghiêm trọng | ${before.bySeverity.critical} | ${a.bySeverity.critical} |`);
    L.push(`| Lỗi cao | ${before.bySeverity.high} | ${a.bySeverity.high} |`);
    L.push(`| Trùng lặp code | ${before.duplicationPct}% | ${a.duplicationPct}% |`);
    L.push(`| Tỷ lệ test / code | ${before.testRatio} | ${a.testRatio} |`);
    L.push(`| Ngày công ước tính | ${before.estimatedRescueDays} | ${a.estimatedRescueDays} |`);
    L.push("");
    L.push(`Giảm risk score: **${before.riskScore - a.riskScore} điểm** (${before.riskScore ? Math.round(((before.riskScore - a.riskScore) / before.riskScore) * 100) : 0}%).`);
    L.push("");
  }

  L.push(`## Tổng theo mức độ`);
  L.push("");
  L.push(`| Mức | Số lỗi |`);
  L.push(`|---|---|`);
  for (const s of ORDER) L.push(`| ${LABEL[s]} | ${a.bySeverity[s]} |`);
  L.push("");

  L.push(`## Tổng theo loại lỗi`);
  L.push("");
  L.push(`| Loại | Số lượng | Ý nghĩa với khách |`);
  L.push(`|---|---|---|`);
  for (const [rule, n] of Object.entries(a.byRule).sort((x, y) => y[1] - x[1])) {
    L.push(`| \`${rule}\` | ${n} | ${RULE_TITLE[rule] ?? rule} |`);
  }
  L.push("");

  L.push(`## Test & trùng lặp`);
  L.push("");
  L.push(`- Tệp test: **${a.testFiles}** · Tỷ lệ dòng test/code: **${a.testRatio}** ${a.testRatio < 0.1 ? "→ **gần như không có test**" : a.testRatio < 0.3 ? "→ mỏng" : ""}`);
  L.push(`- Trùng lặp (bloc ≥5 dòng liên tiếp giống nhau): **${a.duplicationPct}%** của các cửa sổ code`);
  if (a.dupBlocks.length) {
    L.push(`- Ví dụ bloc trùng: ` + a.dupBlocks.slice(0, 5).map((b) => `\`${b.file}:${b.line}\``).join(", "));
  }
  L.push("");

  // top offenders
  const top = [...a.reports].sort((x, y) => y.findings.length - x.findings.length).slice(0, 8);
  if (top.length) {
    L.push(`## Tệp cần xử lý trước`);
    L.push("");
    L.push(`| Tệp | Dòng | Số lỗi | Hàm dài nhất | Nesting | any | TODO |`);
    L.push(`|---|---|---|---|---|---|---|`);
    for (const r of top) {
      if (!r.findings.length) continue;
      L.push(`| \`${r.file}\` | ${r.lines} | ${r.findings.length} | ${r.maxFunctionLength} | ${r.maxNesting} | ${r.anyCount} | ${r.todoCount} |`);
    }
    L.push("");
  }

  // grouped findings
  L.push(`## Chi tiết lỗi`);
  L.push("");
  for (const s of ORDER) {
    const fs = a.findings.filter((f) => f.severity === s);
    if (!fs.length) continue;
    L.push(`### ${LABEL[s]} (${fs.length})`);
    L.push("");
    for (const f of fs.slice(0, 40)) {
      L.push(`- **${f.rule}** — \`${f.file}:${f.line}\` — ${f.message}`);
      if (f.snippet) L.push(`  \`\`\`\n  ${f.snippet}\n  \`\`\``);
    }
    if (fs.length > 40) L.push(`- … và ${fs.length - 40} lỗi nữa`);
    L.push("");
  }

  L.push(`## Đề xuất 3 bước đầu`);
  L.push("");
  L.push(`1. Thêm test hồi quy cho luồng chính trước khi sửa (để chứng minh "nothing broke").`);
  L.push(`2. Xử lý hết lỗi \`swallowed-error\` + \`silent-fallback\` — đây là thứ khiến lỗi đo được biến mất.`);
  L.push(`3. Tách hàm lớn, gom bloc trùng lặp thành util chung, thay \`any\` bằng type thật ở biên dữ liệu.`);
  L.push("");
  L.push(`---`);
  L.push(`_rescue-audit — đo lường trước/sau khi dọn code AI. Số liệu sinh tự động, chạy lại được._`);

  return L.join("\n");
}

export function renderJson(a: AnalysisResult) {
  return JSON.stringify(
    {
      root: a.root,
      files: a.files,
      totalLines: a.totalLines,
      riskScore: a.riskScore,
      grade: a.grade,
      estimatedRescueDays: a.estimatedRescueDays,
      bySeverity: a.bySeverity,
      byRule: a.byRule,
      duplicationPct: a.duplicationPct,
      testFiles: a.testFiles,
      testRatio: a.testRatio,
      findings: a.findings,
    },
    null,
    2
  );
}

export function renderCompact(a: AnalysisResult): string {
  const L: string[] = [];
  L.push(`rescue-audit · ${a.files} files · ${a.totalLines} lines`);
  L.push(`risk ${a.riskScore}/100  grade ${a.grade}  rescue ~${a.estimatedRescueDays}d`);
  L.push(`critical ${a.bySeverity.critical}  high ${a.bySeverity.high}  medium ${a.bySeverity.medium}  low ${a.bySeverity.low}`);
  L.push(`duplication ${a.duplicationPct}%  tests ${a.testFiles} file(s), ratio ${a.testRatio}`);
  if (Object.keys(a.byRule).length) {
    L.push(`rules: ` + Object.entries(a.byRule).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k}×${v}`).join(", "));
  }
  return L.join("\n");
}
