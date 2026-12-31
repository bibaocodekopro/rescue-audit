import { readdir, readFile, stat } from "node:fs/promises";
import { join, extname, relative, basename } from "node:path";

export const SOURCE_EXT = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".php", ".py", ".vue", ".svelte",
]);

export const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "out", "coverage",
  ".next", ".nuxt", "vendor", "__pycache__", ".venv", "venv",
  ".turbo", ".cache", "public", "assets",
]);

export type SourceFile = {
  path: string;      // absolute
  rel: string;       // relative to root
  ext: string;
  content: string;
  lines: string[];
  isTest: boolean;
};

const TEST_RE = /(^|[.\-_/])(test|spec)\.[a-z]+$|__tests__\/|\/tests?\//i;

export async function walk(root: string, maxFiles = 4000): Promise<SourceFile[]> {
  const out: SourceFile[] = [];

  async function visit(dir: string) {
    if (out.length >= maxFiles) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (out.length >= maxFiles) return;
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIRS.has(e.name)) continue;
        await visit(full);
      } else if (e.isFile()) {
        const ext = extname(e.name).toLowerCase();
        if (!SOURCE_EXT.has(ext)) continue;
        try {
          const st = await stat(full);
          if (st.size > 600_000) continue; // skip minified / huge files
          const content = await readFile(full, "utf8");
          out.push({
            path: full,
            rel: relative(root, full),
            ext,
            content,
            lines: content.split(/\r?\n/),
            isTest: TEST_RE.test(relative(root, full)),
          });
        } catch {
          /* unreadable */
        }
      }
    }
  }

  await visit(root);
  return out;
}

/** strip comments + string contents so pattern rules don't fire on prose */
export function stripNoise(line: string): string {
  let s = line.replace(/\/\*.*?\*\//g, "");
  const c = s.indexOf("//");
  if (c > -1 && !s.slice(0, c).includes("http:") && !s.slice(0, c).includes("https:")) s = s.slice(0, c);
  // blank string literals but keep quotes so structure checks still work
  s = s.replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  s = s.replace(/#.*$/, "");
  return s.trim();
}

export function isComment(line: string): boolean {
  const t = line.trim();
  return t.startsWith("//") || t.startsWith("#") || t.startsWith("/*") || t.startsWith("*") || t === "";
}

export function fileBase(rel: string): string {
  return basename(rel);
}
