# FCIA - FSC HAG 2026-2027

Webapp tĩnh (HTML + CSS + JS, không có bước build) hiển thị báo cáo giảng dạy
hàng tuần FCIA — dạy học đảo ngược tích hợp AI Chatbot trên EduNext — của giáo
viên Trường TH, THCS & THPT FPT Hậu Giang, năm học 2026–2027.

- Mở trang là thấy ngay mục **Cần theo dõi** và báo cáo đầy đủ của **tuần liền
  kề trước đó** (mặc định Tuần 14, 07–11/12/2026, tuần dữ liệu mới nhất; đợt
  cuối HK1 đang mở nhập liệu gộp Tuần 15–17).
- Lọc báo cáo theo giáo viên, môn, lớp, campus, mô hình LHĐN/FSAL, cờ cần chú
  ý; tìm kiếm toàn văn; bấm một dòng để xem đầy đủ 24 cột.
- Mục **Báo cáo cá nhân hóa** (sau Cần theo dõi): thẻ Giáo viên / Lớp / Học sinh
  cần lưu ý, bấm mở panel chi tiết xuyên tuần, tick chọn trường dữ liệu, biểu đồ
  xu hướng và nút In / PDF panel đang xem. Hồ sơ học sinh gom từ ghi chú của giáo
  viên (cột Tên HS cần lưu ý + Lý do chưa hoàn thành), tên giữ nguyên như đã ghi,
  chưa tự gộp các cách ghi khác nhau; chạy `node tools/personal-audit.js` để sinh
  danh sách audit tên cần xác nhận (chuẩn bị nối EduNext sau).
- Dữ liệu: 14 tuần (Tuần 01–14), 302 dòng báo cáo, trích từ các file “Báo cáo
  FCIA Tuần 01–14” trên Google Drive FCIA 2627.
- Đợt cuối HK1 gộp **Tuần 15–17 (14–31/12/2026)** vào một file báo cáo chung do
  đang chuẩn bị và kiểm tra cuối HK1. Nút “Tuần nhập báo cáo hiện tại: Tuần
  15–17 gộp cuối HK1 từ 14/12/2026 đến 31/12/2026” dẫn tới file Google Sheets
  đang nhập liệu (quyền nhập liệu qua link chia sẻ); đóng link, tổng hợp và gửi
  mail một lần vào 10h sáng Chủ nhật 10/01/2027.

## Cấu trúc

```
FCIA2627/
├── index.html            # Shell: hero (logo FPT + tiêu đề 3 màu), bộ chọn tuần,
│                         # Cần theo dõi, Báo cáo cá nhân hóa, KPI, bộ lọc, bảng, biểu đồ
├── assets/
│   ├── css/style.css     # Toàn bộ CSS
│   └── js/app.js         # Logic: chọn tuần mặc định, lọc, bảng, biểu đồ, dialog
│       └── personal.js   # Báo cáo cá nhân hóa: GV/Lớp/HS cần lưu ý, tick trường, In/PDF
├── data/
│   ├── weeks.js          # var WEEKS = [...] — dữ liệu báo cáo (giữ nguyên)
│   └── logo.js           # window.FPT_LOGO — logo FPT Education dạng base64 (text)
├── tools/
│   ├── split.py          # Tách file export 1 file của artifact thành cấu trúc này
│   └── personal-audit.js # Sinh danh sách audit tên HS cần lưu ý từ data/weeks.js
├── vercel.json           # Site tĩnh, không có bước build
└── README.md
```

Ảnh logo giữ dạng chuỗi base64 trong file text (`data/logo.js`), không có file
nhị phân trong repo (quy ước đẩy GitHub của dự án: chỉ file UTF-8).

## Deploy lên Vercel

1. Import repo này trên Vercel (Add New → Project → chọn repo `FCIA2627`).
2. Framework Preset: **Other** (không chọn framework nào).
3. Build Command: để trống; Output Directory: để trống (thư mục gốc).
4. Deploy. Vercel cấp link `*.vercel.app`; có thể gắn tên miền riêng sau.

Chạy local: mở trực tiếp `index.html` bằng trình duyệt (webapp không dùng
`fetch()` nên chạy được cả với `file://`), hoặc `python3 -m http.server 8000`.

## Cập nhật dữ liệu

1. Sửa nội dung trên không gian FCIA trong Muse (artifact
   `khong-gian-fcia-loc-bao-cao`) — đó là nguồn sự thật duy nhất.
2. Export bản mới nhất của artifact ra file HTML.
3. Chạy lại script tách module:
   ```bash
   python3 tools/split.py <file-export.html> <thư-mục-repo>
   ```
4. Kiểm chứng local (`node --check` các file JS, render thử bằng jsdom:
   tuần mặc định là tuần liền kề trước, mục Cần theo dõi đứng đầu) rồi đẩy
   lên GitHub (mỗi file < 3,5 MiB, mỗi lần đẩy ≤ ~3,5 MiB).
