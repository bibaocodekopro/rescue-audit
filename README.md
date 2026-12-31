# rescue-audit — đọc README trước dòng này cũng được

Công cụ audit code **AI viết (vibe-coded)** thành số đo được, có **trước/sau**. Dùng cho
dịch vụ “dọn code AI thành code production”. Không gọi mạng, không upload code của khách
đi đâu (CLI chỉ đọc file trong thư mục bạn trỏ).

## Cài & chạy

```bash
npm install
npm run build            # tsc → dist/
node dist/cli.js audit ./duong-dan-du-an
node dist/cli.js audit ./duong-dan-du-an --md bao-cao.md --json bao-cao.json
```

## Đo cái gì

| Nhóm | Rule | Ý nghĩa với khách |
|---|---|---|
| Lỗi bị nuốt | `swallowed-error` | `catch {}` / `catch` chỉ log / `.catch(() => null)` / `except: pass` — lỗi biến mất, server vẫn trả “ok” |
| Fallback im lặng | `silent-fallback` | `x ?? []` / `|| {}` trên kết quả mạng/DB — lỗi thật trông như “chưa có dữ liệu” |
| Thoát kiểu | `type-escape` | `any`, `@ts-ignore`, `@ts-nocheck` |
| Chưa xong | `unfinished` | TODO / FIXME / WIP còn trong code |
| Dữ liệu mock | `mock-data` | `dummyData`, `mockData`, `sampleData` sót lại |
| Truy vấn rủi ro | `sql-injection-risk` | SQL ghép chuỗi/interpolation (bỏ qua placeholder `?` hợp lệ) |
| | `select-star` | `SELECT *` |
| | `n-plus-one` | query trong `for`/`Promise.all(map(async...))` |
| Bảo mật | `secret-hardcoded` | key/token/secret nhúng trong source |
| | `eval`, `xss` | `eval`/`new Function`, `innerHTML`/`dangerouslySetInnerHTML` |
| Cấu trúc | duplication | cửa sổ ≥5 dòng giống nhau giữa các file (bỏ test), % |
| Test | testRatio | dòng test / dòng code |
| Điểm | riskScore 0–100 | trọng số: critical 9, high 5, medium 2, low 0.5, trùng lặp ≤15, thiếu test ≤10 |
| | grade A–F | F ≥70, D ≥50, C ≥30, B ≥15 |
| | estimatedRescueDays | round(risk/8), tối thiểu 1 ngày công |

## Trước / Sau

```bash
# 1. snapshot trước khi sửa
node dist/cli.js audit ./khach-app --json before.json
# 2. sửa xong
node dist/cli.js audit ./khach-app --compare before.json --md before-after.md
```

Bảng so sánh in ra: risk score, grade, số critical/high, % trùng lặp, tỷ lệ test, ngày công.

## Demo có sẵn (dùng để bán)

- `fixtures/vibe-app/` — app “vibe-coded” điển hình: **risk 100/100, grade F**, 7 critical
  (empty catch, `.catch(() => null)`, SQL interpolation, hardcoded secret, N+1 ×3),
  8 high, 9 medium, 4 low, 2.7% trùng lặp, 0 test.
- `fixtures/fixed-app/` — cùng tính năng sau rescue: **risk 0/100, grade A**, có test (ratio 0.34),
  SQL tham số hoá, batch query thay N+1, zod validate ở biên, lỗi nổi lên đúng HTTP status.

Chạy thử:

```bash
node dist/cli.js audit fixtures/vibe-app --json /tmp/before.json
node dist/cli.js audit fixtures/fixed-app --compare /tmp/before.json --md /tmp/before-after.md
```

Kết quả đã đo: **risk 100 → 0** (−100%), critical 7 → 0, high 8 → 0, duplication 2.7% → 0%, test 0 → 0.34 ratio.

## Dùng thật (không cần fixtures)

```bash
node dist/cli.js audit ~/du-an-cua-khach
# hoặc chạy trên chính repo này để tự kiểm tra
node dist/cli.js audit ../my-cv-portfolio
```

## Giới hạn

- Là **audit tĩnh** — không chạy code của khách, không gọi API. Không thay thế test thật.
- Rule là pattern theo dòng/bloc; một số dương tính giả (ví dụ `dangerouslySetInnerHTML` cho
  nội dung do mình kiểm soát) — báo cáo có snippet để người đọc tự đánh giá.
- Không hỗ trợ minified/bundle; bỏ qua thư mục build (`node_modules`, `dist`, `vendor`, …).
- Ngôn ngữ áp dụng: JS/TS/TSX/JSX/Vue/Svelte, PHP, Python (regex chung).

## Chạy lại / test

```bash
npm run build
node dist/cli.js audit fixtures/vibe-app
node dist/cli.js audit fixtures/fixed-app
```

## Dùng làm service bán ra gì

1. **Audit nhanh** — chạy tool + đọc 5 file tệ nhất → 1 trang PDF “đây là chỗ sẽ sập”: $150.
2. **Rescue sprint 3–5 ngày** — sửa `swallowed-error` + `silent-fallback` + N+1, thêm test hồi quy,
   gởi bảng trước/sau: $500–$2.000.
3. **Retainer** — review trước mỗi lần merge / mỗi tháng: $300–$800/tháng.

Liên hệ: Nguyễn Hà Quốc Bảo · nguyenhaquocbao2023@gmail.com · zalo.me/0382460421
