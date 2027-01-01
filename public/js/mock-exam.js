(() => {
  localStorage.removeItem('eduprep_jwt');
  localStorage.removeItem('eduprep_user');
  if (!sessionStorage.getItem('eduprep_jwt')) {
    const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${redirectTarget}`);
    return;
  }

  const state = {
    exams: [],
    currentExam: null,
    answers: {},
    submittedResult: null,
    unlockedEmail: '',
    timerSeconds: 12 * 60,
    timerId: null,
    refCode: localStorage.getItem('eduprep_ref_code') || '',
    utmSource: 'seo'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatVND(amount) {
    return (Number(amount) || 0).toLocaleString('vi-VN') + 'đ';
  }

  function formatDate(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN');
  }

  function detectDeviceType() {
    const w = window.innerWidth || 1200;
    if (w <= 640) return 'mobile';
    if (w <= 1024) return 'tablet';
    return 'desktop';
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  async function apiFetch(url, options = {}) {
    const token = sessionStorage.getItem('eduprep_jwt') || '';
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Lỗi HTTP ${res.status}`);
    }
    return data;
  }

  function trackEvent(eventName, extra = {}) {
    const savedUser = (() => {
      try {
        return JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
      } catch {
        return null;
      }
    })();

    fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventName,
        userId: savedUser ? savedUser.id : null,
        courseId: extra.courseId || null,
        utmSource: state.utmSource || 'seo',
        utmCampaign: state.currentExam ? state.currentExam.slug : 'mock-exam',
        refCode: state.refCode || null,
        deviceType: detectDeviceType(),
        path: window.location.pathname + window.location.search
      })
    }).catch(() => {});
  }

  // ==================== ĐỒNG HỒ ĐẾM NGƯỢC & SEO METADATA ĐỘNG ====================

  function startTimer(minutes = 12) {
    if (state.timerId) clearInterval(state.timerId);
    state.timerSeconds = minutes * 60;
    renderTimer();

    state.timerId = setInterval(() => {
      if (state.submittedResult) return;
      state.timerSeconds = Math.max(0, state.timerSeconds - 1);
      renderTimer();
      if (state.timerSeconds === 0) {
        clearInterval(state.timerId);
        showToast('Đã hết thời gian làm bài! Hệ thống tự động nộp bài.');
        submitCurrentExam();
      }
    }, 1000);
  }

  function renderTimer() {
    const mins = String(Math.floor(state.timerSeconds / 60)).padStart(2, '0');
    const secs = String(state.timerSeconds % 60).padStart(2, '0');
    document.getElementById('timerDisplay').textContent = `${mins}:${secs}`;
  }

  function updateSeoMetaForExam(exam) {
    document.title = `${exam.title} — Thi Thử Miễn Phí & Giải Chi Tiết | EduPrep VN`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && exam.seoDescription) {
      metaDesc.setAttribute('content', exam.seoDescription);
    }

    const jsonLdEl = document.getElementById('examJsonLd');
    if (jsonLdEl) {
      jsonLdEl.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: 'http://localhost:3000/' },
              { '@type': 'ListItem', position: 2, name: 'Thi thử SEO', item: 'http://localhost:3000/mock-exam.html' },
              {
                '@type': 'ListItem',
                position: 3,
                name: exam.title,
                item: `http://localhost:3000/mock-exam.html?slug=${encodeURIComponent(exam.slug)}`
              }
            ]
          },
          {
            '@type': 'Quiz',
            name: exam.title,
            description: exam.seoDescription || exam.title,
            educationalUse: 'Self Assessment',
            isAccessibleForFree: true,
            numberOfQuestions: exam.questionCount,
            provider: {
              '@type': 'Organization',
              name: 'EduPrep VN',
              url: 'http://localhost:3000/'
            }
          }
        ]
      });
    }
  }

  // ==================== TẢI & HIỂN THỊ ĐỀ THI ====================

  async function loadExamList() {
    const params = new URLSearchParams(window.location.search);
    const urlRef = (params.get('ref') || '').trim().toUpperCase();
    if (urlRef) {
      state.refCode = urlRef;
      localStorage.setItem('eduprep_ref_code', urlRef);
    }
    state.utmSource = params.get('utm_source') || (state.refCode ? 'affiliate' : 'seo');

    const data = await apiFetch('/api/marketing/exams');
    state.exams = Array.isArray(data.exams) ? data.exams : [];

    const selector = document.getElementById('examSelector');
    selector.innerHTML = state.exams
      .map(
        ex =>
          `<option value="${escapeHtml(ex.slug || ex.id)}">${escapeHtml(ex.title)} (${ex.questionCount} câu)</option>`
      )
      .join('');

    const requestedSlug = params.get('slug') || params.get('exam');
    const initialKey =
      requestedSlug && state.exams.some(e => e.slug === requestedSlug || e.id === requestedSlug)
        ? requestedSlug
        : state.exams[0]
          ? state.exams[0].slug || state.exams[0].id
          : '';

    if (initialKey) {
      selector.value = initialKey;
      await selectExam(initialKey);
    }
  }

  async function selectExam(idOrSlug) {
    const data = await apiFetch(`/api/marketing/exams/${encodeURIComponent(idOrSlug)}`);
    state.currentExam = data.exam;
    state.answers = {};
    state.submittedResult = null;

    document.getElementById('examHeroTitle').textContent = state.currentExam.title;
    document.getElementById('examHeroDesc').textContent =
      state.currentExam.seoDescription || 'Làm bài thi thử miễn phí, chấm điểm tự động và nhận gợi ý lộ trình học.';
    document.getElementById('examCategoryPill').textContent = `${state.currentExam.category} • Chuẩn SEO`;
    document.getElementById('examSlugLabel').innerHTML = `URL Slug: <code>${escapeHtml(state.currentExam.slug)}</code>`;

    document.getElementById('resultAndRecommendSection').classList.add('hidden');
    document.getElementById('sidebarExamStatus').textContent = 'Đang làm bài';
    document.getElementById('sideScoreValue').textContent = '--';
    document.getElementById('sideUnlockState').textContent = 'Đang khóa';

    updateSeoMetaForExam(state.currentExam);
    startTimer(state.currentExam.durationMinutes || 12);
    renderQuestions();
    updateProgressUI();

    trackEvent('mock_exam_start');
  }

  function renderQuestions() {
    const container = document.getElementById('questionsContainer');
    if (!state.currentExam) return;

    const resultMap = {};
    const explanationsUnlocked = Boolean(
      state.submittedResult && state.submittedResult.explanationsUnlocked
    );

    if (state.submittedResult && Array.isArray(state.submittedResult.questionResults)) {
      for (const r of state.submittedResult.questionResults) {
        resultMap[r.id] = r;
      }
    }

    const letters = ['A', 'B', 'C', 'D', 'E'];

    container.innerHTML = (state.currentExam.questions || [])
      .map((q, idx) => {
        const picked = state.answers[q.id];
        const gradedItem = resultMap[q.id];

        return `
          <article id="qcard-${escapeHtml(q.id)}" class="question-card ${picked !== undefined ? 'answered' : ''}">
            <div class="flex-between">
              <span class="badge badge-blue">Câu hỏi ${idx + 1} / ${state.currentExam.questions.length}</span>
              ${
                gradedItem
                  ? gradedItem.isCorrect
                    ? '<span class="badge badge-green">✓ Chính xác</span>'
                    : '<span class="badge badge-red">✕ Chưa chính xác</span>'
                  : ''
              }
            </div>

            <h3 style="font-size: 1.03rem; color: var(--text); margin-top: 10px; font-weight: 700;">
              ${escapeHtml(q.question)}
            </h3>

            <div class="option-list">
              ${(q.options || [])
                .map((opt, optIdx) => {
                  let cls = 'option-item';
                  if (gradedItem) {
                    if (explanationsUnlocked && gradedItem.answerIndex === optIdx) {
                      cls += ' correct';
                    } else if (picked === optIdx && gradedItem.isCorrect) {
                      cls += ' correct';
                    } else if (picked === optIdx && !gradedItem.isCorrect) {
                      cls += ' wrong';
                    }
                  } else if (picked === optIdx) {
                    cls += ' selected';
                  }

                  return `
                    <button
                      type="button"
                      class="${cls}"
                      data-pick-qid="${escapeHtml(q.id)}"
                      data-pick-idx="${optIdx}"
                      ${state.submittedResult ? 'disabled' : ''}
                    >
                      <span class="badge badge-orange">${letters[optIdx] || optIdx + 1}</span>
                      <span style="text-align: left;">${escapeHtml(opt)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            ${
              gradedItem
                ? explanationsUnlocked && gradedItem.explanation
                  ? `
                    <div class="peach-banner mt-2" style="margin-bottom:0;">
                      <div>
                        <strong style="color: var(--orange-dark);">✓ Đáp án đúng (${letters[gradedItem.answerIndex]}):</strong>
                        <span style="font-size: 0.9rem;"> ${escapeHtml(gradedItem.explanation)}</span>
                      </div>
                    </div>
                  `
                  : `
                    <div class="mt-2" style="font-size: 0.84rem; color: var(--muted); font-style: italic;">
                      🔒 Đáp án đúng &amp; lời giải chi tiết đang ẩn — Nhập Email ở khung Phễu bên dưới để mở khóa toàn bộ.
                    </div>
                  `
                : ''
            }
          </article>
        `;
      })
      .join('');

    renderSidebarPills();
  }

  function renderSidebarPills() {
    if (!state.currentExam) return;
    const questions = state.currentExam.questions || [];
    const answeredCount = Object.keys(state.answers).length;

    document.getElementById('sideTotalQuestions').textContent = String(questions.length);
    document.getElementById('sideAnsweredCount').textContent = `${answeredCount}/${questions.length}`;

    const pillsEl = document.getElementById('questionNavPills');
    pillsEl.innerHTML = questions
      .map((q, idx) => {
        const done = state.answers[q.id] !== undefined;
        return `
          <a
            href="#qcard-${escapeHtml(q.id)}"
            class="btn btn-sm ${done ? 'btn-orange' : 'btn-light'}"
            style="min-width: 38px; padding: 6px 10px;"
          >
            ${idx + 1}
          </a>
        `;
      })
      .join('');
  }

  function updateProgressUI() {
    if (!state.currentExam) return;
    const total = (state.currentExam.questions || []).length;
    const done = Object.keys(state.answers).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    document.getElementById('answeredProgressText').textContent = `Đã chọn: ${done} / ${total} câu`;
    document.getElementById('answeredProgressFill').style.width = `${pct}%`;
    renderSidebarPills();
  }

  // ==================== NỘP BÀI & HIỂN THỊ GỢI Ý KHÓA HỌC THÔNG MINH ====================

  async function submitCurrentExam() {
    if (!state.currentExam) return;

    try {
      const result = await apiFetch(
        `/api/marketing/exams/${encodeURIComponent(state.currentExam.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: state.answers,
            utmSource: state.utmSource,
            utmCampaign: state.currentExam.slug,
            refCode: state.refCode || null,
            deviceType: detectDeviceType()
          })
        }
      );

      state.submittedResult = result;
      document.getElementById('sidebarExamStatus').textContent = 'Đã chấm điểm';
      document.getElementById('sideScoreValue').textContent = `${result.score10}/10`;

      renderQuestions();
      renderSubmissionAndRecommendations(result);

      document.getElementById('resultAndRecommendSection').classList.remove('hidden');
      document
        .getElementById('resultAndRecommendSection')
        .scrollIntoView({ behavior: 'smooth', block: 'start' });

      showToast(`Đã chấm bài: ${result.correctCount}/${result.totalQuestions} câu đúng (${result.scorePercent}%)!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderSubmissionAndRecommendations(result) {
    document.getElementById('scoreHeadline').textContent =
      `Kết quả bài thi: ${result.score10} / 10 điểm`;
    document.getElementById('scorePercentBig').textContent = `${result.scorePercent}%`;
    document.getElementById('scoreRatioBadge').textContent =
      `${result.correctCount} / ${result.totalQuestions} câu chính xác`;

    const rec = result.recommendations || {};
    document.getElementById('assessmentSummaryText').textContent = rec.assessmentSummary || '';
    document.getElementById('studyStrategyText').textContent = rec.studyStrategy || '';

    // Gói Thành viên Pro đề xuất
    const planBox = document.getElementById('recommendedPlanBox');
    if (planBox) {
      if (rec.recommendedPlan) {
        const p = rec.recommendedPlan;
        planBox.innerHTML = `
          <div class="peach-banner">
            <div>
              <span class="badge badge-orange mb-1">Gói Thành Viên Pro Tối Ưu Chi Phí</span>
              <div style="font-size: 1.08rem; font-weight: 800; color: var(--primary-dark);">
                ${escapeHtml(p.name)} — <span class="text-orange">${formatVND(p.price)}</span>
              </div>
              <div class="text-muted" style="font-size: 0.86rem;">${escapeHtml(p.recommendReason || '')}</div>
            </div>
            <a href="/index.html?buyPlan=${encodeURIComponent(p.id)}" class="btn btn-orange">
              Đăng ký Gói Pro bằng VietQR →
            </a>
          </div>
        `;
      } else {
        planBox.innerHTML = '';
      }
    }

    // Các khóa học gợi ý theo điểm thi
    const coursesGrid = document.getElementById('recommendedCoursesGrid');
    const recCourses = Array.isArray(rec.recommendedCourses) ? rec.recommendedCourses : [];

    coursesGrid.innerHTML = recCourses
      .map(
        (course, idx) => `
        <article class="course-card card-hover" style="${idx === 0 ? 'border: 2px solid var(--orange);' : ''}">
          <div>
            <span class="ribbon-tag ${idx === 0 ? '' : 'ribbon-blue'}">
              ${escapeHtml(course.matchBadge || 'Đề xuất phù hợp')}
            </span>
            <h4 class="course-title">${escapeHtml(course.title)}</h4>
            <div class="course-meta">
              <span>GV: <strong>${escapeHtml(course.instructor)}</strong></span>
              <span>•</span>
              <span>${(course.lessons || []).length} bài giảng</span>
            </div>
            <p class="text-muted" style="font-size: 0.85rem;">
              ${escapeHtml(course.matchReason || course.description || '')}
            </p>
          </div>

          <div class="course-price-row">
            <div class="price-tag">${formatVND(course.price)}</div>
            <div class="flex-row" style="gap:6px;">
              ${
                ['c1', 'c2'].includes(course.id)
                  ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-success btn-sm">Học thử</a>`
                  : ''
              }
              <a href="/index.html?buyCourse=${encodeURIComponent(course.id)}" class="btn ${idx === 0 ? 'btn-orange' : 'btn-primary'} btn-sm">
                Đăng ký ngay →
              </a>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  // ==================== PHỄU EMAIL NUÔI DƯỠNG 3 BƯỚC ====================

  async function handleLeadFormSubmit(e) {
    e.preventDefault();
    if (!state.currentExam) return;

    const email = document.getElementById('leadEmailInput').value.trim();
    const sendFullSequence = document.getElementById('chkSendFullSequence').checked;

    try {
      const data = await apiFetch('/api/marketing/email-funnel/subscribe', {
        method: 'POST',
        body: JSON.stringify({
          email,
          examId: state.currentExam.id,
          answers: state.answers,
          sendFullSequence
        })
      });

      state.unlockedEmail = data.email;
      if (state.submittedResult) {
        state.submittedResult.explanationsUnlocked = true;
        state.submittedResult.questionResults = data.questionResults;
      } else {
        state.submittedResult = {
          examId: data.examId,
          scorePercent: data.scorePercent,
          explanationsUnlocked: true,
          questionResults: data.questionResults,
          recommendations: data.recommendations
        };
      }

      document.getElementById('sideUnlockState').textContent = 'Đã mở khóa ✓';
      renderQuestions();
      updateFunnelStepperUI(data.allLogsForEmail || []);
      await loadFunnelLogs();

      showToast(
        sendFullSequence
          ? `Đã mở khóa đáp án & kích hoạt trọn bộ 3 bước Email cho ${data.email}!`
          : `Đã mở khóa lời giải & gửi Email Bước 1 cho ${data.email}!`,
        'success'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function triggerNextFunnelStep(stepNumber) {
    if (!state.unlockedEmail || !state.currentExam) {
      showToast('Vui lòng nhập Email ở Bước 1 trước.', 'error');
      return;
    }

    try {
      const data = await apiFetch('/api/marketing/email-funnel/advance', {
        method: 'POST',
        body: JSON.stringify({
          email: state.unlockedEmail,
          stepNumber,
          examId: state.currentExam.id,
          scorePercent: state.submittedResult ? state.submittedResult.scorePercent : 70
        })
      });

      updateFunnelStepperUI(data.allLogsForEmail || []);
      await loadFunnelLogs();
      showToast(`Đã gửi Email nuôi dưỡng Bước ${stepNumber}/3 tới ${state.unlockedEmail}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function updateFunnelStepperUI(logsForEmail) {
    const hasStep1 = logsForEmail.some(l => l.stage === 'exam_lead' || l.stepNumber === 1);
    const hasStep2 = logsForEmail.some(l => l.stage === 'study_roadmap' || l.stepNumber === 2);
    const hasStep3 = logsForEmail.some(l => l.stage === 'vip_offer' || l.stepNumber === 3);

    document.getElementById('funnelStep1Card').classList.toggle('done', hasStep1);
    document.getElementById('funnelStep2Card').classList.toggle('done', hasStep2);
    document.getElementById('funnelStep3Card').classList.toggle('done', hasStep3);

    document.getElementById('btnTriggerStep2').classList.toggle('hidden', !hasStep1 || hasStep2);
    document.getElementById('btnTriggerStep3').classList.toggle('hidden', !hasStep1 || hasStep3);
  }

  async function loadFunnelLogs() {
    try {
      const data = await apiFetch('/api/marketing/email-funnel');
      const s = data.summary || {};
      document.getElementById('funnelSummaryStats').textContent =
        `Tổng Lead thu được: ${s.uniqueLeads || 0} học viên • Đã gửi: ${s.totalEmailsSent || 0} email (Bước 1: ${s.step1Count || 0} | Bước 2: ${s.step2Count || 0} | Bước 3: ${s.step3Count || 0})`;

      const tbody = document.getElementById('funnelLogsTbody');
      const logs = Array.isArray(data.logs) ? data.logs : [];

      if (logs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-muted">Chưa có bản ghi Email Funnel nào.</td></tr>`;
        return;
      }

      const stageBadgeMap = {
        exam_lead: '<span class="badge badge-blue">Bước 1 • Đáp án chi tiết</span>',
        study_roadmap: '<span class="badge badge-amber">Bước 2 • Lộ trình & PDF</span>',
        vip_offer: '<span class="badge badge-orange">Bước 3 • Học bổng 20%</span>'
      };

      tbody.innerHTML = logs
        .slice(0, 12)
        .map(
          item => `
          <tr>
            <td><code>${escapeHtml(item.id)}</code></td>
            <td><strong>${escapeHtml(item.email)}</strong></td>
            <td>${stageBadgeMap[item.stage] || `<span class="badge badge-slate">${escapeHtml(item.stage)}</span>`}</td>
            <td>${escapeHtml(item.subject)}</td>
            <td style="font-size:0.8rem; color:var(--muted);">${formatDate(item.sentAt)}</td>
          </tr>
        `
        )
        .join('');
    } catch (err) {
      console.error(err);
    }
  }

  // ==================== SỰ KIỆN TƯƠNG TÁC ====================

  function bindEvents() {
    document.getElementById('examSelector').addEventListener('change', e => {
      selectExam(e.target.value);
    });

    document.getElementById('questionsContainer').addEventListener('click', e => {
      const optBtn = e.target.closest('[data-pick-qid]');
      if (!optBtn || state.submittedResult) return;

      const qid = optBtn.dataset.pickQid;
      const idx = Number(optBtn.dataset.pickIdx);
      state.answers[qid] = idx;
      renderQuestions();
      updateProgressUI();
    });

    document.getElementById('btnAutoFillDemo').addEventListener('click', () => {
      if (!state.currentExam) return;
      state.submittedResult = null;
      document.getElementById('resultAndRecommendSection').classList.add('hidden');
      // Chọn nhanh đáp án xen kẽ (đạt khoảng 66% - 75% điểm) để demo gợi ý khóa học sinh động
      (state.currentExam.questions || []).forEach((q, idx) => {
        state.answers[q.id] = idx % 2 === 0 ? 1 : 2;
      });
      renderQuestions();
      updateProgressUI();
      showToast('Đã điền nhanh đáp án mẫu! Bấm "Nộp bài" để chấm điểm.');
    });

    document.getElementById('btnResetExam').addEventListener('click', () => {
      if (!state.currentExam) return;
      selectExam(state.currentExam.slug || state.currentExam.id);
      showToast('Đã làm mới bài thi.');
    });

    document.getElementById('btnSubmitExam').addEventListener('click', submitCurrentExam);
    document.getElementById('emailLeadForm').addEventListener('submit', handleLeadFormSubmit);
    document.getElementById('btnTriggerStep2').addEventListener('click', () => triggerNextFunnelStep(2));
    document.getElementById('btnTriggerStep3').addEventListener('click', () => triggerNextFunnelStep(3));
    document.getElementById('btnRefreshFunnelLogs').addEventListener('click', loadFunnelLogs);
  }

  async function init() {
    bindEvents();
    trackEvent('page_view');
    await loadExamList();
    await loadFunnelLogs();
  }

  init().catch(err => console.error('[Mock Exam Init Error]', err));
})();
