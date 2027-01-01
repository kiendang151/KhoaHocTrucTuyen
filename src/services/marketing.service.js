const marketingRepo = require('../repositories/marketing.repository');
const securityRepo = require('../repositories/security.repository');
const { AppError } = require('../utils/http');

// Bộ nhớ đệm theo dõi tần suất click Affiliate theo (IP + refCode) trong cửa sổ 60 giây để phát hiện Click ảo / Traffic bẩn
const recentAffiliateClicks = new Map();
const CLICK_WINDOW_MS = 60 * 1000;
const BOT_UA_PATTERN = /(bot|crawler|spider|scrapy|curl|wget|python-requests|httpclient|headless|phantom|selenium|puppeteer)/i;

function cleanText(val) {
  return String(val || '')
    .replace(/[<>]/g, '')
    .trim();
}

function inferExamCategory(exam) {
  return (exam && exam.category) || 'IELTS Placement Test';
}

function inferExamKeyword(exam) {
  return (exam && exam.targetKeyword) || 'IELTS';
}

// ==================== DỊCH VỤ XẾP BAND & GỢI Ý KHÓA HỌC IELTS THEO ĐIỂM THI THỬ ====================

function buildSmartRecommendations(exam, scorePercent) {
  const { courses, memberships } = marketingRepo.findAllCoursesAndMemberships();

  let levelTier = 'foundation';
  let estimatedBand = '0 → 3.0 (Mất gốc)';
  let primaryCourseIds = ['c1', 'c2', 'c3'];
  let assessmentSummary = '';
  let studyStrategy = '';

  if (scorePercent <= 25) {
    levelTier = 'c1_foundation';
    estimatedBand = '0 → 3.0 (Mất gốc)';
    primaryCourseIds = ['c1', 'c2', 'c3'];
    assessmentSummary = `Trình độ ước lượng: ${estimatedBand} — Cần xây lại gốc Phát âm IPA, 6 thì cơ bản & Từ vựng nền`;
    studyStrategy =
      'Bạn nên bắt đầu từ Khóa IELTS Mất Gốc (được học thử miễn phí 2 bài đầu) để lấy lại nền tảng chắc chắn trước khi chuyển sang luyện đề 4 kỹ năng.';
  } else if (scorePercent <= 45) {
    levelTier = 'c2_starter';
    estimatedBand = '3.0 → 4.0 (Khởi động)';
    primaryCourseIds = ['c2', 'c1', 'c3'];
    assessmentSummary = `Trình độ ước lượng: ${estimatedBand} — Sẵn sàng làm quen chuẩn cấu trúc 4 kỹ năng IELTS`;
    studyStrategy =
      'Bạn đã có nền tảng cơ bản. Hãy bắt đầu với Khóa IELTS 4.0 (miễn phí học thử 2 bài đầu) để nắm chắc dạng bài Listening/Reading cơ bản và Speaking Part 1.';
  } else if (scorePercent <= 65) {
    levelTier = 'c3_intermediate';
    estimatedBand = '4.5 → 5.5 (Tiền trung cấp)';
    primaryCourseIds = ['c3', 'c2', 'c4'];
    assessmentSummary = `Trình độ ước lượng: ${estimatedBand} — Giai đoạn vàng tăng tốc bứt phá lên Band 6.5`;
    studyStrategy =
      'Nền tảng ngữ pháp của bạn khá ổn, cần tối ưu kỹ thuật Skimming/Scanning, Paraphrase và công thức Writing Task 1–2 trong Khóa IELTS 4.0 – 6.5.';
  } else if (scorePercent <= 85) {
    levelTier = 'c4_advanced';
    estimatedBand = '6.0 → 6.5 (Khá tốt)';
    primaryCourseIds = ['c4', 'c3', 'c5'];
    assessmentSummary = `Trình độ ước lượng: ${estimatedBand} — Phù hợp luyện chuyên sâu bứt phá Band 7.0 – 7.5`;
    studyStrategy =
      'Bạn làm tốt phần kiến thức cốt lõi! Hãy học Khóa IELTS 6.5 – 7.5 để xử lý triệt để bẫy True/False/Not Given, nâng cấp lập luận Writing & phản xạ Speaking Part 3.';
  } else {
    levelTier = 'c5_mastery';
    estimatedBand = '7.5+ (Nâng cao / Mastery)';
    primaryCourseIds = ['c5', 'c4', 'c3'];
    assessmentSummary = `Trình độ ước lượng: ${estimatedBand} — Xuất sắc, sẵn sàng chinh phục Band 8.0–8.5+`;
    studyStrategy =
      'Nền tảng học thuật của bạn rất vững! Khóa IELTS 7.5+ Mastery hoặc Gói Thành Viên Pro Năm sẽ giúp tinh chỉnh Collocations C1–C2 và thực chiến đề khó.';
  }

  const courseById = new Map(courses.map(c => [c.id, c]));
  const recommendedCourses = primaryCourseIds
    .map(id => courseById.get(id))
    .filter(Boolean)
    .map((course, idx) => {
      let matchBadge = 'Lộ trình bổ trợ tiếp theo';
      let matchReason = `Học nối tiếp sau khi hoàn thành chặng chính để mở rộng toàn diện 4 kỹ năng IELTS.`;
      if (idx === 0) {
        matchBadge = `★ Khớp nhất trình độ ${estimatedBand}`;
        matchReason =
          ['c1', 'c2'].includes(course.id)
            ? `Khóa học sát năng lực hiện tại (${scorePercent}% điểm test) — hỗ trợ học thử miễn phí 2 bài đầu ngay hôm nay.`
            : `Khóa học phù hợp nhất với kết quả ${scorePercent}% điểm test đầu vào để tăng tốc lên band mục tiêu.`;
      } else if (idx === 1) {
        matchBadge = 'Đề xuất học nối tiếp';
        matchReason = 'Giúp củng cố hoặc bứt phá tiếp sang chặng band điểm liền kề.';
      }
      return {
        ...course,
        matchBadge,
        matchReason
      };
    });

  // Nếu hệ thống có khóa khác được Admin thêm mới mà chưa đủ 3 gợi ý thì bổ sung thêm
  for (const c of courses) {
    if (recommendedCourses.length >= 3) break;
    if (!recommendedCourses.some(r => r.id === c.id)) {
      recommendedCourses.push({
        ...c,
        matchBadge: 'Khóa học IELTS nổi bật',
        matchReason: c.description || 'Lộ trình luyện thi IELTS bài bản tại EduPrep VN.'
      });
    }
  }

  const preferredPlanId = scorePercent <= 65 ? 'yearly' : 'monthly';
  const recommendedPlan =
    memberships.find(m => m.id === preferredPlanId) || memberships[0] || null;

  return {
    levelTier,
    estimatedBand,
    assessmentSummary,
    studyStrategy,
    recommendedCourses,
    recommendedPlan: recommendedPlan
      ? {
          ...recommendedPlan,
          recommendReason:
            preferredPlanId === 'yearly'
              ? 'Mở khóa trọn bộ cả 5 lộ trình IELTS trong 12 tháng — tiết kiệm >60% so với mua lẻ từng khóa.'
              : 'Linh hoạt ôn tập tốc độ cao toàn bộ 5 khóa IELTS & kho tài liệu PDF trong 30 ngày.'
        }
      : null
  };
}

// ==================== MOCK EXAMS ====================

function listExams() {
  return marketingRepo.findAllExams().map(exam => ({
    id: exam.id,
    title: exam.title,
    slug: exam.slug,
    category: inferExamCategory(exam),
    durationMinutes: exam.durationMinutes || 12,
    questionCount: Array.isArray(exam.questions) ? exam.questions.length : 0,
    seoDescription: exam.seoDescription || ''
  }));
}

function getExamDetail(idOrSlug) {
  const exam = marketingRepo.findExamByIdOrSlug(idOrSlug);
  if (!exam) {
    throw new AppError(404, 'Không tìm thấy đề thi thử.');
  }

  // Không trả answerIndex và explanation trước khi học viên nộp bài & mở khóa Email Funnel
  const publicQuestions = (exam.questions || []).map((q, index) => ({
    id: q.id,
    number: index + 1,
    question: q.question,
    options: q.options
  }));

  return {
    id: exam.id,
    title: exam.title,
    slug: exam.slug,
    category: inferExamCategory(exam),
    durationMinutes: exam.durationMinutes || 12,
    seoDescription: exam.seoDescription || '',
    questionCount: publicQuestions.length,
    questions: publicQuestions
  };
}

function gradeAnswers(exam, submittedAnswers = {}) {
  const questions = exam.questions || [];
  let correctCount = 0;

  const details = questions.map((q, idx) => {
    const rawPick =
      submittedAnswers && typeof submittedAnswers === 'object'
        ? submittedAnswers[q.id] !== undefined
          ? submittedAnswers[q.id]
          : submittedAnswers[idx]
        : undefined;

    const selectedIndex =
      rawPick !== undefined && rawPick !== null && rawPick !== '' ? Number(rawPick) : -1;
    const isCorrect = selectedIndex === q.answerIndex;
    if (isCorrect) correctCount += 1;

    return {
      id: q.id,
      number: idx + 1,
      question: q.question,
      options: q.options,
      selectedIndex,
      isCorrect,
      answerIndex: q.answerIndex,
      explanation: q.explanation
    };
  });

  const totalQuestions = questions.length;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const score10 = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 10).toFixed(1)) : 0;

  return {
    correctCount,
    totalQuestions,
    scorePercent,
    score10,
    details
  };
}

function submitExam(idOrSlug, payload = {}) {
  const exam = marketingRepo.findExamByIdOrSlug(idOrSlug);
  if (!exam) {
    throw new AppError(404, 'Không tìm thấy đề thi thử để chấm điểm.');
  }

  const graded = gradeAnswers(exam, payload.answers || {});
  const recommendations = buildSmartRecommendations(exam, graded.scorePercent);

  marketingRepo.addEventLog({
    eventName: 'mock_exam_submit',
    userId: payload.userId || null,
    courseId:
      recommendations.recommendedCourses[0] ? recommendations.recommendedCourses[0].id : null,
    utmSource: cleanText(payload.utmSource) || 'seo',
    utmCampaign: cleanText(payload.utmCampaign) || exam.slug,
    refCode: cleanText(payload.refCode) || null,
    deviceType: cleanText(payload.deviceType) || 'desktop',
    path: `/mock-exam.html?slug=${exam.slug}`
  });

  // Chỉ trả trạng thái đúng/sai từng câu, giữ lời giải chi tiết cho bước mở khóa Phễu Email
  const lockedDetails = graded.details.map(item => ({
    id: item.id,
    number: item.number,
    question: item.question,
    options: item.options,
    selectedIndex: item.selectedIndex,
    isCorrect: item.isCorrect
  }));

  return {
    examId: exam.id,
    examTitle: exam.title,
    correctCount: graded.correctCount,
    totalQuestions: graded.totalQuestions,
    scorePercent: graded.scorePercent,
    score10: graded.score10,
    explanationsUnlocked: false,
    questionResults: lockedDetails,
    recommendations
  };
}

// ==================== PHỄU EMAIL NUÔI DƯỠNG 3 BƯỚC (3-STEP EMAIL FUNNEL) ====================

function buildFunnelStepTemplate(stepNumber, { examTitle, scorePercent, topCourseTitle }) {
  const courseLabel = topCourseTitle || 'Gói Thành Viên Pro EduPrep';
  if (stepNumber === 1) {
    return {
      stage: 'exam_lead',
      stepNumber: 1,
      subject: `[EduPrep - Bước 1/3] Kết quả (${scorePercent}%) & Đáp án giải thích chi tiết: ${examTitle}`,
      preview: `Gửi ngay đáp án từng câu kèm giải thích ngữ pháp/công thức chi tiết cho bài thi "${examTitle}".`
    };
  }
  if (stepNumber === 2) {
    return {
      stage: 'study_roadmap',
      stepNumber: 2,
      subject: `[EduPrep - Bước 2/3] Lộ trình ôn tập cá nhân hóa & Ebook PDF dành riêng cho mức điểm ${scorePercent}%`,
      preview: `Phân tích lỗ hổng kiến thức và tặng bộ tài liệu PDF luyện tập bổ trợ cho khóa "${courseLabel}".`
    };
  }
  return {
    stage: 'vip_offer',
    stepNumber: 3,
    subject: `[EduPrep - Bước 3/3] Ưu đãi học bổng giảm 20% khi đăng ký "${courseLabel}" hôm nay`,
    preview: `Mã ưu đãi học viên tiềm năng từ phễu thi thử SEO — mở khóa toàn bộ video bài giảng & chứng chỉ QR.`
  };
}

function subscribeEmailFunnel(payload = {}) {
  const email = cleanText(payload.email).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, 'Vui lòng nhập địa chỉ Email hợp lệ để nhận đáp án & tài liệu.');
  }

  const exam = payload.examId
    ? marketingRepo.findExamByIdOrSlug(payload.examId)
    : marketingRepo.findAllExams()[0];

  if (!exam) {
    throw new AppError(404, 'Không tìm thấy đề thi tương ứng.');
  }

  const graded = gradeAnswers(exam, payload.answers || {});
  const recommendations = buildSmartRecommendations(exam, graded.scorePercent);
  const topCourse = recommendations.recommendedCourses[0] || null;

  const step1Meta = buildFunnelStepTemplate(1, {
    examTitle: exam.title,
    scorePercent: graded.scorePercent,
    topCourseTitle: topCourse ? topCourse.title : null
  });

  const sentLogs = [];
  sentLogs.push(
    marketingRepo.addEmailLog({
      email,
      ...step1Meta,
      examId: exam.id,
      scorePercent: graded.scorePercent,
      recommendedCourseId: topCourse ? topCourse.id : null
    })
  );

  // Cho phép kích hoạt mô phỏng trọn bộ 3 bước nuôi dưỡng nếu người dùng chọn
  if (payload.sendFullSequence) {
    for (const stepNum of [2, 3]) {
      const meta = buildFunnelStepTemplate(stepNum, {
        examTitle: exam.title,
        scorePercent: graded.scorePercent,
        topCourseTitle: topCourse ? topCourse.title : null
      });
      sentLogs.push(
        marketingRepo.addEmailLog({
          email,
          ...meta,
          examId: exam.id,
          scorePercent: graded.scorePercent,
          recommendedCourseId: topCourse ? topCourse.id : null
        })
      );
    }
  }

  return {
    unlocked: true,
    email,
    examId: exam.id,
    scorePercent: graded.scorePercent,
    questionResults: graded.details,
    recommendations,
    sentLogs,
    allLogsForEmail: marketingRepo.findEmailLogs({ email })
  };
}

function advanceEmailFunnelStep(payload = {}) {
  const email = cleanText(payload.email).toLowerCase();
  const stepNumber = Number(payload.stepNumber);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, 'Email không hợp lệ.');
  }
  if (![2, 3].includes(stepNumber)) {
    throw new AppError(400, 'Bước nuôi dưỡng tiếp theo chỉ nhận giá trị 2 hoặc 3.');
  }

  const exam = payload.examId
    ? marketingRepo.findExamByIdOrSlug(payload.examId)
    : marketingRepo.findAllExams()[0];
  const scorePercent =
    payload.scorePercent !== undefined ? Number(payload.scorePercent) : 70;
  const recommendations = exam
    ? buildSmartRecommendations(exam, scorePercent)
    : { recommendedCourses: [] };
  const topCourse = recommendations.recommendedCourses[0] || null;

  const meta = buildFunnelStepTemplate(stepNumber, {
    examTitle: exam ? exam.title : 'Đề thi thử EduPrep',
    scorePercent,
    topCourseTitle: topCourse ? topCourse.title : null
  });

  const logEntry = marketingRepo.addEmailLog({
    email,
    ...meta,
    examId: exam ? exam.id : null,
    scorePercent,
    recommendedCourseId: topCourse ? topCourse.id : null
  });

  return {
    logEntry,
    allLogsForEmail: marketingRepo.findEmailLogs({ email })
  };
}

function getEmailFunnelOverview({ email = null } = {}) {
  const allLogs = marketingRepo.findEmailLogs({});
  const filteredLogs = email ? marketingRepo.findEmailLogs({ email }) : allLogs;

  const uniqueLeads = new Set(allLogs.map(l => l.email)).size;
  const step1Count = allLogs.filter(l => l.stage === 'exam_lead' || l.stepNumber === 1).length;
  const step2Count = allLogs.filter(l => l.stage === 'study_roadmap' || l.stepNumber === 2).length;
  const step3Count = allLogs.filter(l => l.stage === 'vip_offer' || l.stepNumber === 3).length;

  return {
    summary: {
      uniqueLeads,
      totalEmailsSent: allLogs.length,
      step1Count,
      step2Count,
      step3Count
    },
    logs: filteredLogs.slice(0, 50)
  };
}

// ==================== AFFILIATE MARKETING ====================

function formatAffiliateStats(affiliate) {
  const clicks = Number(affiliate.clicks) || 0;
  const conversions = Number(affiliate.conversions) || 0;
  const conversionRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;

  return {
    ...affiliate,
    clicks,
    conversions,
    commissionRate: Number(affiliate.commissionRate) || 0.2,
    totalEarned: Number(affiliate.totalEarned) || 0,
    conversionRate
  };
}

function getAffiliateDashboard({ refCode = null } = {}) {
  const affiliates = marketingRepo.findAllAffiliates().map(formatAffiliateStats);
  affiliates.sort((a, b) => b.totalEarned - a.totalEarned);

  const summary = affiliates.reduce(
    (acc, item) => {
      acc.totalPartners += 1;
      acc.totalClicks += item.clicks;
      acc.totalConversions += item.conversions;
      acc.totalEarned += item.totalEarned;
      return acc;
    },
    { totalPartners: 0, totalClicks: 0, totalConversions: 0, totalEarned: 0 }
  );
  summary.avgConversionRate =
    summary.totalClicks > 0
      ? Number(((summary.totalConversions / summary.totalClicks) * 100).toFixed(2))
      : 0;

  const attributedOrders = marketingRepo
    .findOrdersByRefCode(refCode)
    .map(order => ({
      id: order.id,
      type: order.type,
      itemId: order.itemId,
      itemName: order.itemName || order.itemId,
      amount: order.amount,
      status: order.status,
      refCode: order.refCode,
      commission: order.status === 'paid' ? Math.round((Number(order.amount) || 0) * 0.2) : 0,
      createdAt: order.createdAt
    }))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return {
    summary,
    affiliates,
    attributedOrders
  };
}

function trackAffiliateClick(payload = {}, context = {}) {
  const refCode = cleanText(payload.refCode).toUpperCase();
  if (!refCode) {
    throw new AppError(400, 'Thiếu mã cộng tác viên (refCode).');
  }

  const existingAffiliate = marketingRepo.findAffiliateByCode(refCode);
  if (!existingAffiliate) {
    throw new AppError(404, `Mã cộng tác viên "${refCode}" không tồn tại.`);
  }

  const ip = cleanText(context.ip) || 'unknown';
  const userAgent = String(context.userAgent || '');
  const now = Date.now();

  // 1. Phát hiện Bot / Tool tự động qua User-Agent (chống traffic bẩn)
  if (BOT_UA_PATTERN.test(userAgent)) {
    securityRepo.addLog({
      type: 'AFFILIATE_CLICK_FRAUD',
      severity: 'high',
      ip,
      path: '/api/marketing/affiliates/click',
      detail: `Chặn traffic bot/tool (UA: ${userAgent.slice(0, 60)}) bấm link Affiliate ${refCode}.`
    });
    return {
      tracked: false,
      blockedReason: 'BOT_TRAFFIC_DETECTED',
      message: 'Phát hiện lưu lượng tự động (Bot/Tool) — không tính lượt click.',
      affiliate: formatAffiliateStats(existingAffiliate)
    };
  }

  // 2. Chống trùng click & spam click theo (IP + refCode) trong cửa sổ 60 giây
  const key = `${ip}:${refCode}`;
  const history = (recentAffiliateClicks.get(key) || []).filter(ts => now - ts < CLICK_WINDOW_MS);
  history.push(now);
  recentAffiliateClicks.set(key, history);

  if (history.length > 1) {
    // Từ lượt click thứ 3 liên tiếp trong 60 giây từ cùng IP -> ghi cảnh báo Click ảo (AFFILIATE_CLICK_FRAUD)
    if (history.length >= 3) {
      securityRepo.addLog({
        type: 'AFFILIATE_CLICK_FRAUD',
        severity: 'high',
        ip,
        path: '/api/marketing/affiliates/click',
        detail: `Phát hiện click ảo Affiliate: IP ${ip} bắn ${history.length} lượt click vào ${refCode} trong 60 giây.`
      });
    }
    return {
      tracked: false,
      deduplicated: true,
      fraudFlagged: history.length >= 3,
      message: 'Lượt click lặp từ cùng IP trong 60 giây đã được lọc bỏ để chống click ảo.',
      affiliate: formatAffiliateStats(existingAffiliate)
    };
  }

  const updated = marketingRepo.incrementAffiliateClick(refCode);

  marketingRepo.addEventLog({
    eventName: 'page_view',
    userId: payload.userId || null,
    utmSource: 'affiliate',
    utmCampaign: cleanText(payload.utmCampaign) || `aff_${refCode.toLowerCase()}`,
    refCode,
    deviceType: cleanText(payload.deviceType) || 'desktop',
    path: cleanText(payload.landingPage) || `/?ref=${refCode}`
  });

  return {
    tracked: true,
    affiliate: formatAffiliateStats(updated)
  };
}

function registerAffiliate(payload = {}) {
  const partnerName = cleanText(payload.partnerName);
  let refCode = cleanText(payload.refCode)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');

  if (!partnerName) {
    throw new AppError(400, 'Vui lòng nhập tên Cộng tác viên / Đối tác.');
  }

  if (!refCode) {
    const existingCount = marketingRepo.findAllAffiliates().length;
    refCode = 'CTV' + String(existingCount + 1).padStart(2, '0');
  }

  if (refCode.length < 3 || refCode.length > 16) {
    throw new AppError(400, 'Mã CTV phải từ 3–16 ký tự chữ hoặc số (VD: CTV03, MINHEDU).');
  }

  if (marketingRepo.findAffiliateByCode(refCode)) {
    throw new AppError(409, `Mã CTV "${refCode}" đã được sử dụng. Vui lòng chọn mã khác.`);
  }

  const created = marketingRepo.createAffiliate({
    refCode,
    partnerName,
    commissionRate: 0.2
  });

  return formatAffiliateStats(created);
}

module.exports = {
  listExams,
  getExamDetail,
  submitExam,
  subscribeEmailFunnel,
  advanceEmailFunnelStep,
  getEmailFunnelOverview,
  getAffiliateDashboard,
  trackAffiliateClick,
  registerAffiliate
};
