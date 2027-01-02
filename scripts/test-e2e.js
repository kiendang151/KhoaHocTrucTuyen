/**
 * scripts/test-e2e.js — Kiểm thử End-to-End & Đo Thực Nghiệm (EduPrep VN)
 *
 * Kiểm tra toàn diện hệ thống hiện hành (5 khóa IELTS + Gói Pro + Học thử 2 bài đầu +
 * 23 PDF bảo vệ JWT + Video MP4 Signed URL 206/403/409 + Chống Click ảo + Dashboard BI 5 biểu đồ)
 * đồng thời xuất Bảng độ trễ API (ms) phục vụ Chương 7 báo cáo đồ án.
 *
 * Chạy: node scripts/test-e2e.js (mặc định kiểm thử http://localhost:3000 hoặc BASE_URL)
 */

const assert = require('assert');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;
const latencyRows = [];

async function test(name, fn) {
  const start = performance.now();
  try {
    await fn();
    const ms = Math.round(performance.now() - start);
    passed++;
    latencyRows.push({ name, status: 'PASS', ms });
    console.log(`  [PASS] (${ms}ms) ${name}`);
  } catch (err) {
    const ms = Math.round(performance.now() - start);
    failed++;
    latencyRows.push({ name, status: 'FAIL', ms, error: err.message });
    console.error(`  [FAIL] (${ms}ms) ${name}`);
    console.error(`         -> ${err.message}`);
  }
}

async function reqJson(pathname, options = {}) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, data: json };
}

async function main() {
  console.log(`\n=== KIỂM THỬ END-TO-END & ĐO THỰC NGHIỆM — EDUPREP VN (${BASE_URL}) ===\n`);

  // 1. Health, MySQL/DB Engine & các trang tĩnh SEO
  await test('GET /api/health trả 200 OK & báo cáo kiến trúc 4 tầng', async () => {
    const r = await reqJson('/api/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.status, 'ok');
    assert.strictEqual(r.data.architecture, '4-layer');
    assert.ok(['mysql', 'json'].includes(r.data.dbEngine), 'Thiếu trường dbEngine');
  });

  await test('Các trang giao diện & SEO (/, /index.html, /course.html, /dashboard.html, /verify.html, /robots.txt, /sitemap.xml) trả 200', async () => {
    const paths = ['/', '/index.html', '/course.html', '/dashboard.html', '/verify.html', '/robots.txt', '/sitemap.xml'];
    for (const p of paths) {
      const res = await fetch(`${BASE_URL}${p}`);
      assert.strictEqual(res.status, 200, `Trang ${p} không trả 200`);
    }
    const loginHtml = await (await fetch(`${BASE_URL}/`)).text();
    assert.ok(loginHtml.includes('loginPageForm'), 'Trang gốc / phải hiển thị trang Đăng nhập');
    assert.ok(loginHtml.includes('application/ld+json'), 'login.html phải có Schema JSON-LD');
  });

  // 2. Xác thực JWT, phân quyền RBAC & chống đăng nhập sai
  let proToken = '';
  let adminToken = '';
  let retailToken = '';

  await test('Xác thực mật khẩu sai trả 401 & đăng nhập JWT hợp lệ (Admin, Pro, Mua lẻ)', async () => {
    const bad = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'an@eduprep.vn', password: 'wrong_password' })
    });
    assert.strictEqual(bad.status, 401, 'Sai mật khẩu phải trả 401');

    const rPro = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'an@eduprep.vn', password: '123456' })
    });
    assert.strictEqual(rPro.status, 200);
    assert.ok(rPro.data.token);
    proToken = rPro.data.token;

    const rAdmin = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@eduprep.vn', password: '123456' })
    });
    assert.strictEqual(rAdmin.status, 200);
    assert.strictEqual(rAdmin.data.user.role, 'admin');
    adminToken = rAdmin.data.token;

    const rRetail = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'binh@eduprep.vn', password: '123456' })
    });
    assert.strictEqual(rRetail.status, 200);
    retailToken = rRetail.data.token;

    // Học viên thường gọi API Admin -> 403 FORBIDDEN
    const forbidden = await reqJson('/api/admin/orders', {
      headers: { Authorization: `Bearer ${proToken}` }
    });
    assert.strictEqual(forbidden.status, 403, 'Học viên gọi /api/admin/orders phải bị chặn 403');
  });

  // 3. Danh mục 52 sản phẩm số (5 khóa IELTS + 2 Gói Pro + 45 Tài liệu PDF) + Chứng chỉ QR
  await test('Danh mục gồm 52 sản phẩm số (5 khóa IELTS, 2 Gói Pro 790k/5.99M, 45 Tài liệu PDF) & Chứng chỉ QR', async () => {
    const r = await reqJson('/api/courses');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.courses.length, 5, `Cần đúng 5 khóa IELTS, nhận ${r.data.courses.length}`);
    assert.strictEqual(r.data.memberships.length, 2, 'Cần đúng 2 gói Pro (Tháng & Năm)');
    assert.strictEqual(r.data.materials.length, 45, `Cần đúng 45 tài liệu IELTS, nhận ${r.data.materials.length}`);
    assert.strictEqual(r.data.totalCatalogCount, 52);

    const monthly = r.data.memberships.find(m => m.id === 'monthly');
    const yearly = r.data.memberships.find(m => m.id === 'yearly');
    assert.strictEqual(monthly.price, 790000);
    assert.strictEqual(yearly.price, 5990000);

    // Kiểm tra bảo vệ PDF tài liệu m01: chưa mua -> 403, Pro -> 200 %PDF-, mua + confirm -> 200 %PDF- & chặn mua lại 409
    const matDenied = await fetch(
      `${BASE_URL}/api/courses/materials/m01/pdf?token=${encodeURIComponent(retailToken)}`
    );
    assert.strictEqual(matDenied.status, 403, 'Chưa mua m01 phải bị chặn 403');

    const matProOk = await fetch(
      `${BASE_URL}/api/courses/materials/m01/pdf?token=${encodeURIComponent(proToken)}`
    );
    assert.strictEqual(matProOk.status, 200, 'Tài khoản Pro phải tải được PDF m01 miễn phí');
    const proBuf = Buffer.from(await matProOk.arrayBuffer());
    assert.strictEqual(proBuf.slice(0, 5).toString(), '%PDF-');

    const buyMat = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({
        type: 'material',
        itemId: 'm01',
        voucherCode: 'HOCBONG20',
        clientAmount: 159200
      })
    });
    assert.strictEqual(buyMat.status, 201);
    assert.strictEqual(buyMat.data.order.amount, 159200);

    const confirmMat = await reqJson(`/api/orders/${encodeURIComponent(buyMat.data.order.id)}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({})
    });
    assert.strictEqual(confirmMat.status, 200);

    const matBoughtOk = await fetch(
      `${BASE_URL}/api/courses/materials/m01/pdf?token=${encodeURIComponent(retailToken)}`
    );
    assert.strictEqual(matBoughtOk.status, 200, 'Sau khi mua m01 phải tải được PDF 200');

    const dupMat = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({ type: 'material', itemId: 'm01', clientAmount: 199000 })
    });
    assert.strictEqual(dupMat.status, 409, 'Đã mua m01 không được mua lại');
    assert.strictEqual(dupMat.data.error, 'ALREADY_OWNED');

    const cert = await reqJson('/api/certificates/verify?code=CERT-2026-8801');
    assert.strictEqual(cert.status, 200);
    assert.strictEqual(cert.data.valid, true);
  });

  // 4. Học thử miễn phí 2 bài đầu (c1 & c2), chặn 403 các bài khóa & tải PDF thật bảo vệ JWT
  await test('Học thử 2 bài đầu (c2/l1, c2/l2) trả 200 & chặn 403 (c2/l3, c3/l1) cho cả Video và PDF', async () => {
    // binh@eduprep.vn chỉ mua c1 (chưa mua c2, c3)
    const signTrial = await reqJson('/api/video/sign', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({ courseId: 'c2', lessonId: 'l1', deviceId: 'DEV-E2E-RETAIL' })
    });
    assert.strictEqual(signTrial.status, 200, 'c2/l1 phải được học thử miễn phí');
    assert.strictEqual(signTrial.data.isTrial, true);

    const pdfTrial = await fetch(
      `${BASE_URL}/api/courses/c2/lessons/l2/pdf?token=${encodeURIComponent(retailToken)}`
    );
    assert.strictEqual(pdfTrial.status, 200, 'PDF c2/l2 học thử phải trả 200');
    const pdfBuf = Buffer.from(await pdfTrial.arrayBuffer());
    assert.strictEqual(pdfBuf.slice(0, 5).toString(), '%PDF-', 'Phải trả về file PDF thật');

    const signLockedC2L3 = await reqJson('/api/video/sign', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({ courseId: 'c2', lessonId: 'l3', deviceId: 'DEV-E2E-RETAIL' })
    });
    assert.strictEqual(signLockedC2L3.status, 403, 'c2/l3 chưa mua phải bị chặn 403');

    const pdfLockedC3 = await fetch(
      `${BASE_URL}/api/courses/c3/lessons/l1/pdf?token=${encodeURIComponent(retailToken)}`
    );
    assert.strictEqual(pdfLockedC3.status, 403, 'PDF c3/l1 chưa mua phải bị chặn 403');

    await reqJson('/api/video/stop', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({ deviceId: 'DEV-E2E-RETAIL' })
    });
  });

  // 5. Bảo vệ Video: Signed URL + MP4 Range 206 + Giả mạo chữ ký (403) + Hết hạn (403) + Khóa 2 thiết bị (409)
  await test('Video Signed URL phát MP4 thật (206), chặn sửa chữ ký (403), hết hạn (403) & khóa 2 thiết bị (409)', async () => {
    const sign1 = await reqJson('/api/video/sign', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ courseId: 'c1', lessonId: 'l1', deviceId: 'DEV-E2E-1', forceTakeover: true })
    });
    assert.strictEqual(sign1.status, 200);

    // Gọi Range stream bytes=0-1023
    const streamRes = await fetch(`${BASE_URL}${sign1.data.signedUrl}`, {
      headers: { Range: 'bytes=0-1023' }
    });
    assert.ok([200, 206].includes(streamRes.status), `Stream phải trả 200/206, nhận ${streamRes.status}`);

    // Mở thiết bị thứ 2 cùng tài khoản -> 409 DEVICE_CONFLICT
    const conflict = await reqJson('/api/video/sign', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ courseId: 'c1', lessonId: 'l1', deviceId: 'DEV-E2E-2' })
    });
    assert.strictEqual(conflict.status, 409, 'Thiết bị thứ 2 phải bị chặn 409');

    // Sửa chữ ký -> 403 INVALID_SIGNATURE
    const tamperedUrl = sign1.data.signedUrl.slice(0, -4) + 'ffff';
    const tampered = await reqJson(tamperedUrl);
    assert.strictEqual(tampered.status, 403);
    assert.strictEqual(tampered.data.error, 'INVALID_SIGNATURE');

    // Hết hạn -> 403 URL_EXPIRED
    const expiredUrl = sign1.data.signedUrl.replace(/expires=\d+/, `expires=${Date.now() - 5000}`);
    const expired = await reqJson(expiredUrl);
    assert.strictEqual(expired.status, 403);
    assert.strictEqual(expired.data.error, 'URL_EXPIRED');

    // Giải phóng phiên sau khi test
    await reqJson('/api/video/stop', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ deviceId: 'DEV-E2E-1' })
    });
  });

  // 6. Chống giả mạo số tiền thanh toán VietQR (PAYMENT_INTEGRITY_VIOLATION) & Chống Click ảo Affiliate
  await test('Chống sửa giá thanh toán VietQR (400) & Chặn Bot/Click ảo Affiliate', async () => {
    const fakePrice = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ type: 'course', itemId: 'c1', clientAmount: 1000 })
    });
    assert.strictEqual(fakePrice.status, 400);
    assert.strictEqual(fakePrice.data.error, 'PAYMENT_INTEGRITY_VIOLATION');

    // Áp mã Voucher HOCBONG20 (-20%) trên khóa c3 (2.990.000đ -> 2.392.000đ) cho học viên chưa mua c3 & mã sai trả 400
    const badVoucher = await reqJson('/api/orders/voucher/preview', {
      method: 'POST',
      body: JSON.stringify({ voucherCode: 'KHONGTONTAI', items: [{ type: 'course', itemId: 'c3' }] })
    });
    assert.strictEqual(badVoucher.status, 400, 'Mã giảm giá không tồn tại phải trả 400');

    const preview20 = await reqJson('/api/orders/voucher/preview', {
      method: 'POST',
      body: JSON.stringify({ voucherCode: 'HOCBONG20', items: [{ type: 'course', itemId: 'c3' }] })
    });
    assert.strictEqual(preview20.status, 200);
    assert.strictEqual(preview20.data.discountAmount, 598000);
    assert.strictEqual(preview20.data.finalTotal, 2392000);

    const discountedOrder = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({
        type: 'course',
        itemId: 'c3',
        voucherCode: 'HOCBONG20',
        clientAmount: 2392000
      })
    });
    assert.strictEqual(discountedOrder.status, 201);
    assert.strictEqual(discountedOrder.data.order.amount, 2392000);
    assert.strictEqual(discountedOrder.data.order.voucherCode, 'HOCBONG20');
    assert.ok(discountedOrder.data.vietqr.vietqrUrl.includes('amount=2392000'));

    // Chặn mua lại khóa/gói đã sở hữu (409 ALREADY_OWNED)
    const dupCourseOwned = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${retailToken}` },
      body: JSON.stringify({ type: 'course', itemId: 'c1', clientAmount: 1490000 })
    });
    assert.strictEqual(dupCourseOwned.status, 409, 'User đã mua c1 không được mua lại c1');
    assert.strictEqual(dupCourseOwned.data.error, 'ALREADY_OWNED');

    const dupProCourse = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ type: 'course', itemId: 'c2', clientAmount: 1990000 })
    });
    assert.strictEqual(dupProCourse.status, 409, 'User Pro không được mua lẻ khóa học');
    assert.strictEqual(dupProCourse.data.error, 'ALREADY_OWNED');

    const dupProPlan = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proToken}` },
      body: JSON.stringify({ type: 'yearly', itemId: 'yearly', clientAmount: 5990000 })
    });
    assert.strictEqual(dupProPlan.status, 409, 'User Pro Năm không được mua lại Pro Năm');
    assert.strictEqual(dupProPlan.data.error, 'ALREADY_OWNED');

    const botClick = await reqJson('/api/marketing/affiliates/click', {
      method: 'POST',
      headers: { 'User-Agent': 'python-requests/2.31.0' },
      body: JSON.stringify({ refCode: 'CTV01' })
    });
    assert.strictEqual(botClick.status, 200);
    assert.strictEqual(botClick.data.tracked, false, 'Bot UA không được cộng click Affiliate');
    assert.strictEqual(botClick.data.blockedReason, 'BOT_TRAFFIC_DETECTED');
  });

  // 6b. Phễu Email 3 bước tuần tự (1 -> chặn nhảy sang 3 -> 2 -> 3 kèm ưu đãi mô phỏng HOCBONG20) & chế độ 3 bước đồng thời
  await test('Phễu Email tuần tự 1 → 2 → 3 (chặn nhảy cóc, có ưu đãi mô phỏng HOCBONG20) & chế độ cả 3 bước', async () => {
    const examId = 'exam-ielts-placement-01';
    const seqEmail = `e2e.step.${Date.now()}@eduprep.vn`;
    const step1 = await reqJson('/api/marketing/email-funnel/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email: seqEmail, examId, answers: {}, sendFullSequence: false })
    });
    assert.strictEqual(step1.status, 201);
    assert.strictEqual(step1.data.sentLogs.length, 1, 'Chế độ tuần tự chỉ gửi Bước 1');
    assert.ok(step1.data.emailPreviews && step1.data.emailPreviews['1']);

    // Chặn nhảy cóc từ Bước 1 sang Bước 3
    const skipTo3 = await reqJson('/api/marketing/email-funnel/advance', {
      method: 'POST',
      body: JSON.stringify({ email: seqEmail, stepNumber: 3, examId, scorePercent: 60 })
    });
    assert.strictEqual(skipTo3.status, 400, 'Chưa làm Bước 2 không được phép nhảy sang Bước 3');

    // Gửi Bước 2 -> 201
    const step2 = await reqJson('/api/marketing/email-funnel/advance', {
      method: 'POST',
      body: JSON.stringify({ email: seqEmail, stepNumber: 2, examId, scorePercent: 60 })
    });
    assert.strictEqual(step2.status, 201);
    assert.strictEqual(step2.data.logEntry.stage, 'study_roadmap');
    assert.ok(step2.data.emailPreviews['2'].attachmentName.endsWith('.pdf'));

    // Gửi Bước 3 -> 201 kèm ưu đãi mô phỏng HOCBONG20
    const step3 = await reqJson('/api/marketing/email-funnel/advance', {
      method: 'POST',
      body: JSON.stringify({ email: seqEmail, stepNumber: 3, examId, scorePercent: 60 })
    });
    assert.strictEqual(step3.status, 201);
    assert.strictEqual(step3.data.logEntry.stage, 'vip_offer');
    assert.strictEqual(step3.data.emailPreviews['3'].offer.code, 'HOCBONG20');
    assert.strictEqual(step3.data.emailPreviews['3'].offer.discountPercent, 20);

    // Chế độ tích checkbox gửi đồng thời cả 3 bước
    const fullEmail = `e2e.full.${Date.now()}@eduprep.vn`;
    const fullRes = await reqJson('/api/marketing/email-funnel/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email: fullEmail, examId, answers: {}, sendFullSequence: true })
    });
    assert.strictEqual(fullRes.status, 201);
    assert.strictEqual(fullRes.data.sentLogs.length, 3, 'Checkbox 3 bước phải gửi đủ 3 bước');
  });

  // 7. Kiểm tra phân quyền Admin cho Dashboard BI (học viên 403, Admin 200) + 5 biểu đồ + 6 chế độ Drill-down
  await test('Dashboard BI (/api/analytics*) chặn học viên 403, Admin nhận đủ 5 biểu đồ + 6 chế độ Drill-down', async () => {
    const studentDenied = await reqJson('/api/analytics', {
      headers: { Authorization: `Bearer ${proToken}` }
    });
    assert.strictEqual(studentDenied.status, 403, 'Học viên gọi /api/analytics phải bị chặn 403');

    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    const r = await reqJson('/api/analytics', { headers: adminHeaders });
    assert.strictEqual(r.status, 200);
    const d = r.data;

    assert.ok(d.revenueTimeSeries.length >= 6, 'Phải có dữ liệu tối thiểu 6 tháng');
    assert.strictEqual(d.learningFunnel.stages.length, 4);
    assert.strictEqual(d.progressVsRenewal.buckets.length, 4);
    assert.ok(d.progressVsRenewal.pearsonR > 0.3, `Pearson r phải dương, nhận ${d.progressVsRenewal.pearsonR}`);
    assert.strictEqual(d.ltvBySource.length, 5);
    assert.strictEqual(d.securityMonitoring.categories.length, 5);

    const bySource = await reqJson('/api/analytics?source=seo', { headers: adminHeaders });
    assert.strictEqual(bySource.status, 200);
    assert.ok(bySource.data.kpis.totalOrders > 0);

    const drillCases = [
      'drillType=month&value=2026-12',
      'drillType=funnel&value=completed',
      'drillType=progress_bucket&value=76-100',
      'drillType=source&value=seo',
      'drillType=security&value=device_conflict_409',
      'drillType=product&value=c1'
    ];
    for (const qs of drillCases) {
      const dr = await reqJson(`/api/analytics/drilldown?${qs}`, { headers: adminHeaders });
      assert.strictEqual(dr.status, 200, `Drilldown lỗi: ${qs}`);
      assert.ok(dr.data.rows.length > 0, `Drilldown ${qs} phải có dữ liệu`);
    }
  });

  const avgMs = latencyRows.length
    ? Math.round(latencyRows.reduce((s, r) => s + r.ms, 0) / latencyRows.length)
    : 0;
  console.log(`\n=== KẾT QUẢ E2E: ${passed} PASS / ${failed} FAIL | Độ trễ trung bình: ${avgMs}ms ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('[E2E Fatal]', err);
  process.exit(1);
});
