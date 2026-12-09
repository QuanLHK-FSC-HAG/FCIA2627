#!/usr/bin/env node
/* Sinh danh sách audit tên học sinh cần lưu ý cho mục Báo cáo cá nhân hóa.
 *
 * Cách dùng:
 *   node tools/personal-audit.js [file-audit.md]
 * Không truyền đường dẫn thì in ra màn hình.
 *
 * Script dùng đúng bộ trích xuất của site (assets/js/personal.js) trên
 * data/weeks.js, nên số liệu audit luôn khớp giao diện. Tên giữ nguyên như
 * giáo viên đã ghi, không tự gộp: các tên gọi tắt/viết tắt và cặp tên có thể
 * cùng một em được liệt kê để thầy cô xác nhận trước khi nối dữ liệu EduNext
 * (khi đó mới điền edunext.studentId cho hồ sơ đã xác nhận).
 */
"use strict";
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const weeksSrc = fs.readFileSync(path.join(root, "data", "weeks.js"), "utf8");
const WEEKS = eval(weeksSrc.replace("var WEEKS =", "").replace(/;\s*$/, ""));
const api = require(path.join(root, "assets", "js", "personal.js"));

const students = api.buildStudents(WEEKS);
const audit = api.auditStudents(students);
const totalRows = WEEKS.reduce((a, w) => a + w.rows.length, 0);
const hsRows = WEEKS.reduce(
  (a, w) => a + w.rows.filter((r) => typeof r.hsLuuY === "string" && r.hsLuuY.trim()).length, 0);
const lyRows = WEEKS.reduce(
  (a, w) => a + w.rows.filter((r) => typeof r.lyDo === "string" && r.lyDo.trim()).length, 0);
const mentions = students.reduce((a, s) => a + s.soLuot, 0);
const bySource = { hsLuuY: 0, lyDo: 0 };
students.forEach((s) => s.mentions.forEach((m) => { bySource[m.source]++; }));
const missRows = [];
WEEKS.forEach((w) => w.rows.forEach((r) => {
  if (typeof r.hsLuuY === "string" && r.hsLuuY.trim() &&
      api.extractMentions(r.hsLuuY).length === 0) {
    missRows.push({ tuan: w.tuan, lop: r.lop, gv: r.gv, text: r.hsLuuY });
  }
}));

const lines = [];
lines.push("# Audit tên học sinh cần lưu ý — Báo cáo cá nhân hóa FCIA");
lines.push("");
lines.push("Sinh tự động bằng `node tools/personal-audit.js` trong repo FCIA2627, " +
  "dùng đúng bộ trích xuất của site trên `data/weeks.js`. Tên giữ nguyên như giáo viên " +
  "đã ghi, **chưa tự gộp** các cách ghi khác nhau — danh sách dưới đây để thầy cô xác nhận.");
lines.push("");
lines.push("## Số liệu đối chiếu");
lines.push("");
lines.push(`- Dữ liệu: Tuần 1–${WEEKS[WEEKS.length - 1].tuan}, ${totalRows} dòng báo cáo.`);
lines.push(`- Dòng có ghi Tên HS cần lưu ý: ${hsRows}; dòng có Lý do chưa hoàn thành: ${lyRows}.`);
lines.push(`- Lượt nhắc tên trích được: ${mentions} ` +
  `(từ Tên HS cần lưu ý: ${bySource.hsLuuY}; chỉ có trong Lý do chưa hoàn thành: ${bySource.lyDo}).`);
lines.push(`- Số tên phân biệt như đã ghi: ${students.length} (chưa phải số học sinh duy nhất, ` +
  "vì cùng một em có thể được ghi nhiều cách).");
lines.push(`- Dòng Tên HS cần lưu ý không trích được tên nào: ${missRows.length}.`);
lines.push("");
lines.push("## Học sinh được nhắc nhiều nhất (theo tên như đã ghi)");
lines.push("");
lines.push("| Tên như đã ghi | Lượt nhắc | Số tuần | Số môn | Lớp |");
lines.push("|---|---:|---:|---:|---|");
students.slice(0, 15).forEach((s) => {
  lines.push(`| ${s.name} | ${s.soLuot} | ${s.soTuan} | ${s.mons.length} | ${s.lops.join(", ") || "—"} |`);
});
lines.push("");
lines.push("## Tên gọi tắt / viết tắt cần xác nhận");
lines.push("");
lines.push("Các tên dưới đây có 1–2 thành phần hoặc chứa viết tắt; cần xác nhận họ tên đầy đủ " +
  "và lớp trước khi gộp hồ sơ hoặc nối EduNext:");
lines.push("");
audit.shortNames
  .slice()
  .sort((a, b) => a.localeCompare(b, "vi"))
  .forEach((n) => {
    const s = students.find((x) => x.name === n);
    lines.push(`- ${n} — ${s.soLuot} lượt nhắc, ${s.soTuan} tuần, lớp ${s.lops.join(", ") || "—"}`);
  });
lines.push("");
lines.push("## Cặp tên có thể cùng một em (chưa gộp)");
lines.push("");
if (!audit.pairs.length) lines.push("- Không có cặp nào.");
audit.pairs.forEach((p) => lines.push(`- ${p.a} ~ ${p.b} (${p.reason})`));
lines.push("");
lines.push("## Dòng ghi chú không trích được tên");
lines.push("");
if (!missRows.length) lines.push("- Không có dòng nào.");
missRows.forEach((m) => lines.push(`- Tuần ${m.tuan}, lớp ${m.lop || "—"}, ${m.gv}: ${m.text}`));
lines.push("");
lines.push("## Chuẩn bị nối EduNext");
lines.push("");
lines.push("Mỗi hồ sơ học sinh trên site đã mang cấu trúc " +
  "`edunext: { studentId: null, classCode: null, completionByWeek: null }`. " +
  "Chỉ điền `studentId` sau khi tên trong danh sách audit này được xác nhận khớp danh sách lớp chuẩn; " +
  "`completionByWeek` chỉ điền khi có dữ liệu hoàn thành từng học sinh từ EduNext. " +
  "Chưa có hai nguồn đó thì để null, không suy đoán.");
lines.push("");

const out = lines.join("\n");
if (process.argv[2]) {
  fs.writeFileSync(process.argv[2], out, "utf8");
  console.log(`Đã ghi ${process.argv[2]} (${students.length} tên, ${mentions} lượt nhắc, ` +
    `${audit.shortNames.length} tên tắt, ${audit.pairs.length} cặp cần xác nhận)`);
} else {
  process.stdout.write(out);
}
