const marketingRepo = require('../repositories/marketing.repository');
const { AppError } = require('../utils/http');

function cleanText(val) {
  return String(val || '')
    .replace(/[<>]/g, '')
    .trim();
}

function inferExamCategory(exam) {
  if (exam.category) return exam.category;
  const t = String(exam.title || '').toLowerCase();
  if (t.includes('toán') || t.includes('thpt') || t.includes('vật lý') || t.includes('hóa')) {
    return 'Luyện thi ĐH';
  }
  return 'Ngoại ngữ';
}

function inferExamKeyword(exam) {
  if (exam.targetKeyword) return exam.targetKeyword;
  const t = String(exam.title || '').toUpperCase();
  if (t.includes('IELTS')) return 'IELTS';
  if (t.includes('TOEIC')) return 'TOEIC';
  if (t.includes('TOÁN')) return 'Toán';
  return '';
}

// ==================== DỊCH VỤ GỢI Ý KHÓA HỌC THÔNG MINH DỰA TRÊN ĐIỂM THI THỬ ====================

function buildSmartRecommendations(exam, scorePercent) {
  const { courses, memberships } = marketingRepo.findAllCoursesAndMemberships();
  const examCategory = inferExamCategory(exam);
  const keyword = inferExamKeyword(exam).toLowerCase();

  let levelTier = 'foundation';
  let assessmentSummary = '';
  let studyStrategy = '';

  if (scorePercent < 50) {
    levelTier = 'foundation';
    assessmentSummary = 'Cần củng cố nền tảng ngữ pháp & phương pháp làm bài cốt lõi';
    studyStrategy =
      'Điểm số cho thấy bạn đang mất điểm ở các bẫy cơ bản. Nên bắt đầu với khóa học hệ thống hóa kiến thức từ gốc hoặc Gói Thành Viên Tháng để ôn chắc từng chuyên đề.';
  } else if (scorePercent < 80) {
    levelTier = 'intensive';
    assessmentSummary = 'Nền tảng Khá — Sẵn sàng bứt phá điểm mục tiêu với lộ trình thực chiến';
    studyStrategy =
      'Bạn đã nắm được kiến thức nền nhưng cần tối ưu tốc độ và chiến thuật xử lý câu hỏi vận dụng. Khóa luyện thi chuyên sâu kết hợp kho đề VIP sẽ giúp tăng band nhanh nhất.';
  } else {
    levelTier = 'mastery';
    assessmentSummary = 'Xuất sắc — Phù hợp luyện đề nâng cao & chinh phục mục tiêu Top đầu';
    studyStrategy =
      'Nền tảng rất vững! Bạn nên đăng ký Gói Thành Viên Pro Năm (tiết kiệm 45%) để mở khóa toàn bộ kho đề dự đoán sát thật và nhận chứng chỉ điện tử xác thực QR.';
  }

  const scoredCourses = courses.map(course => {
    let relevance = 10;
    const titleLower = String(course.title || '').toLowerCase();
    const descLower = String(course.description || '').toLowerCase();

    if (keyword && (titleLower.includes(keyword) || descLower.includes(keyword))) {
      relevance += 60;
    }
    if (course.category && course.category === examCategory) {
      relevance += 30;
    }

    // Điều chỉnh độ ưu tiên theo phân khúc điểm
    if (levelTier === 'foundation' && course.price <= 1000000) {
      relevance += 12;
    } else if (levelTier === 'intensive' && course.price >= 890000) {
      relevance += 15;
    } else if (levelTier === 'mastery') {
      relevance += (course.lessons ? course.lessons.length : 0) * 4;
    }

    let matchReason = 'Khóa học nổi bật cùng lộ trình luyện thi tại EduPrep VN';
    let matchBadge = 'Đề xuất bổ trợ';

    if (keyword && titleLower.includes(keyword)) {
      if (levelTier === 'foundation') {
        matchBadge = 'Ưu tiên số 1 • Lấy lại gốc';
        matchReason = `Khớp trực tiếp đề thi ${inferExamKeyword(exam)} — hệ thống bài giảng từ cơ bản giúp khắc phục ngay các câu bạn làm sai.`;
      } else if (levelTier === 'intensive') {
        matchBadge = 'Khớp 98% năng lực hiện tại';
        matchReason = `Thiết kế riêng để tăng tốc điểm ${inferExamKeyword(exam)} từ mức Khá (${scorePercent}%) lên mục tiêu cao trong 6–8 tuần.`;
      } else {
        matchBadge = 'Bứt phá Band đỉnh cao';
        matchReason = `Bộ chiến thuật giải đề ${inferExamKeyword(exam)} chuyên sâu giúp bạn chạm mốc điểm tối đa và lấy chứng chỉ QR.`;
      }
    } else if (course.category === examCategory) {
      matchBadge = `Cùng nhóm ${examCategory}`;
      matchReason = `Mở rộng kỹ năng trong mảng ${examCategory}, phù hợp học song song để tối ưu điểm tổng hợp.`;
    }

    return {
      ...course,
      relevanceScore: relevance,
      matchBadge,
      matchReason
    };
  });

  scoredCourses.sort((a, b) => b.relevanceScore - a.relevanceScore);
  const recommendedCourses = scoredCourses.slice(0, 3);

  const preferredPlanId = scorePercent >= 50 ? 'yearly' : 'monthly';
  const recommendedPlan =
    memberships.find(m => m.id === preferredPlanId) || memberships[0] || null;

  return {
    levelTier,
    assessmentSummary,
    studyStrategy,
    recommendedCourses,
    recommendedPlan: recommendedPlan
      ? {
          ...recommendedPlan,
          recommendReason:
            preferredPlanId === 'yearly'
              ? 'Mở khóa toàn bộ khóa học + kho đề thi VIP cả năm, tiết kiệm 45% chi phí.'
              : 'Linh hoạt trải nghiệm toàn bộ bài giảng & tài liệu PDF trong 30 ngày để lấy lại nền tảng.'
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

function trackAffiliateClick(payload = {}) {
  const refCode = cleanText(payload.refCode).toUpperCase();
  if (!refCode) {
    throw new AppError(400, 'Thiếu mã cộng tác viên (refCode).');
  }

  const updated = marketingRepo.incrementAffiliateClick(refCode);
  if (!updated) {
    throw new AppError(404, `Mã cộng tác viên "${refCode}" không tồn tại.`);
  }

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
