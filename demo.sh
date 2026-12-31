#!/usr/bin/env bash
# demo.sh — 30-giây demo để quay video / gửi khách: audit "trước" → sửa → audit "sau" có bảng so sánh.
set -euo pipefail
cd "$(dirname "$0")"

TMP="${TMPDIR:-/tmp}/rescue-audit-demo"
mkdir -p "$TMP"

echo "== 1. Audit code AI viết (vibe-app) =="
node dist/cli.js audit fixtures/vibe-app --json "$TMP/before.json"

echo
echo "== 2. Cùng tính năng sau 1 sprint rescue (fixed-app) =="
node dist/cli.js audit fixtures/fixed-app --compare "$TMP/before.json"

echo
echo "== 3. Xuất báo cáo cho khách =="
node dist/cli.js audit fixtures/fixed-app --compare "$TMP/before.json" --md "$TMP/bao-cao-truoc-sau.md" --quiet
echo "→ $TMP/bao-cao-truoc-sau.md"

echo
echo "== 4. Test của bản sửa (chạy thật, không mock kết quả) =="
node --test fixtures/fixed-app/logic.test.mjs
