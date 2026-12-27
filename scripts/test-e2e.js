/**
 * scripts/test-e2e.js — Kiểm thử End-to-End (Thành viên 3)
 *
 * Kiểm tra toàn diện:
 *  1. Quy chuẩn bộ dữ liệu 6 tháng trong data/db.json (60-80 SP, 350-500 đơn, 1000+ eventLogs, 150+ securityLogs)
 *  2. Tương thích 100% với các API lõi của Thành viên 1 (Health, Login scrypt+JWT, Courses, Verify QR)
 *  3. Toàn bộ API Dashboard BI 4 tầng (/api/analytics, bộ lọc động, /api/analytics/drilldown, /api/analytics/summary)
 *  4. Kịch bản E2E thời gian thực: tạo đơn mới -> xác nhận VietQR -> giả mạo Signed URL (403)
 *     -> xác minh Dashboard BI tự động cập nhật doanh thu, đơn hàng, eventLogs & securityLogs!
 *
 * Chạy: node scripts/test-e2e.js (khi server đang chạy tại http://localhost:3000)
 */

const assert = require('assert');
const { runSeed } = require('./seed');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error(`         -> ${err.message}`);
  }
}

async function reqJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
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
  return { status: res.status, data: json };
}

async function main() {
  console.log(`\n=== KIỂM THỬ END-TO-END — THÀNH VIÊN 3 (${BASE_URL}) ===\n`);

  // 1. Kiểm tra API Health & trang Dashboard tĩnh
  await test('GET /api/health trả 200 OK', async () => {
    const r = await reqJson('/api/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.status, 'ok');
  });

  await test('GET /dashboard.html và /js/dashboard.js phục vụ 200 OK', async () => {
    const html = await fetch(`${BASE_URL}/dashboard.html`);
    assert.strictEqual(html.status, 200);
    const body = await html.text();
    assert.ok(body.includes('chartRevenueTimeSeries'), 'Thiếu container Biểu đồ 1');
    assert.ok(body.includes('chartSecurityOps'), 'Thiếu container Biểu đồ 5');

    const js = await fetch(`${BASE_URL}/js/dashboard.js`);
    assert.strictEqual(js.status, 200);
  });

  // 2. Kiểm tra quy mô bộ dữ liệu chuẩn 6 tháng qua /api/analytics/summary
  await test('GET /api/analytics/summary đạt toàn bộ ngưỡng dữ liệu chuẩn 6 tháng', async () => {
    const r = await reqJson('/api/analytics/summary');
    assert.strictEqual(r.status, 200);
    const c = r.data.collections;
    assert.ok(c.coursesAndDocs >= 60 && c.coursesAndDocs <= 80, `Sản phẩm phải 60-80, hiện có ${c.coursesAndDocs}`);
    assert.ok(c.orders >= 350 && c.orders <= 500, `Đơn hàng phải 350-500, hiện có ${c.orders}`);
    assert.ok(c.eventLogs >= 1000, `eventLogs phải >= 1000, hiện có ${c.eventLogs}`);
    assert.ok(c.securityLogs >= 150, `securityLogs phải >= 150, hiện có ${c.securityLogs}`);
    assert.ok(Object.keys(r.data.byCategory).length >= 5, 'Phải có ít nhất 5 danh mục sản phẩm');
  });

  // 3. Kiểm tra tương thích ngược với các API Thành viên 1
  let studentToken = '';
  let adminToken = '';

  await test('Tài khoản mẫu gốc an@eduprep.vn & admin@eduprep.vn đăng nhập JWT thành công', async () => {
    const r1 = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'an@eduprep.vn', password: '123456' })
    });
    assert.strictEqual(r1.status, 200);
    assert.ok(r1.data.token);
    studentToken = r1.data.token;

    const r2 = await reqJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@eduprep.vn', password: '123456' })
    });
    assert.strictEqual(r2.status, 200);
    assert.strictEqual(r2.data.user.role, 'admin');
    adminToken = r2.data.token;
  });

  await test('Chứng chỉ gốc CERT-2026-8801 & 72 khóa học hoạt động bình thường', async () => {
    const cert = await reqJson('/api/certificates/verify?code=CERT-2026-8801');
    assert.strictEqual(cert.status, 200);
    assert.strictEqual(cert.data.valid, true);

    const courses = await reqJson('/api/courses');
    assert.strictEqual(courses.status, 200);
    assert.strictEqual(courses.data.courses.length, 72);
  });

  // 4. Kiểm tra toàn bộ 5 biểu đồ trong GET /api/analytics
  let baseline = null;

  await test('GET /api/analytics trả đủ 5 biểu đồ tương tác với xu hướng & tương quan chuẩn', async () => {
    const r = await reqJson('/api/analytics');
    assert.strictEqual(r.status, 200);
    const d = r.data;
    baseline = d;

    // Chart 1: 6 tháng có xu hướng tăng trưởng rõ
    assert.strictEqual(d.revenueTimeSeries.length, 6, 'Phải có đúng 6 tháng');
    assert.ok(
      d.revenueTimeSeries[5].revenue > d.revenueTimeSeries[0].revenue,
      'Doanh thu tháng cuối phải cao hơn tháng đầu'
    );

    // Chart 2: 4 bước phễu giảm dần hợp lý
    assert.strictEqual(d.learningFunnel.stages.length, 4);
    const [s0, s1, s2, s3] = d.learningFunnel.stages;
    assert.ok(s0.count >= s1.count && s1.count >= s2.count && s2.count >= s3.count && s3.count > 0);

    // Chart 3: 4 nhóm tiến độ & tương quan dương (nhóm 76-100% > nhóm 0-25%)
    assert.strictEqual(d.progressVsRenewal.buckets.length, 4);
    assert.ok(
      d.progressVsRenewal.buckets[3].renewalRate > d.progressVsRenewal.buckets[0].renewalRate,
      'Tỷ lệ gia hạn nhóm 76-100% phải cao hơn 0-25%'
    );
    assert.ok(d.progressVsRenewal.pearsonR > 0.3, `Pearson r phải dương rõ rệt, nhận ${d.progressVsRenewal.pearsonR}`);

    // Chart 4: 5 nguồn LTV sắp xếp giảm dần
    assert.strictEqual(d.ltvBySource.length, 5);
    assert.ok(d.ltvBySource[0].avgLtv >= d.ltvBySource[4].avgLtv);

    // Chart 5: 5 nhóm An toàn vận hành đều có dữ liệu
    assert.strictEqual(d.securityMonitoring.categories.length, 5);
    for (const cat of d.securityMonitoring.categories) {
      assert.ok(cat.count > 0, `Nhóm an ninh ${cat.key} phải có dữ liệu > 0`);
    }
  });

  // 5. Kiểm tra Bộ lọc động & Cross-filtering
  await test('Bộ lọc động theo tháng, danh mục, nguồn UTM và thiết bị hoạt động chính xác', async () => {
    const byMonth = await reqJson('/api/analytics?month=2026-12');
    assert.strictEqual(byMonth.status, 200);
    assert.strictEqual(byMonth.data.revenueTimeSeries.length, 1);
    assert.strictEqual(byMonth.data.revenueTimeSeries[0].key, '2026-12');
    assert.ok(byMonth.data.kpis.totalRevenue < baseline.kpis.totalRevenue);

    const bySource = await reqJson('/api/analytics?source=seo');
    assert.strictEqual(bySource.status, 200);
    assert.ok(bySource.data.kpis.totalOrders > 0 && bySource.data.kpis.totalOrders < baseline.kpis.totalOrders);

    const byCat = await reqJson('/api/analytics?category=' + encodeURIComponent('Ngoại ngữ'));
    assert.strictEqual(byCat.status, 200);
    assert.ok(byCat.data.kpis.paidOrders > 0);

    const byRange = await reqJson('/api/analytics?from=2026-09-01&to=2026-11-30&deviceType=mobile');
    assert.strictEqual(byRange.status, 200);
    assert.strictEqual(byRange.data.revenueTimeSeries.length, 3);
  });

  // 6. Kiểm tra toàn bộ 6 chế độ Drill-down
  await test('GET /api/analytics/drilldown hoạt động cho cả 6 loại (month, funnel, progress_bucket, source, security, product)', async () => {
    const cases = [
      'drillType=month&value=2026-12',
      'drillType=funnel&value=completed',
      'drillType=progress_bucket&value=76-100',
      'drillType=source&value=seo',
      'drillType=security&value=device_conflict_409',
      'drillType=product&value=c1'
    ];
    for (const qs of cases) {
      const r = await reqJson(`/api/analytics/drilldown?${qs}`);
      assert.strictEqual(r.status, 200, `Failed for ${qs}`);
      assert.ok(r.data.rows.length > 0, `Drilldown ${qs} phải trả ít nhất 1 dòng`);
      assert.ok(r.data.columns.length > 0);
    }
  });

  // 7. Kịch bản E2E thời gian thực: phát sinh đơn mới + sự cố 403 -> Dashboard tự cập nhật!
  await test('E2E Real-time: Tạo đơn + xác nhận VietQR + giả mạo Signed URL (403) làm Dashboard cập nhật ngay', async () => {
    // Tạo đơn mua khóa c2 bởi an@eduprep.vn
    const created = await reqJson('/api/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ type: 'course', itemId: 'c2', utmSource: 'seo' })
    });
    assert.strictEqual(created.status, 201);
    const newOrderId = created.data.order.id;

    // Xác nhận thanh toán VietQR -> tăng paidOrders, totalRevenue, eventLogs (purchase)
    const confirmed = await reqJson(`/api/orders/${newOrderId}/confirm`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.strictEqual(confirmed.status, 200);

    // Giả mạo chữ ký Signed URL -> 403 + tự động ghi SIGNED_URL_TAMPERED vào securityLogs
    const futureExp = Date.now() + 60000;
    const tampered = await reqJson(
      `/api/video/stream?userId=u1&courseId=c1&lessonId=l1&deviceId=DEV-E2E&expires=${futureExp}&sig=fake_tampered_sig`
    );
    assert.strictEqual(tampered.status, 403);

    // Gọi lại GET /api/analytics -> xác minh số liệu tăng đúng theo giao dịch vừa phát sinh
    const after = await reqJson('/api/analytics');
    assert.strictEqual(after.status, 200);
    assert.strictEqual(after.data.kpis.paidOrders, baseline.kpis.paidOrders + 1);
    assert.strictEqual(after.data.kpis.totalRevenue, baseline.kpis.totalRevenue + 890000);
    assert.ok(
      after.data.meta.datasetCounts.totalEventsAll >= baseline.meta.datasetCounts.totalEventsAll + 2,
      'eventLogs phải tăng ít nhất +2 (begin_checkout & purchase)'
    );

    const before403 = baseline.securityMonitoring.categories.find(c => c.key === 'signed_url_403').count;
    const after403 = after.data.securityMonitoring.categories.find(c => c.key === 'signed_url_403').count;
    assert.strictEqual(after403, before403 + 1, 'Nhóm Signed URL 403 phải tăng đúng +1');
  });

  // Khôi phục lại trạng thái seed chuẩn sau test E2E để data/db.json luôn sạch sẽ
  console.log('\n-> Đang khôi phục data/db.json về trạng thái seed chuẩn...');
  runSeed();

  console.log(`\n=== KẾT QUẢ E2E: ${passed} PASS / ${failed} FAIL ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('[E2E Fatal]', err);
  process.exit(1);
});
