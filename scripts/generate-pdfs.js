/**
 * scripts/generate-pdfs.js
 * Sinh sẵn 23 file Slide tóm tắt PDF thật (đầy đủ tiếng Việt chuẩn Unicode)
 * cho toàn bộ bài học của 5 khóa IELTS vào thư mục materials/.
 *
 * Chạy: node scripts/generate-pdfs.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const contentLib = require('../public/js/course-content');

const DB_PATH = path.resolve(__dirname, '..', 'data', 'db.json');
const MATERIALS_DIR = path.resolve(__dirname, '..', 'materials');

function findHeadlessBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildLessonHtml(course, lesson, lessonIdx) {
  const meta = contentLib.getCourseMeta(course);
  const content = contentLib.getLessonContent(course, lesson, lessonIdx);
  const letters = ['A', 'B', 'C', 'D'];

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(lesson.title)} — ${escapeHtml(course.title)}</title>
  <style>
    @page { size: A4; margin: 14mm 14mm 16mm 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      line-height: 1.5;
      font-size: 11pt;
      background: #ffffff;
    }
    .header {
      background: linear-gradient(120deg, #04285a 0%, #0b5ed7 65%, #f97316 100%);
      color: #ffffff;
      padding: 18px 22px;
      border-radius: 12px;
      margin-bottom: 16px;
    }
    .brand-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9.5pt;
      opacity: 0.92;
      margin-bottom: 8px;
    }
    .pill {
      background: rgba(255,255,255,0.2);
      border: 1px solid rgba(255,255,255,0.35);
      padding: 2px 10px;
      border-radius: 999px;
      font-weight: 700;
    }
    .header h1 {
      font-size: 16pt;
      font-weight: 800;
      margin-bottom: 6px;
      line-height: 1.3;
    }
    .header .meta {
      font-size: 9.5pt;
      opacity: 0.92;
    }
    .summary-box {
      background: #fff7ed;
      border-left: 4px solid #ea580c;
      padding: 11px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-size: 10.2pt;
    }
    h2.sec-title {
      color: #052c65;
      font-size: 12.5pt;
      font-weight: 800;
      border-bottom: 2px solid #dbe7f5;
      padding-bottom: 4px;
      margin: 14px 0 10px;
    }
    .chapter-card {
      border: 1px solid #dbe7f5;
      border-radius: 10px;
      padding: 10px 13px;
      margin-bottom: 10px;
      page-break-inside: avoid;
      background: #f8fbff;
    }
    .chapter-card h3 {
      color: #0b5ed7;
      font-size: 10.8pt;
      margin-bottom: 6px;
    }
    .chapter-card ul {
      margin-left: 18px;
      margin-bottom: 6px;
      font-size: 10pt;
    }
    .chapter-card li { margin-bottom: 3px; }
    .example-box {
      background: #ffffff;
      border: 1px dashed #93c5fd;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 9.6pt;
      margin-top: 4px;
    }
    .example-box .en { font-weight: 700; color: #052c65; }
    .example-box .vi { color: #475569; margin-top: 2px; }
    .tip-line {
      font-size: 9.2pt;
      color: #c2410c;
      margin-top: 5px;
      font-weight: 600;
    }
    table.vocab-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.6pt;
      margin-top: 6px;
      page-break-inside: avoid;
    }
    table.vocab-table th {
      background: #052c65;
      color: #ffffff;
      text-align: left;
      padding: 7px 8px;
      font-weight: 700;
    }
    table.vocab-table td {
      border: 1px solid #dbe7f5;
      padding: 6px 8px;
      vertical-align: top;
    }
    table.vocab-table tr:nth-child(even) td { background: #f8fbff; }
    .quiz-item {
      border: 1px solid #fed7aa;
      background: #fffaf5;
      border-radius: 8px;
      padding: 9px 12px;
      margin-bottom: 8px;
      page-break-inside: avoid;
      font-size: 9.8pt;
    }
    .quiz-item .q-title { font-weight: 700; color: #0f172a; margin-bottom: 4px; }
    .quiz-item .opts { margin-left: 14px; color: #334155; }
    .quiz-item .ans { margin-top: 5px; font-size: 9.2pt; color: #15803d; font-weight: 600; }
    .footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.8pt;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-row">
      <strong>EDUPREP VN — TÀI LIỆU HỌC TẬP CHÍNH THỨC</strong>
      <span class="pill">${escapeHtml(meta.bandTag || course.category)}</span>
    </div>
    <h1>${escapeHtml(lesson.title)}</h1>
    <div class="meta">
      Khóa học: <strong>${escapeHtml(course.title)}</strong> &nbsp;•&nbsp;
      Giảng viên: <strong>${escapeHtml(course.instructor)}</strong> &nbsp;•&nbsp;
      Thời lượng: ${escapeHtml(lesson.duration)}
    </div>
  </div>

  <div class="summary-box">
    <strong>Tóm tắt trọng tâm bài học:</strong> ${escapeHtml(content.summary)}
  </div>

  <h2 class="sec-title">I. Nội dung Slide bài giảng chi tiết</h2>
  ${(content.chapters || [])
    .map(
      ch => `
    <div class="chapter-card">
      <h3>${escapeHtml(ch.title)}</h3>
      <ul>
        ${(ch.bullets || []).map(b => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
      <div class="example-box">
        <div class="en">Ví dụ: ${escapeHtml(ch.exampleEn)}</div>
        <div class="vi">${escapeHtml(ch.exampleVi)}</div>
      </div>
      <div class="tip-line">💡 ${escapeHtml(ch.tip)}</div>
    </div>
  `
    )
    .join('')}

  <h2 class="sec-title">II. Bộ từ vựng trọng tâm (IELTS Vocabulary)</h2>
  <table class="vocab-table">
    <thead>
      <tr>
        <th style="width:20%;">Từ vựng</th>
        <th style="width:20%;">Phiên âm IPA</th>
        <th style="width:24%;">Nghĩa tiếng Việt</th>
        <th style="width:36%;">Ví dụ học thuật</th>
      </tr>
    </thead>
    <tbody>
      ${(content.vocabulary || [])
        .map(
          v => `
        <tr>
          <td><strong>${escapeHtml(v.word)}</strong> <em>(${escapeHtml(v.pos)})</em></td>
          <td>${escapeHtml(v.ipa)}</td>
          <td>${escapeHtml(v.meaning)}</td>
          <td>${escapeHtml(v.example)}</td>
        </tr>
      `
        )
        .join('')}
    </tbody>
  </table>

  <h2 class="sec-title">III. Bài tập thực hành tự luyện &amp; Đáp án</h2>
  ${(content.quiz || [])
    .map(
      (q, i) => `
    <div class="quiz-item">
      <div class="q-title">Câu ${i + 1}: ${escapeHtml(q.q)}</div>
      <div class="opts">
        ${(q.options || []).map((opt, idx) => `<div>${letters[idx]}. ${escapeHtml(opt)}</div>`).join('')}
      </div>
      <div class="ans">✓ Đáp án đúng: ${letters[q.answer]} — ${escapeHtml(q.explain)}</div>
    </div>
  `
    )
    .join('')}

  <div class="footer">
    <span>EduPrep VN — Bản quyền tài liệu khóa học ${escapeHtml(course.id.toUpperCase())} / ${escapeHtml(lesson.id.toUpperCase())}</span>
    <span>Lưu hành nội bộ cho học viên đã đăng ký khóa học</span>
  </div>
</body>
</html>`;
}

function main() {
  const browser = findHeadlessBrowser();
  if (!browser) {
    console.error('Không tìm thấy Chrome hoặc Edge để xuất PDF.');
    process.exit(1);
  }

  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  const courses = db.courses || [];
  if (!fs.existsSync(MATERIALS_DIR)) {
    fs.mkdirSync(MATERIALS_DIR, { recursive: true });
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduprep-pdf-'));
  let count = 0;

  try {
    for (const course of courses) {
      const lessons = course.lessons || [];
      for (let i = 0; i < lessons.length; i++) {
        const lesson = lessons[i];
        const htmlPath = path.join(tmpDir, `${course.id}-${lesson.id}.html`);
        const pdfPath = path.join(MATERIALS_DIR, `${course.id}-${lesson.id}.pdf`);
        fs.writeFileSync(htmlPath, buildLessonHtml(course, lesson, i), 'utf-8');

        execFileSync(
          browser,
          [
            '--headless=new',
            '--disable-gpu',
            '--no-sandbox',
            '--no-pdf-header-footer',
            `--print-to-pdf=${pdfPath}`,
            pathToFileURL(htmlPath).href
          ],
          { stdio: 'pipe', timeout: 30000 }
        );
        count++;
        console.log(`  [PDF OK] ${course.id}-${lesson.id}.pdf (${fs.statSync(pdfPath).size} bytes)`);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\nHoàn tất sinh ${count} file PDF trong ${MATERIALS_DIR}`);
}

main();
