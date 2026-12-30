/**
 * src/services/analytics.service.js — Tầng 3 (Service)
 * Tính toán toàn bộ chỉ số BI thời gian thực cho 5 biểu đồ tương tác,
 * Cross-filtering, Drill-down, hệ số tương quan Pearson và thống kê mô tả dữ liệu.
 */

const analyticsRepo = require('../repositories/analytics.repository');

const { SECURITY_GROUPS, SOURCE_LABELS, getSourceLabel } = analyticsRepo;

function round1(n) {
  return Math.round((Number(n) || 0) * 10) / 10;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function pct(part, total) {
  if (!total) return 0;
  return round1((part / total) * 100);
}

function computePearson(xs, ys) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  return den === 0 ? 0 : round2(num / den);
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-');
  return `T${m}/${y}`;
}

function getUserAvgProgress(userId, progressMap, courseMap) {
  const uProg = progressMap[userId];
  if (!uProg || typeof uProg !== 'object') return 0;
  const courseIds = Object.keys(uProg);
  if (!courseIds.length) return 0;

  let sumPct = 0;
  for (const cid of courseIds) {
    const done = Array.isArray(uProg[cid]) ? uProg[cid].length : 0;
    const course = courseMap.get(cid);
    const total = course && Array.isArray(course.lessons) && course.lessons.length ? course.lessons.length : 4;
    sumPct += Math.min(100, (done / total) * 100);
  }
  return Math.round(sumPct / courseIds.length);
}

function getProgressBucketKey(progressPct) {
  if (progressPct <= 25) return '0-25';
  if (progressPct <= 50) return '26-50';
  if (progressPct <= 75) return '51-75';
  return '76-100';
}

function isUserRenewed(user, paidOrdersOfUser) {
  if (user && user.hasRenewed === true) return true;
  if (!paidOrdersOfUser || paidOrdersOfUser.length === 0) return false;
  if (paidOrdersOfUser.some(o => o.isRenewal)) return true;
  return paidOrdersOfUser.length >= 2;
}

// ==================== 1. DASHBOARD OVERVIEW (5 BIỂU ĐỒ + KPI + INSIGHTS) ====================

function getDashboardData(filters = {}) {
  const { snapshot, filtered, normalizedFilters } = analyticsRepo.getFilteredData(filters);
  const { orders, students, eventLogs, securityLogs, certificates } = filtered;
  const { courseMap, progress, userMap } = snapshot;

  // --- Metadata cho bộ lọc động ---
  const allMonthKeys = Array.from(
    new Set(
      [
        ...snapshot.orders.map(o => String(o.createdAt || '').slice(0, 7)),
        ...snapshot.students.map(u => String(u.createdAt || '').slice(0, 7))
      ].filter(k => /^\d{4}-\d{2}$/.test(k))
    )
  ).sort();

  const availableCategories = Array.from(
    new Set(['Gói thành viên', ...snapshot.courses.map(c => c.category).filter(Boolean)])
  );

  const availableSources = Object.keys(SOURCE_LABELS).map(key => ({
    key,
    label: SOURCE_LABELS[key]
  }));

  const orderDates = snapshot.orders.map(o => String(o.createdAt || '').slice(0, 10)).filter(Boolean).sort();
  const dateBounds = {
    min: orderDates[0] || '2026-07-01',
    max: orderDates[orderDates.length - 1] || '2026-12-27'
  };

  // --- Tập hợp đơn hàng đã thanh toán ---
  const paidOrders = orders.filter(o => o.status === 'paid');
  const pendingOrders = orders.filter(o => o.status === 'pending');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled');

  const totalRevenue = paidOrders.reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const aov = paidOrders.length ? Math.round(totalRevenue / paidOrders.length) : 0;

  // Bản đồ đơn thanh toán theo học viên (dùng trong tập lọc)
  const paidOrdersByUser = new Map();
  for (const ord of paidOrders) {
    if (!paidOrdersByUser.has(ord.userId)) paidOrdersByUser.set(ord.userId, []);
    paidOrdersByUser.get(ord.userId).push(ord);
  }

  // Học viên liên quan đến bộ lọc (đăng ký trong kỳ HOẶC có đơn trong kỳ)
  const studentMapInScope = new Map(students.map(u => [u.id, u]));
  for (const ord of orders) {
    const u = userMap.get(ord.userId);
    if (u && u.role !== 'admin' && !studentMapInScope.has(u.id)) {
      studentMapInScope.set(u.id, u);
    }
  }
  const activeScopeStudents = Array.from(studentMapInScope.values());

  // ==================== BIỂU ĐỒ 1: TIME-SERIES DOANH THU & ĐƠN HÀNG 6 THÁNG ====================
  const activeMonthKeys = normalizedFilters.month
    ? [normalizedFilters.month]
    : allMonthKeys.filter(mk => {
        if (normalizedFilters.from && mk < normalizedFilters.from.slice(0, 7)) return false;
        if (normalizedFilters.to && mk > normalizedFilters.to.slice(0, 7)) return false;
        return true;
      });

  const monthsToPlot = activeMonthKeys.length ? activeMonthKeys : allMonthKeys;
  const revenueTimeSeries = monthsToPlot.map((mk, idx) => {
    const mOrders = orders.filter(o => String(o.createdAt).startsWith(mk));
    const mPaid = mOrders.filter(o => o.status === 'paid');
    const mCancelled = mOrders.filter(o => o.status === 'cancelled');
    const mPending = mOrders.filter(o => o.status === 'pending');
    const rev = mPaid.reduce((s, o) => s + (Number(o.amount) || 0), 0);
    const mNewUsers = students.filter(u => String(u.createdAt).startsWith(mk)).length;

    return {
      key: mk,
      label: formatMonthLabel(mk),
      revenue: rev,
      totalOrders: mOrders.length,
      paidOrders: mPaid.length,
      pendingOrders: mPending.length,
      cancelledOrders: mCancelled.length,
      aov: mPaid.length ? Math.round(rev / mPaid.length) : 0,
      newUsers: mNewUsers,
      growthPct: null,
      _idx: idx
    };
  });

  for (let i = 1; i < revenueTimeSeries.length; i++) {
    const prevRev = revenueTimeSeries[i - 1].revenue;
    revenueTimeSeries[i].growthPct =
      prevRev > 0 ? round1(((revenueTimeSeries[i].revenue - prevRev) / prevRev) * 100) : null;
  }

  // ==================== BIỂU ĐỒ 2: PHỄU HỌC TẬP & PHỄU SỰ KIỆN TMĐT ====================
  const eventTrialUsers = new Set(
    eventLogs
      .filter(e => e.userId && ['trial_start', 'video_play', 'mock_exam_start', 'mock_exam_submit'].includes(e.eventName))
      .map(e => e.userId)
  );
  const certUserIds = new Set(certificates.map(c => c.userId));
  const allCertUserIds = new Set(snapshot.certificates.map(c => c.userId));

  const registeredCount = activeScopeStudents.length;
  const trialStudents = activeScopeStudents.filter(
    u =>
      u.trialStarted ||
      paidOrdersByUser.has(u.id) ||
      eventTrialUsers.has(u.id) ||
      Boolean(progress[u.id] && Object.keys(progress[u.id]).length > 0)
  );
  const payingStudentsList = activeScopeStudents.filter(u => paidOrdersByUser.has(u.id));
  const completedStudents = payingStudentsList.filter(u => {
    if (certUserIds.has(u.id) || allCertUserIds.has(u.id)) return true;
    const uProg = progress[u.id] || {};
    return Object.entries(uProg).some(([cid, doneArr]) => {
      const c = courseMap.get(cid);
      return c && Array.isArray(c.lessons) && c.lessons.length > 0 && doneArr.length >= c.lessons.length;
    });
  });

  const rawFunnel = [
    { key: 'registered', stage: 'Đăng ký', count: registeredCount },
    { key: 'trial', stage: 'Học thử', count: Math.min(registeredCount, trialStudents.length) },
    { key: 'paid', stage: 'Mua gói / Khóa', count: Math.min(trialStudents.length, payingStudentsList.length) },
    { key: 'completed', stage: 'Hoàn thành khóa', count: Math.min(payingStudentsList.length, completedStudents.length) }
  ];

  const funnelStages = rawFunnel.map((item, idx) => {
    const prevCount = idx === 0 ? item.count : rawFunnel[idx - 1].count;
    const conversionFromPrev = idx === 0 ? 100 : pct(item.count, prevCount);
    return {
      ...item,
      pctOfTop: pct(item.count, rawFunnel[0].count),
      conversionFromPrev,
      dropOffRate: idx === 0 ? 0 : round1(100 - conversionFromPrev)
    };
  });

  // Phễu sự kiện TMĐT từ eventLogs
  const evtCountByName = {};
  const deviceCounts = { desktop: 0, mobile: 0, tablet: 0 };
  for (const e of eventLogs) {
    evtCountByName[e.eventName] = (evtCountByName[e.eventName] || 0) + 1;
    if (deviceCounts[e.deviceType] !== undefined) deviceCounts[e.deviceType]++;
  }
  const ecomOrder = [
    { key: 'page_view', stage: 'Xem trang (page_view)' },
    { key: 'product_view', stage: 'Xem khóa học (product_view)' },
    { key: 'add_to_cart', stage: 'Thêm giỏ hàng (add_to_cart)' },
    { key: 'begin_checkout', stage: 'Bắt đầu thanh toán (begin_checkout)' },
    { key: 'purchase', stage: 'Mua thành công (purchase)' }
  ];
  const ecomTop = Math.max(1, ...ecomOrder.map(s => evtCountByName[s.key] || 0));
  const ecommerceFunnel = ecomOrder.map(s => ({
    key: s.key,
    stage: s.stage,
    count: evtCountByName[s.key] || 0,
    pctOfTop: pct(evtCountByName[s.key] || 0, ecomTop)
  }));

  // ==================== BIỂU ĐỒ 3: TƯƠNG QUAN TIẾN ĐỘ HỌC & TỶ LỆ GIA HẠN ====================
  const bucketDefs = [
    { key: '0-25', label: '0 - 25%', min: 0, max: 25 },
    { key: '26-50', label: '26 - 50%', min: 26, max: 50 },
    { key: '51-75', label: '51 - 75%', min: 51, max: 75 },
    { key: '76-100', label: '76 - 100%', min: 76, max: 100 }
  ];
  const bucketAcc = {};
  for (const b of bucketDefs) {
    bucketAcc[b.key] = { ...b, users: 0, renewedUsers: 0, sumProgress: 0, sumRevenue: 0 };
  }

  const scatterPoints = [];
  const xsProgress = [];
  const ysRenewed = [];
  let totalRenewedUsers = 0;

  for (const u of payingStudentsList) {
    const uOrders = paidOrdersByUser.get(u.id) || [];
    const userSpent = uOrders.reduce((s, o) => s + (Number(o.amount) || 0), 0);
    const progPct = getUserAvgProgress(u.id, progress, courseMap);
    const renewed = isUserRenewed(u, uOrders);
    const bkKey = getProgressBucketKey(progPct);

    bucketAcc[bkKey].users += 1;
    bucketAcc[bkKey].sumProgress += progPct;
    bucketAcc[bkKey].sumRevenue += userSpent;
    if (renewed) {
      bucketAcc[bkKey].renewedUsers += 1;
      totalRenewedUsers += 1;
    }

    xsProgress.push(progPct);
    ysRenewed.push(renewed ? 100 : 0);

    scatterPoints.push({
      userId: u.id,
      userName: u.name,
      source: u.source || 'direct',
      sourceLabel: getSourceLabel(u.source || 'direct'),
      progressPct: progPct,
      renewed,
      totalSpent: userSpent,
      ordersCount: uOrders.length,
      bucket: bkKey
    });
  }

  const progressBuckets = bucketDefs.map(b => {
    const acc = bucketAcc[b.key];
    return {
      key: b.key,
      bucket: b.label,
      users: acc.users,
      renewedUsers: acc.renewedUsers,
      renewalRate: pct(acc.renewedUsers, acc.users),
      avgProgress: acc.users ? round1(acc.sumProgress / acc.users) : 0,
      avgRevenue: acc.users ? Math.round(acc.sumRevenue / acc.users) : 0
    };
  });

  const pearsonR = computePearson(xsProgress, ysRenewed);
  const bucketPearsonR = computePearson(
    progressBuckets.filter(b => b.users > 0).map(b => b.avgProgress),
    progressBuckets.filter(b => b.users > 0).map(b => b.renewalRate)
  );

  // ==================== BIỂU ĐỒ 4: PHÂN TÍCH NGUỒN HỌC VIÊN MANG LẠI LTV CAO NHẤT ====================
  const sourceStatsMap = {};
  for (const key of Object.keys(SOURCE_LABELS)) {
    sourceStatsMap[key] = {
      source: key,
      sourceLabel: SOURCE_LABELS[key],
      students: 0,
      payingStudents: 0,
      renewedStudents: 0,
      paidOrders: 0,
      totalRevenue: 0
    };
  }

  for (const u of activeScopeStudents) {
    const src = SOURCE_LABELS[u.source] ? u.source : 'direct';
    const st = sourceStatsMap[src];
    st.students += 1;
    const uOrders = paidOrdersByUser.get(u.id) || [];
    if (uOrders.length > 0) {
      st.payingStudents += 1;
      st.paidOrders += uOrders.length;
      st.totalRevenue += uOrders.reduce((s, o) => s + (Number(o.amount) || 0), 0);
      if (isUserRenewed(u, uOrders)) st.renewedStudents += 1;
    }
  }

  const ltvBySource = Object.values(sourceStatsMap)
    .map(st => ({
      ...st,
      payingRate: pct(st.payingStudents, st.students),
      avgLtv: st.payingStudents ? Math.round(st.totalRevenue / st.payingStudents) : 0,
      avgLtvAll: st.students ? Math.round(st.totalRevenue / st.students) : 0,
      avgOrdersPerPayingUser: st.payingStudents ? round2(st.paidOrders / st.payingStudents) : 0,
      renewalRate: pct(st.renewedStudents, st.payingStudents)
    }))
    .sort((a, b) => b.avgLtv - a.avgLtv);

  // ==================== BIỂU ĐỒ 5: GIÁM SÁT AN TOÀN VẬN HÀNH ====================
  const secGroupCounts = {};
  for (const g of Object.values(SECURITY_GROUPS)) {
    secGroupCounts[g.key] = {
      key: g.key,
      label: g.label,
      shortLabel: g.shortLabel,
      count: 0,
      high: 0,
      medium: 0,
      low: 0
    };
  }

  const bySeverity = { high: 0, medium: 0, low: 0 };
  for (const log of securityLogs) {
    const grp = secGroupCounts[log.group] || secGroupCounts.auth_anomaly;
    grp.count += 1;
    if (log.severity === 'high') {
      grp.high += 1;
      bySeverity.high += 1;
    } else if (log.severity === 'medium') {
      grp.medium += 1;
      bySeverity.medium += 1;
    } else {
      grp.low += 1;
      bySeverity.low += 1;
    }
  }

  const securityCategories = Object.values(secGroupCounts);

  const securityMonthlyTrend = monthsToPlot.map(mk => {
    const mLogs = securityLogs.filter(l => String(l.createdAt).startsWith(mk));
    const row = { key: mk, label: formatMonthLabel(mk), total: mLogs.length };
    for (const gKey of Object.keys(SECURITY_GROUPS)) {
      row[gKey] = mLogs.filter(l => l.group === gKey).length;
    }
    return row;
  });

  const paymentViolationCount = secGroupCounts.payment_error.count;
  const abnormalCancelCount = securityLogs.filter(l => l.type === 'ABNORMAL_ORDER_CANCELLATION').length;
  const paymentErrorRate = pct(paymentViolationCount, orders.length + paymentViolationCount);
  const cancelRate = pct(cancelledOrders.length, orders.length);

  const recentSecurityLogs = [...securityLogs]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 25);

  // ==================== TOP SẢN PHẨM BÁN CHẠY ====================
  const prodAgg = new Map();
  for (const ord of paidOrders) {
    const key = ord.itemId;
    if (!prodAgg.has(key)) {
      prodAgg.set(key, {
        itemId: ord.itemId,
        itemName: ord.itemName,
        category: ord.category,
        productType: ord.productType,
        orders: 0,
        revenue: 0
      });
    }
    const p = prodAgg.get(key);
    p.orders += 1;
    p.revenue += Number(ord.amount) || 0;
  }
  const topProducts = Array.from(prodAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // ==================== KPI TỔNG HỢP & AUTO-INSIGHTS ====================
  const lastMonth = revenueTimeSeries[revenueTimeSeries.length - 1] || null;
  const prevMonth = revenueTimeSeries.length >= 2 ? revenueTimeSeries[revenueTimeSeries.length - 2] : null;
  const revenueGrowthMoM =
    lastMonth && prevMonth && prevMonth.revenue > 0
      ? round1(((lastMonth.revenue - prevMonth.revenue) / prevMonth.revenue) * 100)
      : null;
  const ordersGrowthMoM =
    lastMonth && prevMonth && prevMonth.totalOrders > 0
      ? round1(((lastMonth.totalOrders - prevMonth.totalOrders) / prevMonth.totalOrders) * 100)
      : null;

  const avgRenewalRate = pct(totalRenewedUsers, payingStudentsList.length);
  const completionRate = pct(completedStudents.length, payingStudentsList.length);

  const topLtvChannel = ltvBySource.find(s => s.payingStudents > 0) || ltvBySource[0];
  const lowLtvChannel = [...ltvBySource].reverse().find(s => s.payingStudents > 0);
  const highBucket = progressBuckets[3];
  const lowBucket = progressBuckets[0];
  const topSecGroup = [...securityCategories].sort((a, b) => b.count - a.count)[0];

  const insights = [];
  if (revenueTimeSeries.length >= 2 && revenueTimeSeries[0].revenue > 0) {
    const first = revenueTimeSeries[0];
    const last = revenueTimeSeries[revenueTimeSeries.length - 1];
    const spanGrowth = round1(((last.revenue - first.revenue) / first.revenue) * 100);
    insights.push({
      tag: 'Doanh thu',
      tone: 'success',
      text: `Doanh thu tăng ${spanGrowth >= 0 ? '+' : ''}${spanGrowth}% từ ${first.label} đến ${last.label}, đạt đỉnh ${last.revenue.toLocaleString('vi-VN')} đ với ${last.paidOrders} đơn thanh toán thành công.`
    });
  }
  if (topLtvChannel && lowLtvChannel && lowLtvChannel.avgLtv > 0) {
    const ratio = round1(topLtvChannel.avgLtv / lowLtvChannel.avgLtv);
    insights.push({
      tag: 'Kênh LTV',
      tone: 'info',
      text: `Kênh ${topLtvChannel.sourceLabel} dẫn đầu về giá trị vòng đời với LTV trung bình ${topLtvChannel.avgLtv.toLocaleString('vi-VN')} đ/học viên trả phí (gấp ${ratio} lần kênh ${lowLtvChannel.sourceLabel}).`
    });
  }
  if (highBucket && lowBucket) {
    insights.push({
      tag: 'Giữ chân',
      tone: 'orange',
      text: `Học viên hoàn thành trên 75% tiến độ có tỷ lệ gia hạn đạt ${highBucket.renewalRate}% so với chỉ ${lowBucket.renewalRate}% ở nhóm 0–25% (hệ số tương quan Pearson r = ${pearsonR}).`
    });
  }
  if (funnelStages.length === 4) {
    insights.push({
      tag: 'Phễu học tập',
      tone: 'primary',
      text: `Tỷ lệ chuyển đổi từ Học thử sang Mua gói đạt ${funnelStages[2].conversionFromPrev}%, và ${funnelStages[3].conversionFromPrev}% học viên mua gói đã hoàn thành khóa nhận chứng chỉ QR.`
    });
  }
  if (topSecGroup) {
    insights.push({
      tag: 'An toàn vận hành',
      tone: 'danger',
      text: `Ghi nhận ${securityLogs.length} sự kiện an ninh (${bySeverity.high} mức cao); nhóm cao nhất là "${topSecGroup.label}" (${topSecGroup.count} vụ), tỷ lệ lỗi toàn vẹn thanh toán ở mức ${paymentErrorRate}%.`
    });
  }

  return {
    meta: {
      availableMonths: allMonthKeys.map(k => ({ key: k, label: formatMonthLabel(k) })),
      availableCategories,
      availableSources,
      availableDevices: ['desktop', 'mobile', 'tablet'],
      dateBounds,
      appliedFilters: normalizedFilters,
      datasetCounts: {
        totalProducts: snapshot.courses.length,
        totalUsers: snapshot.users.length,
        totalOrdersAll: snapshot.orders.length,
        totalEventsAll: snapshot.eventLogs.length,
        totalSecurityLogsAll: snapshot.securityLogs.length,
        filteredOrders: orders.length,
        filteredEvents: eventLogs.length,
        filteredSecurityLogs: securityLogs.length
      },
      generatedAt: new Date().toISOString()
    },
    kpis: {
      totalRevenue,
      totalOrders: orders.length,
      paidOrders: paidOrders.length,
      pendingOrders: pendingOrders.length,
      cancelledOrders: cancelledOrders.length,
      paymentSuccessRate: pct(paidOrders.length, orders.length),
      cancelRate,
      aov,
      totalStudents: registeredCount,
      payingStudents: payingStudentsList.length,
      certificatesIssued: certificates.length,
      completionRate,
      avgRenewalRate,
      totalSecurityIncidents: securityLogs.length,
      highSeverityIncidents: bySeverity.high,
      paymentErrorRate,
      revenueGrowthMoM,
      ordersGrowthMoM
    },
    revenueTimeSeries,
    learningFunnel: {
      stages: funnelStages,
      ecommerceFunnel,
      deviceBreakdown: [
        { device: 'desktop', label: 'Desktop', count: deviceCounts.desktop, pct: pct(deviceCounts.desktop, eventLogs.length) },
        { device: 'mobile', label: 'Mobile', count: deviceCounts.mobile, pct: pct(deviceCounts.mobile, eventLogs.length) },
        { device: 'tablet', label: 'Tablet', count: deviceCounts.tablet, pct: pct(deviceCounts.tablet, eventLogs.length) }
      ]
    },
    progressVsRenewal: {
      buckets: progressBuckets,
      scatterPoints,
      pearsonR,
      bucketPearsonR
    },
    ltvBySource,
    securityMonitoring: {
      categories: securityCategories,
      monthlyTrend: securityMonthlyTrend,
      bySeverity,
      rates: {
        paymentErrorRate,
        cancelRate,
        abnormalCancelCount,
        totalIncidents: securityLogs.length,
        highRatio: pct(bySeverity.high, securityLogs.length)
      },
      recentLogs: recentSecurityLogs
    },
    topProducts,
    insights
  };
}

// ==================== 2. DRILL-DOWN CHI TIẾT ĐƠN HÀNG / HỌC VIÊN / SỰ CỐ ====================

function getDrilldownData({ drillType = 'month', value = '', limit = 60, ...filters } = {}) {
  const { snapshot, filtered } = analyticsRepo.getFilteredData(filters);
  const { orders, students, securityLogs, certificates } = filtered;
  const { courseMap, progress, userMap } = snapshot;
  const maxRows = Math.min(200, Math.max(5, Number(limit) || 60));

  const paidOrdersByUser = new Map();
  for (const ord of orders) {
    if (ord.status !== 'paid') continue;
    if (!paidOrdersByUser.has(ord.userId)) paidOrdersByUser.set(ord.userId, []);
    paidOrdersByUser.get(ord.userId).push(ord);
  }

  if (drillType === 'month') {
    const matched = orders
      .filter(o => !value || String(o.createdAt).startsWith(value))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      drillType,
      value,
      title: value ? `Chi tiết đơn hàng tháng ${formatMonthLabel(value)}` : 'Danh sách đơn hàng trong kỳ lọc',
      subtitle: `${matched.length} đơn hàng • Thực thu: ${matched
        .filter(o => o.status === 'paid')
        .reduce((s, o) => s + o.amount, 0)
        .toLocaleString('vi-VN')} đ`,
      columns: ['Mã đơn', 'Học viên', 'Sản phẩm / Gói', 'Danh mục', 'Kênh UTM', 'Số tiền', 'Trạng thái', 'Ngày tạo'],
      rows: matched.slice(0, maxRows).map(o => ({
        id: o.id,
        userName: o.userName,
        itemName: o.itemName,
        category: o.category,
        utmSource: getSourceLabel(o.utmSource),
        amount: o.amount,
        status: o.status,
        createdAt: o.createdAt
      })),
      total: matched.length
    };
  }

  if (drillType === 'source') {
    const matched = orders
      .filter(o => !value || o.utmSource === value)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      drillType,
      value,
      title: `Chi tiết đơn hàng nguồn: ${getSourceLabel(value)}`,
      subtitle: `${matched.length} đơn hàng • Thực thu: ${matched
        .filter(o => o.status === 'paid')
        .reduce((s, o) => s + o.amount, 0)
        .toLocaleString('vi-VN')} đ`,
      columns: ['Mã đơn', 'Học viên', 'Sản phẩm / Gói', 'Danh mục', 'CTV / Ref', 'Số tiền', 'Trạng thái', 'Ngày tạo'],
      rows: matched.slice(0, maxRows).map(o => ({
        id: o.id,
        userName: o.userName,
        itemName: o.itemName,
        category: o.category,
        refCode: o.refCode || '—',
        amount: o.amount,
        status: o.status,
        createdAt: o.createdAt
      })),
      total: matched.length
    };
  }

  if (drillType === 'product') {
    const matched = orders
      .filter(o => !value || o.itemId === value)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const first = matched[0];
    return {
      drillType,
      value,
      title: `Chi tiết giao dịch: ${first ? first.itemName : value}`,
      subtitle: `${matched.length} đơn hàng • Thực thu: ${matched
        .filter(o => o.status === 'paid')
        .reduce((s, o) => s + o.amount, 0)
        .toLocaleString('vi-VN')} đ`,
      columns: ['Mã đơn', 'Học viên', 'Email', 'Kênh UTM', 'Số tiền', 'Trạng thái', 'Ngày tạo'],
      rows: matched.slice(0, maxRows).map(o => ({
        id: o.id,
        userName: o.userName,
        userEmail: o.userEmail,
        utmSource: getSourceLabel(o.utmSource),
        amount: o.amount,
        status: o.status,
        createdAt: o.createdAt
      })),
      total: matched.length
    };
  }

  if (drillType === 'security') {
    const grp = SECURITY_GROUPS[value];
    const matched = securityLogs
      .filter(l => !value || l.group === value || l.type === value)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      drillType,
      value,
      title: grp ? `Nhật ký an ninh: ${grp.label}` : 'Nhật ký An toàn Vận hành',
      subtitle: `${matched.length} sự kiện an ninh (${matched.filter(l => l.severity === 'high').length} mức High)`,
      columns: ['Mã Log', 'Loại sự kiện', 'Mức độ', 'Tài khoản / Email', 'IP', 'Endpoint', 'Chi tiết', 'Thời gian'],
      rows: matched.slice(0, maxRows).map(l => ({
        id: l.id,
        type: l.type,
        severity: l.severity,
        email: l.email || l.userName,
        ip: l.ip,
        path: l.path,
        detail: l.detail,
        createdAt: l.createdAt
      })),
      total: matched.length
    };
  }

  if (drillType === 'progress_bucket') {
    const payingUsers = [];
    for (const [uid, uOrders] of paidOrdersByUser.entries()) {
      const u = userMap.get(uid);
      if (!u || u.role === 'admin') continue;
      const progPct = getUserAvgProgress(u.id, progress, courseMap);
      const bk = getProgressBucketKey(progPct);
      if (value && bk !== value) continue;
      payingUsers.push({
        id: u.id,
        userName: u.name,
        email: u.email,
        source: getSourceLabel(u.source || 'direct'),
        progressPct: `${progPct}%`,
        renewed: isUserRenewed(u, uOrders) ? 'Đã gia hạn' : 'Chưa gia hạn',
        ordersCount: uOrders.length,
        totalSpent: uOrders.reduce((s, o) => s + o.amount, 0)
      });
    }
    payingUsers.sort((a, b) => b.totalSpent - a.totalSpent);

    return {
      drillType,
      value,
      title: `Học viên nhóm tiến độ học ${value}%`,
      subtitle: `${payingUsers.length} học viên trả phí trong nhóm tiến độ ${value}%`,
      columns: ['ID', 'Học viên', 'Email', 'Nguồn UTM', 'Tiến độ TB', 'Gia hạn', 'Số đơn', 'Tổng chi tiêu'],
      rows: payingUsers.slice(0, maxRows),
      total: payingUsers.length
    };
  }

  // drillType === 'funnel'
  const certUserIds = new Set([...certificates.map(c => c.userId), ...snapshot.certificates.map(c => c.userId)]);
  const stageLabels = {
    registered: 'Tầng 1: Học viên đã đăng ký',
    trial: 'Tầng 2: Học viên đã học thử',
    paid: 'Tầng 3: Học viên đã mua gói / khóa học',
    completed: 'Tầng 4: Học viên hoàn thành khóa & nhận chứng chỉ QR'
  };

  const scopeMap = new Map(students.map(u => [u.id, u]));
  for (const ord of orders) {
    const u = userMap.get(ord.userId);
    if (u && u.role !== 'admin' && !scopeMap.has(u.id)) scopeMap.set(u.id, u);
  }
  const allScope = Array.from(scopeMap.values());

  let matchedStudents = allScope;
  if (value === 'trial') {
    matchedStudents = allScope.filter(u => u.trialStarted || paidOrdersByUser.has(u.id));
  } else if (value === 'paid') {
    matchedStudents = allScope.filter(u => paidOrdersByUser.has(u.id));
  } else if (value === 'completed') {
    matchedStudents = allScope.filter(u => paidOrdersByUser.has(u.id) && certUserIds.has(u.id));
  }

  const rows = matchedStudents.slice(0, maxRows).map(u => {
    const uOrders = paidOrdersByUser.get(u.id) || [];
    return {
      id: u.id,
      userName: u.name,
      email: u.email,
      source: getSourceLabel(u.source || 'direct'),
      membership: u.membership === 'yearly' ? 'Pro Năm' : u.membership === 'monthly' ? 'Pro Tháng' : 'Mua lẻ / Free',
      progressPct: `${getUserAvgProgress(u.id, progress, courseMap)}%`,
      totalSpent: uOrders.reduce((s, o) => s + o.amount, 0),
      createdAt: u.createdAt
    };
  });

  return {
    drillType: 'funnel',
    value,
    title: stageLabels[value] || 'Chi tiết học viên trong phễu học tập',
    subtitle: `${matchedStudents.length} học viên thỏa mãn điều kiện bộ lọc`,
    columns: ['ID', 'Học viên', 'Email', 'Nguồn UTM', 'Gói hiện tại', 'Tiến độ TB', 'Tổng chi tiêu', 'Ngày đăng ký'],
    rows,
    total: matchedStudents.length
  };
}

// ==================== 3. THỐNG KÊ MÔ TẢ BỘ DỮ LIỆU 6 THÁNG (PHỤC VỤ MỤC 2.3 BÁO CÁO) ====================

function getDatasetSummary() {
  const s = analyticsRepo.getSnapshot();
  const prices = s.courses.map(c => c.price).sort((a, b) => a - b);
  const paidAmounts = s.orders.filter(o => o.status === 'paid').map(o => o.amount).sort((a, b) => a - b);

  const byCategory = {};
  for (const c of s.courses) {
    if (!byCategory[c.category]) byCategory[c.category] = { courses: 0, documents: 0, total: 0 };
    byCategory[c.category].total += 1;
    if (c.productType === 'document') byCategory[c.category].documents += 1;
    else byCategory[c.category].courses += 1;
  }

  return {
    period: '2026-07 đến 2026-12 (6 tháng)',
    collections: {
      users: s.users.length,
      students: s.students.length,
      memberships: s.memberships.length,
      coursesAndDocs: s.courses.length,
      courseItems: s.courses.filter(c => c.productType !== 'document').length,
      documentItems: s.courses.filter(c => c.productType === 'document').length,
      orders: s.orders.length,
      paidOrders: s.orders.filter(o => o.status === 'paid').length,
      pendingOrders: s.orders.filter(o => o.status === 'pending').length,
      cancelledOrders: s.orders.filter(o => o.status === 'cancelled').length,
      certificates: s.certificates.length,
      affiliates: s.affiliates.length,
      mockExams: s.mockExams.length,
      emailFunnelLogs: s.emailFunnelLogs.length,
      eventLogs: s.eventLogs.length,
      securityLogs: s.securityLogs.length
    },
    productPriceStats: {
      min: prices[0] || 0,
      max: prices[prices.length - 1] || 0,
      avg: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0
    },
    paidOrderStats: {
      totalRevenue: paidAmounts.reduce((a, b) => a + b, 0),
      min: paidAmounts[0] || 0,
      max: paidAmounts[paidAmounts.length - 1] || 0,
      avg: paidAmounts.length ? Math.round(paidAmounts.reduce((a, b) => a + b, 0) / paidAmounts.length) : 0
    },
    byCategory
  };
}

module.exports = {
  getDashboardData,
  getDrilldownData,
  getDatasetSummary
};
