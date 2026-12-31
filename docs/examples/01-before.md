# Báo cáo audit code (rescue-audit)

- Thư mục: `/home/lt/workspace/portfolio-work/ai-rescue/fixtures/vibe-app`
- Ngày: 2026-12-31
- Tệp quét: **1** · Tổng dòng: **108**
- Risk score: **100/100** · Điểm: **F** · Ước thời gian dọn: **~13 ngày công**

## Tổng theo mức độ

| Mức | Số lỗi |
|---|---|
| NGHIÊM TRỌNG | 7 |
| CAO | 8 |
| TRUNG BÌNH | 9 |
| THẤP | 4 |

## Tổng theo loại lỗi

| Loại | Số lượng | Ý nghĩa với khách |
|---|---|---|
| `type-escape` | 6 | Thoát kiểu: any / ts-ignore |
| `sql-injection-risk` | 4 | SQL nối chuỗi — nguy cơ injection |
| `select-star` | 4 | SELECT * (chậm, lộ trường) |
| `swallowed-error` | 3 | Lỗi bị nuốt (catch rỗng / chỉ log) |
| `unfinished` | 3 | TODO / FIXME / WIP còn sót |
| `n-plus-one` | 3 | Query trong vòng lặp — N+1 |
| `mock-data` | 2 | Dữ liệu mock/dummy còn trong code production |
| `silent-fallback` | 1 | Fallback im lặng (?? [] || {}) che lỗi thật |
| `secret-hardcoded` | 1 | Secret/API key hardcode |
| `xss` | 1 | Chèn HTML thô (dangerouslySetInnerHTML / innerHTML) |

## Test & trùng lặp

- Tệp test: **0** · Tỷ lệ dòng test/code: **0** → **gần như không có test**
- Trùng lặp (bloc ≥5 dòng liên tiếp giống nhau): **2.7%** của các cửa sổ code
- Ví dụ bloc trùng: `server.ts:40`, `server.ts:41`

## Tệp cần xử lý trước

| Tệp | Dòng | Số lỗi | Hàm dài nhất | Nesting | any | TODO |
|---|---|---|---|---|---|---|
| `server.ts` | 108 | 28 | 17 | 3 | 7 | 3 |

## Chi tiết lỗi

### NGHIÊM TRỌNG (7)

- **swallowed-error** — `server.ts:16` — Empty catch block — the failure is silent.
  ```
  } catch (e) {}
  ```
- **swallowed-error** — `server.ts:22` — Promise .catch swallows the rejection.
  ```
  const orders = await fetch(`/api/orders?user=${userId}`).then((r) => r.json()).catch(() => null);
  ```
- **sql-injection-risk** — `server.ts:15` — SQL built by string concatenation/interpolation — injection risk.
  ```
  return db.query(`SELECT * FROM orders WHERE user_id = '${userId}'`);
  ```
- **sql-injection-risk** — `server.ts:67` — SQL built by string concatenation/interpolation — injection risk.
  ```
  const customer = await db.findOne(`SELECT * FROM customers WHERE id = ${o.customer_id}`);
  ```
- **sql-injection-risk** — `server.ts:68` — SQL built by string concatenation/interpolation — injection risk.
  ```
  const shipment = await db.findOne(`SELECT * FROM shipments WHERE order_id = ${o.id}`);
  ```
- **sql-injection-risk** — `server.ts:69` — SQL built by string concatenation/interpolation — injection risk.
  ```
  const invoice = await db.query(`SELECT * FROM invoices WHERE order_id = ${o.id}`);
  ```
- **secret-hardcoded** — `server.ts:7` — Secret/API key hardcoded in source.
  ```
  const JWT_SECRET = "supersecretkey123456789";
  ```

### CAO (8)

- **swallowed-error** — `server.ts:80` — catch only logs — the caller keeps going as if it worked.
  ```
  } catch (err) {
  ```
- **silent-fallback** — `server.ts:23` — Network/DB result silently replaced by an empty fallback — real failure looks like 'no data'.
  ```
  const products = (await fetch("/api/products").then((r) => r.json())) ?? [];
  ```
- **mock-data** — `server.ts:8` — Mock/dummy data left in production source.
  ```
  const dummyData = [
  ```
- **mock-data** — `server.ts:93` — Mock/dummy data left in production source.
  ```
  res.json({ ok: true, data: dummyData });
  ```
- **n-plus-one** — `server.ts:67` — Query inside a loop/Promise.all — N+1 queries (the usual AI-generated slowdown).
  ```
  const customer = await db.findOne(`SELECT * FROM customers WHERE id = ${o.customer_id}`);
  ```
- **n-plus-one** — `server.ts:68` — Query inside a loop/Promise.all — N+1 queries (the usual AI-generated slowdown).
  ```
  const shipment = await db.findOne(`SELECT * FROM shipments WHERE order_id = ${o.id}`);
  ```
- **n-plus-one** — `server.ts:69` — Query inside a loop/Promise.all — N+1 queries (the usual AI-generated slowdown).
  ```
  const invoice = await db.query(`SELECT * FROM invoices WHERE order_id = ${o.id}`);
  ```
- **xss** — `server.ts:60` — Raw HTML injection without sanitizing.
  ```
  document.getElementById("out")!.innerHTML = JSON.stringify({ items, cards, cards2 });
  ```

### TRUNG BÌNH (9)

- **type-escape** — `server.ts:13` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  function getOrders(db: any, userId: any) {
  ```
- **type-escape** — `server.ts:64` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  async function enrichOrders(db: any, orders: any[]) {
  ```
- **type-escape** — `server.ts:66` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  orders.map(async (o: any) => {
  ```
- **type-escape** — `server.ts:75` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  function applyDiscount(order: any, pct: any) {
  ```
- **type-escape** — `server.ts:85` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  app.post("/api/orders", async (req: any, res: any) => {
  ```
- **type-escape** — `server.ts:88` — `any` / ts-ignore — the type checker can no longer catch this bug.
  ```
  const decoded: any = jwt.verify(token, JWT_SECRET);
  ```
- **unfinished** — `server.ts:20` — Unfinished marker (TODO/FIXME/WIP) shipped in the code.
  ```
  // TODO: cache this later
  ```
- **unfinished** — `server.ts:44` — Unfinished marker (TODO/FIXME/WIP) shipped in the code.
  ```
  // FIXME: this renders the wrong currency for USD customers
  ```
- **unfinished** — `server.ts:90` — Unfinished marker (TODO/FIXME/WIP) shipped in the code.
  ```
  // TODO: validate input
  ```

### THẤP (4)

- **select-star** — `server.ts:15` — SELECT * — pulls every column.
  ```
  return db.query(`SELECT * FROM orders WHERE user_id = '${userId}'`);
  ```
- **select-star** — `server.ts:67` — SELECT * — pulls every column.
  ```
  const customer = await db.findOne(`SELECT * FROM customers WHERE id = ${o.customer_id}`);
  ```
- **select-star** — `server.ts:68` — SELECT * — pulls every column.
  ```
  const shipment = await db.findOne(`SELECT * FROM shipments WHERE order_id = ${o.id}`);
  ```
- **select-star** — `server.ts:69` — SELECT * — pulls every column.
  ```
  const invoice = await db.query(`SELECT * FROM invoices WHERE order_id = ${o.id}`);
  ```

## Đề xuất 3 bước đầu

1. Thêm test hồi quy cho luồng chính trước khi sửa (để chứng minh "nothing broke").
2. Xử lý hết lỗi `swallowed-error` + `silent-fallback` — đây là thứ khiến lỗi đo được biến mất.
3. Tách hàm lớn, gom bloc trùng lặp thành util chung, thay `any` bằng type thật ở biên dữ liệu.

---
_rescue-audit — đo lường trước/sau khi dọn code AI. Số liệu sinh tự động, chạy lại được._