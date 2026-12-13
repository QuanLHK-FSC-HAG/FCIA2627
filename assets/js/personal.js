/* Báo cáo cá nhân hóa FCIA — Giáo viên / Lớp / Học sinh cần lưu ý.
 *
 * Dữ liệu: dùng chung WEEKS (data/weeks.js), không có đường ống dữ liệu riêng.
 * - Giáo viên và Lớp: gom trực tiếp theo khóa gv / lop của từng dòng báo cáo.
 * - Học sinh cần lưu ý: trích tên từ cột hsLuuY (Tên HS/nhóm HS cần lưu ý) và
 *   lyDo (Lý do HS chưa hoàn thành). Tên được giữ nguyên như giáo viên đã ghi;
 *   các cách ghi khác nhau (tên gọi tắt, viết tắt, gần giống nhau) KHÔNG tự gộp,
 *   mà được liệt kê trong danh sách audit (tools/personal-audit.js) để con
 *   người xác nhận. Hồ sơ học sinh vì vậy là dòng thời gian ghi chú hỗ trợ,
 *   chưa có dữ liệu hoàn thành theo từng học sinh.
 *
 * Chuẩn bị nối EduNext sau (chưa có dữ liệu, không suy đoán): mỗi hồ sơ học
 * sinh mang sẵn cấu trúc { edunext: { studentId: null, classCode: null,
 * completionByWeek: null } }. Khi có nguồn EduNext và danh sách lớp chuẩn,
 * chỉ cần điền studentId đã được xác nhận (qua audit tên) và
 * completionByWeek theo tuần; giao diện và dòng thời gian giữ nguyên.
 */
(function () {
  "use strict";

  /* ================= Trích xuất tên học sinh ================= */

  // Từ viết hoa không phải tên học sinh (đầu câu ghi chú, viết tắt hệ thống…).
  var STOP_FIRST = {
    "HS": 1, "GV": 1, "Gv": 1, "Học": 1, "Không": 1, "Chưa": 1, "Thiếu": 1,
    "Quên": 1, "Mạng": 1, "Vắng": 1, "Con": 1, "Một": 1, "Lỗi": 1, "Đủ": 1,
    "Trả": 1, "Câu": 1, "Hệ": 1, "Máy": 1, "Thao": 1, "Cần": 1, "Làm": 1,
    "Đến": 1, "Xử": 1, "Đã": 1, "Hỗ": 1, "Thầy": 1, "EduNext": 1,
    "Edunext": 1, "FSAL": 1, "LHĐN": 1, "Name": 1, "Box": 1, "Tivi": 1,
    "Kênh": 1, "GVCN": 1, "Chatbot": 1, "Bài": 1, "Tuần": 1, "Lớp": 1,
    "Gặp": 1, "Hoàn": 1, "Khó": 1, "Còn": 1, "Sau": 1, "Trước": 1,
    "Trong": 1, "Khi": 1, "Nếu": 1, "Có": 1, "Được": 1, "Bị": 1
  };

  function normText(v) {
    if (v === null || v === undefined) return "";
    return String(v).normalize("NFC").trim();
  }
  function isBlankish(v) {
    var s = normText(v).toLowerCase();
    return s === "" || s === "không" || s === "không có" || s === "ko" || s === "-" || s === "0";
  }
  // Một token tên: viết hoa chữ đầu (kể cả tiếng Việt) rồi chữ thường,
  // hoặc chữ cái viết tắt dạng "L.".
  function isNameToken(tok) {
    if (/^\p{Lu}\.$/u.test(tok)) return true;
    if (STOP_FIRST[tok]) return false;
    if (!/^\p{Lu}/u.test(tok)) return false;
    if (/^\p{Lu}{2,}$/u.test(tok)) return false; // viết tắt toàn hoa: HS, GV…
    return true;
  }
  // Tên ở đầu một cụm: các token tên liên tiếp (tối đa 5), dừng ở chữ thường.
  function leadingName(part) {
    var clean = part.replace(/(\p{Lu})\.(?=\p{Lu})/gu, "$1. ")
      .replace(/[().:;]+$/g, "").trim();
    if (!clean) return null;
    var toks = clean.split(/\s+/);
    if (!isNameToken(toks[0])) return null;
    var out = [toks[0]];
    for (var i = 1; i < toks.length && out.length < 5; i++) {
      var t = toks[i].replace(/[.,:;()]+$/g, "");
      if (!isNameToken(t)) break;
      out.push(t);
    }
    return out.join(" ");
  }
  // Cụm có phải danh sách tên thuần không (mọi phần ngăn bởi dấu phẩy đều là tên)?
  function isNameList(text) {
    var parts = text.split(",");
    if (!parts.length) return false;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      var name = leadingName(p);
      if (!name) return false;
      // Phần còn lại sau tên phải trống (không lẫn chữ thường mô tả).
      var rest = p.replace(/(\p{Lu})\.(?=\p{Lu})/gu, "$1. ")
        .slice(name.length).replace(/[.\s]+$/g, "").trim();
      if (rest) return false;
    }
    return true;
  }
  function namesFromHead(head) {
    var names = [];
    head.split(",").forEach(function (part) {
      part.split(/\s+và\s+/).forEach(function (sub) {
        var n = leadingName(sub.trim());
        if (n && names.indexOf(n) < 0) names.push(n);
      });
    });
    return names;
  }
  function supportFrom(note) {
    var m = note.match(/(Hỗ trợ\s*:|GV đã hỗ trợ|Gv đã hỗ trợ|Thầy đã|đã hỗ trợ|hỗ trợ hướng dẫn|hỗ trợ con|hỗ trợ tách|hỗ trợ áp dụng)/);
    if (!m) return null;
    return note.slice(m.index).trim();
  }

  // Trích [{name, note, support}] từ một ô ghi chú tự do.
  function extractMentions(text) {
    var out = [];
    if (isBlankish(text)) return out;
    var segments = normText(text).split(/\n|;/);
    segments.forEach(function (segRaw) {
      var seg = segRaw.trim().replace(/^\d+\.\s*/, "");
      if (!seg) return;
      // Cắt câu mô tả tiếp nối sau danh sách tên: "… Quốc An. GV nhắc…"
      var cut = seg.search(/\.\s+(GV|Đã|HS)\b/);
      var work = cut > 0 ? seg.slice(0, cut) : seg;
      var head = null, note = seg;
      var dash = work.match(/\s+[–—]\s+/);
      if (dash && isNameList(work.slice(0, dash.index))) {
        head = work.slice(0, dash.index);
        note = work.slice(dash.index + dash[0].length).trim();
      } else if (work.indexOf("(") > 0 && isNameList(work.slice(0, work.indexOf("(")))) {
        head = work.slice(0, work.indexOf("("));
        note = seg;
      } else if (work.indexOf(":") >= 0) {
        var ci = work.indexOf(":");
        var before = work.slice(0, ci);
        if (isNameList(before)) {
          head = before;
          note = work.slice(ci + 1).trim();
        } else {
          // "Xử lý hỗ trợ sau 10': Hồng Sơn, Gia Phát…" / "… nhắc nhở: Khiêm, Nhật"
          var after = work.slice(ci + 1).trim();
          var afterCut = after.search(/\.\s+(GV|Đã|HS)\b/);
          head = afterCut > 0 ? after.slice(0, afterCut) : after;
          note = seg;
        }
      } else {
        head = work;
        note = seg;
      }
      namesFromHead(head).forEach(function (name) {
        out.push({ name: name, note: note, support: supportFrom(note) });
      });
      // Tên viết tắt trong ngoặc, ví dụ "(Q.Khánh)".
      var abbr = seg.match(/\((\p{Lu})\.(\p{Lu}\p{Ll}+)\)/u);
      if (abbr) {
        var an = abbr[1] + ". " + abbr[2];
        if (!out.some(function (o) { return o.name === an; })) {
          out.push({ name: an, note: seg, support: supportFrom(seg) });
        }
      }
    });
    return out;
  }

  // Gom hồ sơ học sinh cần lưu ý từ toàn bộ WEEKS.
  function buildStudents(weeks) {
    var byName = {};
    var order = [];
    function ensure(name) {
      if (!byName[name]) {
        byName[name] = {
          name: name, mentions: [],
          // Chuẩn bị nối EduNext sau — chưa có dữ liệu, để null trung thực.
          edunext: { studentId: null, classCode: null, completionByWeek: null }
        };
        order.push(name);
      }
      return byName[name];
    }
    (weeks || []).forEach(function (w) {
      (w.rows || []).forEach(function (r, rowIdx) {
        var seenInRow = {};
        function add(list, source) {
          list.forEach(function (m) {
            var key = w.tuan + "|" + rowIdx + "|" + m.name;
            if (seenInRow[key]) {
              // Cùng một dòng, cùng một em: gộp ghi chú Lý do vào lượt nhắc sẵn có.
              var ex = seenInRow[key];
              if (source === "lyDo" && m.note && ex.note.indexOf(m.note) < 0) ex.lyDoNote = m.note;
              return;
            }
            var mention = {
              tuan: w.tuan, tu: w.tu, den: w.den, rowIdx: rowIdx,
              lop: r.lop || null, mon: r.mon || null, gv: r.gv || null,
              source: source, note: m.note, support: m.support || null,
              lyDoNote: null, trangThai: isBlankish(r.trangThai) ? null : normText(r.trangThai)
            };
            seenInRow[key] = mention;
            ensure(m.name).mentions.push(mention);
          });
        }
        add(extractMentions(r.hsLuuY), "hsLuuY");
        add(extractMentions(r.lyDo), "lyDo");
      });
    });
    var students = order.map(function (n) {
      var s = byName[n];
      s.mentions.sort(function (a, b) { return a.tuan - b.tuan || a.rowIdx - b.rowIdx; });
      var weeksSet = {}, lopSet = {}, monSet = {}, gvSet = {};
      s.mentions.forEach(function (m) {
        weeksSet[m.tuan] = 1;
        if (m.lop) lopSet[m.lop] = 1;
        if (m.mon) monSet[m.mon] = 1;
        if (m.gv) gvSet[m.gv] = 1;
      });
      s.soLuot = s.mentions.length;
      s.soTuan = Object.keys(weeksSet).length;
      s.lops = Object.keys(lopSet);
      s.mons = Object.keys(monSet);
      s.gvs = Object.keys(gvSet);
      s.lopGanNhat = s.mentions.length ? s.mentions[s.mentions.length - 1].lop : null;
      return s;
    });
    students.sort(function (a, b) {
      return b.soLuot - a.soLuot || b.soTuan - a.soTuan ||
        a.name.localeCompare(b.name, "vi");
    });
    return students;
  }

  // Danh sách audit: tên viết tắt/gọi tắt và các cặp tên có thể cùng một em.
  function auditStudents(students) {
    var shortNames = students.filter(function (s) {
      return s.name.split(/\s+/).length <= 2 || /\./.test(s.name);
    }).map(function (s) { return s.name; });
    var pairs = [];
    function toks(n) { return n.replace(/\./g, "").split(/\s+/); }
    for (var i = 0; i < students.length; i++) {
      for (var j = i + 1; j < students.length; j++) {
        var a = students[i].name, b = students[j].name;
        var ta = toks(a), tb = toks(b);
        var reason = null;
        var short = ta.length <= tb.length ? ta : tb;
        var long = ta.length <= tb.length ? tb : ta;
        if (short.length >= 2 &&
            long.slice(long.length - short.length).join(" ") === short.join(" ")) {
          reason = "tên gọi tắt trùng phần cuối của tên đầy đủ";
        } else if (ta.length === tb.length && ta.length >= 3) {
          var diff = 0;
          for (var k = 0; k < ta.length; k++) if (ta[k] !== tb[k]) diff++;
          if (diff === 1) reason = "gần giống nhau, khác một thành phần tên";
        } else if (ta.length >= 3 && tb.length >= 3 &&
            ta.slice(-2).join(" ") === tb.slice(-2).join(" ")) {
          reason = "trùng hai thành phần cuối của tên";
        }
        if (reason) pairs.push({ a: a, b: b, reason: reason });
      }
    }
    return { shortNames: shortNames, pairs: pairs };
  }

  var api = {
    extractMentions: extractMentions,
    buildStudents: buildStudents,
    auditStudents: auditStudents
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.__FCIA_PERSONAL = api;
  if (typeof document === "undefined" || typeof WEEKS === "undefined") return;

  /* ================= Giao diện ================= */

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v === null || v === undefined ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function num(v) { return (typeof v === "number" && isFinite(v)) ? v : null; }
  function fmtPct(x) {
    return x === null ? "—" : (Math.round(x * 10) / 10).toString().replace(".", ",") + "%";
  }
  function fmtAvg(x) {
    return x === null ? "—" : (Math.round(x * 100) / 100).toString().replace(".", ",");
  }
  function cell(v) { return isBlankish(v) ? "—" : esc(v); }

  // Mọi dòng báo cáo kèm tuần, dùng chung cho giáo viên/lớp.
  var ALL = [];
  WEEKS.forEach(function (w) {
    (w.rows || []).forEach(function (r) { ALL.push({ tuan: w.tuan, tu: w.tu, den: w.den, r: r }); });
  });
  var STUDENTS = buildStudents(WEEKS);

  function summarize(items) {
    var weeksSet = {}, hlSum = 0, hlN = 0, hsHT = 0, siSo = 0;
    var latestWeek = null, latestHT = 0, latestSS = 0;
    items.forEach(function (it) {
      weeksSet[it.tuan] = 1;
      if (num(it.r.haiLong) !== null) { hlSum += it.r.haiLong; hlN++; }
      if (num(it.r.hsHT) !== null && num(it.r.siSo) !== null) {
        hsHT += it.r.hsHT; siSo += it.r.siSo;
        if (latestWeek === null || it.tuan > latestWeek) {
          latestWeek = it.tuan; latestHT = 0; latestSS = 0;
        }
        if (it.tuan === latestWeek) { latestHT += it.r.hsHT; latestSS += it.r.siSo; }
      }
    });
    return {
      soDong: items.length,
      soTuan: Object.keys(weeksSet).length,
      haiLongTB: hlN ? hlSum / hlN : null, haiLongN: hlN,
      hoanThanh: siSo > 0 ? hsHT / siSo * 100 : null, hsHT: hsHT, siSo: siSo,
      ganNhatTuan: latestWeek,
      ganNhat: latestSS > 0 ? latestHT / latestSS * 100 : null
    };
  }
  function groupBy(key) {
    var map = {}, order = [];
    ALL.forEach(function (it) {
      var k = it.r[key];
      if (!k) return;
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(it);
    });
    return order.map(function (k) { return { key: k, items: map[k], sum: summarize(map[k]) }; });
  }
  var TEACHERS = groupBy("gv").sort(function (a, b) { return b.items.length - a.items.length; });
  var CLASSES = groupBy("lop").sort(function (a, b) {
    return a.key.localeCompare(b.key, "vi", { numeric: true });
  });

  var FIELDS = {
    gv: [
      { id: "tuan", label: "Tuần", def: true },
      { id: "lopMon", label: "Lớp – Môn phụ trách", def: true },
      { id: "tiet", label: "Tiết KHDH / thực dạy", def: true },
      { id: "hoanThanh", label: "Tỷ lệ HS hoàn thành", def: true },
      { id: "haiLong", label: "Hài lòng", def: true },
      { id: "noiDung", label: "Nội dung triển khai", def: true },
      { id: "khoKhan", label: "Khó khăn", def: false },
      { id: "deXuat", label: "Đề xuất hỗ trợ", def: false },
      { id: "congCu", label: "Công cụ AI", def: false },
      { id: "suCo", label: "Sự cố kỹ thuật + mức ảnh hưởng", def: false },
      { id: "hsLuuY", label: "Học sinh cần lưu ý đã ghi", def: false },
      { id: "lyDo", label: "Lý do chưa hoàn thành", def: false },
      { id: "moHinh", label: "Mô hình FCIA", def: false }
    ],
    lop: [
      { id: "tuan", label: "Tuần", def: true },
      { id: "monGv", label: "Môn – Giáo viên", def: true },
      { id: "hoanThanh", label: "Tỷ lệ HS hoàn thành", def: true },
      { id: "haiLong", label: "Hài lòng", def: true },
      { id: "noiDung", label: "Nội dung triển khai", def: true },
      { id: "lyDo", label: "Lý do chưa hoàn thành", def: false },
      { id: "hsLuuY", label: "Học sinh cần lưu ý", def: false },
      { id: "khoKhan", label: "Khó khăn", def: false },
      { id: "suCo", label: "Sự cố kỹ thuật + mức ảnh hưởng", def: false }
    ],
    hs: [
      { id: "tuan", label: "Tuần", def: true },
      { id: "lop", label: "Lớp", def: true },
      { id: "monGv", label: "Môn – Giáo viên ghi nhận", def: true },
      { id: "noiDungLuuY", label: "Nội dung lưu ý", def: true },
      { id: "hoTro", label: "Biện pháp hỗ trợ đã ghi", def: true },
      { id: "lyDo", label: "Lý do chưa hoàn thành liên quan", def: false },
      { id: "trangThai", label: "Trạng thái xử lý", def: false }
    ]
  };

  var state = { tab: "gv", q: "", selected: null, prefs: {} };
  // Nhớ lựa chọn tick trong phiên xem.
  try {
    var saved = sessionStorage.getItem("fcia-personal-prefs");
    if (saved) state.prefs = JSON.parse(saved) || {};
  } catch (e) { /* phiên xem không lưu được thì giữ trong bộ nhớ */ }
  function prefsFor(tab) {
    if (!state.prefs[tab]) {
      state.prefs[tab] = {};
      FIELDS[tab].forEach(function (f) { state.prefs[tab][f.id] = f.def; });
    }
    return state.prefs[tab];
  }
  function savePrefs() {
    try { sessionStorage.setItem("fcia-personal-prefs", JSON.stringify(state.prefs)); } catch (e) {}
  }

  var els = {
    tabs: $("personalTabs"), search: $("personalSearch"),
    cards: $("personalCards"), panel: $("personalPanel"),
    count: $("personalCount")
  };
  if (!els.tabs || !els.cards || !els.panel) return;

  function cardHtml(kind, key, title, lines, active) {
    return '<button type="button" class="p-card' + (active ? " active" : "") +
      '" data-kind="' + kind + '" data-key="' + esc(key) + '" aria-pressed="' + active + '">' +
      '<span class="p-card-name">' + esc(title) + "</span>" +
      lines.map(function (l) { return '<span class="p-card-line">' + l + "</span>"; }).join("") +
      "</button>";
  }
  function renderCards() {
    var q = state.q.trim().toLowerCase();
    var html = "", n = 0;
    if (state.tab === "gv") {
      TEACHERS.forEach(function (t) {
        if (q && t.key.toLowerCase().indexOf(q) < 0) return;
        n++;
        html += cardHtml("gv", t.key, t.key, [
          t.sum.soTuan + " tuần có dữ liệu · " + t.sum.soDong + " dòng báo cáo",
          "Hài lòng TB <b>" + fmtAvg(t.sum.haiLongTB) + "/5</b> · Hoàn thành gần nhất <b>" +
            fmtPct(t.sum.ganNhat) + "</b>" + (t.sum.ganNhatTuan ? " (Tuần " + t.sum.ganNhatTuan + ")" : "")
        ], state.selected === t.key);
      });
    } else if (state.tab === "lop") {
      CLASSES.forEach(function (c) {
        if (q && ("lớp " + c.key).toLowerCase().indexOf(q) < 0 && c.key.toLowerCase().indexOf(q) < 0) return;
        n++;
        html += cardHtml("lop", c.key, "Lớp " + c.key, [
          c.sum.soTuan + " tuần có dữ liệu · " + c.sum.soDong + " dòng báo cáo",
          "Hài lòng TB <b>" + fmtAvg(c.sum.haiLongTB) + "/5</b> · Hoàn thành gần nhất <b>" +
            fmtPct(c.sum.ganNhat) + "</b>" + (c.sum.ganNhatTuan ? " (Tuần " + c.sum.ganNhatTuan + ")" : "")
        ], state.selected === c.key);
      });
    } else {
      STUDENTS.forEach(function (s) {
        if (q && s.name.toLowerCase().indexOf(q) < 0) return;
        n++;
        html += cardHtml("hs", s.name, s.name, [
          s.soLuot + " lượt được nhắc · " + s.soTuan + " tuần" +
            (s.lopGanNhat ? " · Lớp " + esc(s.lopGanNhat) : ""),
          s.mons.length + " môn · " + s.lops.length + " lớp · " + s.gvs.length + " giáo viên ghi nhận"
        ], state.selected === s.name);
      });
    }
    els.cards.innerHTML = html || '<div class="watch-empty">Không tìm thấy tên nào khớp ô tìm kiếm.</div>';
    els.count.textContent = n + (state.tab === "gv" ? " giáo viên" :
      state.tab === "lop" ? " lớp" : " học sinh cần lưu ý") +
      " · dữ liệu Tuần 1–" + WEEKS[WEEKS.length - 1].tuan;
    var cards = els.cards.querySelectorAll(".p-card");
    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener("click", function () {
        state.selected = this.getAttribute("data-key");
        renderCards();
        renderPanel();
        els.panel.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  /* Biểu đồ xu hướng theo tuần: cột = số dòng/lượt, đường = tỷ lệ hoàn thành. */
  function trendChart(points, barLabel, lineLabel) {
    if (!points.length) return "";
    var W = 720, H = 220, padL = 44, padR = 14, padT = 24, padB = 32;
    var iw = W - padL - padR, ih = H - padT - padB;
    var maxN = Math.max.apply(null, points.map(function (p) { return p.n; }).concat([1]));
    var step = iw / points.length, bw = Math.min(40, step * 0.52);
    var x = function (i) { return padL + step * i + step / 2; };
    var yN = function (v) { return padT + ih - (v / maxN) * ih; };
    var yP = function (v) { return padT + ih - (v / 100) * ih; };
    var s = '<div class="chart-legend"><span><i style="background:var(--blue)"></i>' + barLabel + "</span>" +
      (lineLabel ? '<span><i class="lg-line"></i>' + lineLabel + "</span>" : "") + "</div>";
    s += '<svg viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Biểu đồ xu hướng theo tuần" style="display:block">';
    [0, 50, 100].forEach(function (g) {
      var yy = yP(g);
      s += '<line x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy +
        '" stroke="var(--line)" stroke-width="1"/>' +
        '<text x="' + (padL - 6) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="var(--ink-soft)">' +
        (lineLabel ? g + "%" : "") + "</text>";
    });
    var pts = [];
    points.forEach(function (p, i) {
      var by = yN(p.n);
      s += '<rect x="' + (x(i) - bw / 2) + '" y="' + by + '" width="' + bw + '" height="' +
        (padT + ih - by) + '" rx="4" fill="var(--blue)" opacity="0.85"><title>Tuần ' + p.tuan +
        ": " + p.n + "</title></rect>" +
        '<text x="' + x(i) + '" y="' + (padT + ih - by > 22 ? by + 16 : by - 5) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + (padT + ih - by > 22 ? "#ffffff" : "var(--ink)") + '">' + p.n + "</text>" +
        '<text x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11.5" fill="var(--ink-soft)">T' +
        (p.tuan < 10 ? "0" : "") + p.tuan + "</text>";
      if (p.pct !== null && p.pct !== undefined) pts.push({ x: x(i), y: yP(p.pct), v: p.pct, t: p.tuan });
    });
    if (pts.length > 1) {
      s += '<polyline fill="none" stroke="var(--orange)" stroke-width="2.5" points="' +
        pts.map(function (p) { return p.x + "," + p.y; }).join(" ") + '"/>';
    }
    pts.forEach(function (p) {
      s += '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.5" fill="var(--green)" stroke="var(--surface)" stroke-width="1.5">' +
        "<title>Tuần " + p.t + ": " + fmtPct(p.v) + "</title></circle>" +
        '<text x="' + p.x + '" y="' + (p.y - 9) + '" text-anchor="middle" font-size="11" font-weight="600" fill="var(--orange)">' +
        fmtPct(p.v) + "</text>";
    });
    return s + "</svg>";
  }
  function weeklyPoints(items) {
    var byWeek = {};
    items.forEach(function (it) {
      if (!byWeek[it.tuan]) byWeek[it.tuan] = { tuan: it.tuan, n: 0, ht: 0, ss: 0 };
      byWeek[it.tuan].n++;
      if (num(it.r.hsHT) !== null && num(it.r.siSo) !== null) {
        byWeek[it.tuan].ht += it.r.hsHT; byWeek[it.tuan].ss += it.r.siSo;
      }
    });
    return Object.keys(byWeek).map(function (k) {
      var p = byWeek[k];
      p.pct = p.ss > 0 ? p.ht / p.ss * 100 : null;
      return p;
    }).sort(function (a, b) { return a.tuan - b.tuan; });
  }

  function tickRowHtml(tab) {
    var prefs = prefsFor(tab);
    return '<div class="p-ticks" role="group" aria-label="Chọn trường dữ liệu hiển thị">' +
      '<span class="p-ticks-label">Trường dữ liệu:</span>' +
      FIELDS[tab].map(function (f) {
        return '<label class="p-tick"><input type="checkbox" data-field="' + f.id + '"' +
          (prefs[f.id] ? " checked" : "") + "> " + f.label + "</label>";
      }).join("") +
      '<button type="button" class="btn p-btn" id="personalDefault">Khôi phục mặc định</button>' +
      '<button type="button" class="btn primary p-btn" id="personalPrint">In / PDF</button></div>';
  }
  function kpiHtml(cards) {
    return '<div class="p-kpis">' + cards.map(function (c) {
      return '<div class="kpi"><div class="k-label">' + c[0] + '</div><div class="k-value">' +
        c[1] + '</div><div class="k-sub">' + c[2] + "</div></div>";
    }).join("") + "</div>";
  }

  function rowCell(tab, fieldId, it) {
    var r = it.r;
    switch (fieldId) {
      case "tuan": return "Tuần " + it.tuan + '<div class="cell-sub">' + esc(it.tu || "") + " – " + esc(it.den || "") + "</div>";
      case "lopMon": return "Lớp " + esc(r.lop || "—") + '<div class="cell-sub">' + esc(r.mon || "—") + "</div>";
      case "monGv": return esc(r.mon || "—") + '<div class="cell-sub">' + esc(r.gv || "—") + "</div>";
      case "tiet": return (num(r.tietKH) !== null ? r.tietKH : "—") + " / " + (num(r.tietDay) !== null ? r.tietDay : "—");
      case "hoanThanh":
        if (num(r.hsHT) !== null && num(r.siSo) !== null && r.siSo > 0) {
          var p = r.hsHT / r.siSo * 100;
          return "<b>" + fmtPct(p) + "</b> <span class='cell-sub'>(" + r.hsHT + "/" + r.siSo + ")</span>" +
            '<div class="pct-bar"><i class="' + (p >= 90 ? "" : p >= 75 ? "mid" : "low") +
            '" style="width:' + Math.min(100, p) + '%"></i></div>';
        }
        return "—";
      case "haiLong": return num(r.haiLong) !== null ? r.haiLong + " / 5" : "—";
      case "noiDung": return cell(r.noiDung);
      case "khoKhan": return cell(r.khoKhan);
      case "deXuat": return cell(r.deXuat);
      case "congCu": return cell(r.congCu);
      case "suCo": return cell(r.suCo) + (isBlankish(r.anhHuong) ? "" :
        '<div class="cell-sub">Ảnh hưởng: ' + esc(r.anhHuong) + "</div>");
      case "hsLuuY": return cell(r.hsLuuY);
      case "lyDo": return cell(r.lyDo);
      case "moHinh": return '<span class="model-tag' + (r.moHinh === "LHĐN" ? " lhdn" : "") + '">' + esc(r.moHinh || "—") + "</span>";
      default: return "—";
    }
  }

  function renderPanel() {
    var tab = state.tab, key = state.selected;
    if (!key) {
      els.panel.innerHTML = '<div class="watch-empty">Chọn một thẻ ở trên để mở báo cáo chi tiết tại chỗ. ' +
        "Tick chọn trường dữ liệu tiện và cần thiết, rồi In / PDF nếu cần kẹp hồ sơ.</div>";
      return;
    }
    var prefs = prefsFor(tab);
    var activeFields = FIELDS[tab].filter(function (f) { return prefs[f.id]; });
    var html = "";

    if (tab === "hs") {
      var s = null;
      STUDENTS.forEach(function (x) { if (x.name === key) s = x; });
      if (!s) { els.panel.innerHTML = ""; return; }
      var signal = "";
      if (s.soTuan >= 2 || s.mons.length >= 2 || s.lops.length >= 2) {
        signal = '<p class="p-signal">Em được nhắc ở ' + s.mons.length + " môn, " +
          s.lops.length + " lớp, trong " + s.soTuan + " tuần — thầy cô cùng quan tâm, " +
          "hỗ trợ em kịp lúc và theo dõi xem biện pháp đã ghi có giúp em tiến bộ không.</p>";
      }
      html += '<div class="p-panel-head"><div><h3>' + esc(s.name) + "</h3>" +
        '<div class="cell-sub">Học sinh cần lưu ý · ' + s.soLuot + " lượt được nhắc · " +
        s.soTuan + " tuần" + (s.lopGanNhat ? " · Lớp gần nhất " + esc(s.lopGanNhat) : "") + "</div></div></div>" +
        signal +
        '<p class="p-note">Hồ sơ gom từ ghi chú của giáo viên; chưa có dữ liệu hoàn thành theo từng học sinh. ' +
        "Tên giữ nguyên như giáo viên đã ghi; các cách ghi khác nhau chưa tự gộp, đang chờ xác nhận trong danh sách audit tên.</p>" +
        tickRowHtml(tab) +
        kpiHtml([
          ["Lượt được nhắc", s.soLuot, "từ ghi chú giáo viên"],
          ["Số tuần", s.soTuan, "tuần có ghi nhận"],
          ["Môn / Lớp", s.mons.length + " / " + s.lops.length, esc(s.mons.join(", ") || "—")],
          ["Giáo viên ghi nhận", s.gvs.length, esc(s.gvs.join(", ") || "—")]
        ]) +
        '<div class="p-chart">' + trendChart(
          (function () {
            var byWeek = {};
            s.mentions.forEach(function (m) {
              if (!byWeek[m.tuan]) byWeek[m.tuan] = { tuan: m.tuan, n: 0, pct: null };
              byWeek[m.tuan].n++;
            });
            return Object.keys(byWeek).map(function (k) { return byWeek[k]; })
              .sort(function (a, b) { return a.tuan - b.tuan; });
          })(), "Số lượt được nhắc (cột)", null) + "</div>";
      html += '<div class="table-scroll"><table class="report p-table"><thead><tr>' +
        activeFields.map(function (f) { return "<th>" + f.label + "</th>"; }).join("") +
        "</tr></thead><tbody>";
      s.mentions.forEach(function (m) {
        html += "<tr>" + activeFields.map(function (f) {
          var v;
          switch (f.id) {
            case "tuan": v = "Tuần " + m.tuan + '<div class="cell-sub">' + esc(m.tu || "") + " – " + esc(m.den || "") + "</div>"; break;
            case "lop": v = esc(m.lop || "—"); break;
            case "monGv": v = esc(m.mon || "—") + '<div class="cell-sub">' + esc(m.gv || "—") + "</div>"; break;
            case "noiDungLuuY":
              v = cell(m.note) + '<div class="cell-sub">Nguồn: ' +
                (m.source === "hsLuuY" ? "Tên HS cần lưu ý" : "Lý do chưa hoàn thành") + "</div>";
              break;
            case "hoTro": v = m.support ? esc(m.support) : "—"; break;
            case "lyDo": v = m.lyDoNote ? esc(m.lyDoNote) :
              (m.source === "lyDo" ? esc(m.note) : "—"); break;
            case "trangThai": v = cell(m.trangThai); break;
            default: v = "—";
          }
          return '<td data-label="' + f.label + '">' + v + "</td>";
        }).join("") + "</tr>";
      });
      html += "</tbody></table></div>";
    } else {
      var group = null;
      (tab === "gv" ? TEACHERS : CLASSES).forEach(function (g) { if (g.key === key) group = g; });
      if (!group) { els.panel.innerHTML = ""; return; }
      var items = group.items.slice().sort(function (a, b) { return b.tuan - a.tuan; });
      var sum = group.sum;
      var sub = tab === "gv"
        ? (function () {
            var pairs = {};
            group.items.forEach(function (it) { pairs[(it.r.lop || "—") + " · " + (it.r.mon || "—")] = 1; });
            return "Giáo viên · Lớp – Môn đã báo cáo: " + esc(Object.keys(pairs).join("; "));
          })()
        : (function () {
            var mons = {}, gvs = {};
            group.items.forEach(function (it) {
              if (it.r.mon) mons[it.r.mon] = 1;
              if (it.r.gv) gvs[it.r.gv] = 1;
            });
            return "Lớp học · Môn đã báo cáo: " + esc(Object.keys(mons).join(", ") || "—") +
              " · " + Object.keys(gvs).length + " giáo viên";
          })();
      html += '<div class="p-panel-head"><div><h3>' +
        esc(tab === "gv" ? key : "Lớp " + key) + "</h3>" +
        '<div class="cell-sub">' + sub + "</div></div></div>" +
        tickRowHtml(tab) +
        kpiHtml([
          ["Tuần có dữ liệu", sum.soTuan, sum.soDong + " dòng báo cáo"],
          ["HS hoàn thành", fmtPct(sum.hoanThanh), sum.hsHT + " / " + sum.siSo + " theo lượt báo cáo"],
          ["Hoàn thành gần nhất", fmtPct(sum.ganNhat),
            sum.ganNhatTuan ? "Tuần " + sum.ganNhatTuan + ", theo lượt báo cáo" : "chưa có số liệu"],
          ["Hài lòng TB", fmtAvg(sum.haiLongTB) + " / 5", sum.haiLongN + " dòng có đánh giá"]
        ]) +
        '<div class="p-chart">' + trendChart(weeklyPoints(group.items),
          "Số dòng báo cáo (cột)", "Tỷ lệ HS hoàn thành theo lượt báo cáo (%)") + "</div>";
      html += '<div class="table-scroll"><table class="report p-table"><thead><tr>' +
        activeFields.map(function (f) { return "<th>" + f.label + "</th>"; }).join("") +
        "</tr></thead><tbody>";
      items.forEach(function (it) {
        html += "<tr>" + activeFields.map(function (f) {
          return '<td data-label="' + f.label + '">' + rowCell(tab, f.id, it) + "</td>";
        }).join("") + "</tr>";
      });
      html += "</tbody></table></div>" +
        '<p class="p-note">Chỉ số gộp nhiều môn tính theo lượt báo cáo (cùng một học sinh có thể được đếm ở nhiều môn), ' +
        "không phải số học sinh duy nhất. Môn trống hiển thị “—” như dữ liệu gốc.</p>";
    }

    els.panel.innerHTML = html;
    var boxes = els.panel.querySelectorAll(".p-tick input[data-field]");
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].addEventListener("change", function () {
        prefsFor(state.tab)[this.getAttribute("data-field")] = this.checked;
        savePrefs();
        renderPanel();
      });
    }
    var btnDef = $("personalDefault");
    if (btnDef) btnDef.addEventListener("click", function () {
      delete state.prefs[state.tab];
      savePrefs();
      renderPanel();
    });
    var btnPrint = $("personalPrint");
    if (btnPrint) btnPrint.addEventListener("click", function () {
      // Trong không gian Muse, hộp thoại in của trình duyệt bị khóa, nên nút
      // In / PDF tải về một file HTML chỉ chứa panel đang xem (đã bỏ hàng tick
      // chọn trường); mở file đó trong trình duyệt là in / lưu PDF được ngay.
      // Trên site thật, nút này mở hộp thoại in trực tiếp với cùng nội dung.
      var PRINT_CSS = ":root{--blue:#0a5cad;--orange:#e85d10;--green:#178a5b;--line:#d8e2e8;--surface:#ffffff;--ink:#15242f;--ink-soft:#47606f}" +
        "body{font-family:'Be Vietnam Pro',system-ui,-apple-system,'Segoe UI',sans-serif;color:#15242f;font-size:13px;line-height:1.5;margin:24px}" +
        "h3{font-size:18px;margin:0 0 2px}.cell-sub{color:#47606f;font-size:12px}" +
        ".p-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}" +
        ".kpi{border:1px solid #d8e2e8;border-radius:10px;padding:10px 12px}" +
        ".k-label{font-size:11px;font-weight:600;color:#47606f;text-transform:uppercase;letter-spacing:.05em}" +
        ".k-value{font-size:21px;font-weight:800;margin-top:2px}.k-sub{font-size:12px;color:#47606f}" +
        ".p-chart{border:1px solid #d8e2e8;border-radius:10px;padding:10px 12px 4px;margin-bottom:12px}" +
        ".chart-legend{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:#47606f;margin-bottom:6px}" +
        ".chart-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
        ".chart-legend .lg-line{width:16px;height:3px;background:#e85d10;vertical-align:3px}" +
        "table{width:100%;border-collapse:collapse;font-size:12px}" +
        "th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#47606f;padding:7px 8px;border-bottom:1px solid #d8e2e8;background:#eef3f6}" +
        "td{padding:7px 8px;border-bottom:1px solid #d8e2e8;vertical-align:top;white-space:pre-wrap;word-break:break-word}" +
        ".pct-bar{height:6px;border-radius:3px;background:#eef3f6;margin-top:4px;overflow:hidden;min-width:64px}" +
        ".pct-bar>i{display:block;height:100%;background:#178a5b;border-radius:3px}" +
        ".pct-bar>i.mid{background:#9a6a00}.pct-bar>i.low{background:#e85d10}" +
        ".model-tag{font-weight:700;font-size:11px;padding:2px 7px;border-radius:6px;background:#e2f4ec;color:#178a5b;white-space:nowrap}" +
        ".model-tag.lhdn{background:#e3eefb;color:#0a5cad}" +
        ".p-signal{background:#e2f4ec;border-left:4px solid #178a5b;padding:9px 12px;border-radius:8px}" +
        ".p-note{color:#47606f;font-size:12px}" +
        ".dl-hint{color:#47606f;font-size:12px;border:1px dashed #d8e2e8;border-radius:8px;padding:8px 12px}" +
        "@media print{.dl-hint{display:none}body{margin:0}@page{margin:14mm}}";
      function slugify(s) {
        return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "")
          .replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()
          .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      }
      var clone = els.panel.cloneNode(true);
      var ticks = clone.querySelector(".p-ticks");
      if (ticks) ticks.parentNode.removeChild(ticks);
      var docHtml = "<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\">" +
        "<title>Báo cáo cá nhân hóa FCIA — " + esc(key) + "</title><style>" + PRINT_CSS +
        "</style></head><body>" +
        '<p class="dl-hint">Bản in của panel đang xem trong Báo cáo cá nhân hóa FCIA. ' +
        "Mở file này trong trình duyệt rồi chọn In hoặc Lưu thành PDF (Ctrl+P) để kẹp hồ sơ.</p>" +
        clone.innerHTML + "</body></html>";
      var blob = new Blob([docHtml], { type: "text/html;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "bao-cao-ca-nhan-hoa-" + slugify(key) + ".html";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    });
  }

  var tabBtns = els.tabs.querySelectorAll("[data-tab]");
  for (var i = 0; i < tabBtns.length; i++) {
    tabBtns[i].addEventListener("click", function () {
      state.tab = this.getAttribute("data-tab");
      state.selected = null;
      for (var j = 0; j < tabBtns.length; j++) {
        var on = tabBtns[j].getAttribute("data-tab") === state.tab;
        tabBtns[j].classList.toggle("active", on);
        tabBtns[j].setAttribute("aria-selected", on);
      }
      renderCards();
      renderPanel();
    });
  }
  var searchTimer = null;
  els.search.addEventListener("input", function () {
    var v = this.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { state.q = v; renderCards(); }, 150);
  });

  renderCards();
  renderPanel();
})();
