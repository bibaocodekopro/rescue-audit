# Báo cáo audit code (rescue-audit)

- Thư mục: `/home/lt/workspace/portfolio-work/ai-rescue/fixtures/fixed-app`
- Ngày: 2026-12-31
- Tệp quét: **3** · Tổng dòng: **157**
- Risk score: **0/100** · Điểm: **A** · Ước thời gian dọn: **~1 ngày công**

## Trước / Sau

| Chỉ số | Trước | Sau |
|---|---|---|
| Risk score | 100 | 0 |
| Điểm | F | A |
| Lỗi nghiêm trọng | 7 | 0 |
| Lỗi cao | 8 | 0 |
| Trùng lặp code | 2.7% | 0% |
| Tỷ lệ test / code | 0 | 0.34 |
| Ngày công ước tính | 13 | 1 |

Giảm risk score: **100 điểm** (100%).

## Tổng theo mức độ

| Mức | Số lỗi |
|---|---|
| NGHIÊM TRỌNG | 0 |
| CAO | 0 |
| TRUNG BÌNH | 0 |
| THẤP | 0 |

## Tổng theo loại lỗi

| Loại | Số lượng | Ý nghĩa với khách |
|---|---|---|

## Test & trùng lặp

- Tệp test: **1** · Tỷ lệ dòng test/code: **0.34** 
- Trùng lặp (bloc ≥5 dòng liên tiếp giống nhau): **0%** của các cửa sổ code

## Tệp cần xử lý trước

| Tệp | Dòng | Số lỗi | Hàm dài nhất | Nesting | any | TODO |
|---|---|---|---|---|---|---|

## Chi tiết lỗi

## Đề xuất 3 bước đầu

1. Thêm test hồi quy cho luồng chính trước khi sửa (để chứng minh "nothing broke").
2. Xử lý hết lỗi `swallowed-error` + `silent-fallback` — đây là thứ khiến lỗi đo được biến mất.
3. Tách hàm lớn, gom bloc trùng lặp thành util chung, thay `any` bằng type thật ở biên dữ liệu.

---
_rescue-audit — đo lường trước/sau khi dọn code AI. Số liệu sinh tự động, chạy lại được._