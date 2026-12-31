/**
 * rescue-audit — quantified audit for AI-generated / vibe-coded codebases.
 *
 * Findings are things a client can feel: duplicated blocks, swallowed errors,
 * missing tests, risky SQL/queries, hidden fallbacks. Every metric has a
 * before/after comparison so a rescue sprint can be measured.
 */

export type Severity = "critical" | "high" | "medium" | "low";

export type Finding = {
  rule: string;
  severity: Severity;
  file: string;
  line: number;
  message: string;
  snippet: string;
  impact: number; // 1..10
};

export type FileReport = {
  file: string;
  lines: number;
  findings: Finding[];
  duplicationPct: number;
  maxNesting: number;
  averageFunctionLength: number;
  maxFunctionLength: number;
  todoCount: number;
  anyCount: number;
};

export type RepoReport = {
  root: string;
  scannedAt: string;
  filesScanned: number;
  totalLines: number;
  findings: Finding[];
  bySeverity: Record<Severity, number>;
  byRule: Record<string, number>;
  duplicationPct: number;
  testFiles: number;
  testRatio: number; // test lines / source lines
  riskScore: number; // 0..100, higher = worse
  grade: "A" | "B" | "C" | "D" | "F";
  estimatedRescueDays: number;
  topFiles: FileReport[];
};
