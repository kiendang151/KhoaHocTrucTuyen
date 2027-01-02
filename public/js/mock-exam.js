(() => {
  // Trang Thi thử SEO (/mock-exam.html & /thi-thu/<slug>) mở công khai để thu hút Traffic Google & chấm điểm Lighthouse
  // Ẩn link Dashboard BI nếu không phải Admin
  try {
    const u = JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
    const isAdmin = Boolean(u && u.role === 'admin');
    document.querySelectorAll('a[href="/dashboard.html"], a[href="/bang-dieu-khien"]').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
  } catch {}

  function loadSessionUser() {
    try {
      return JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
    } catch {
      return null;
    }
  }

  const state = {
    token: sessionStorage.getItem('eduprep_jwt') || '',
    user: loadSessionUser(),
    allCourseIds: [],
    exams: [],
    currentExam: null,
    answers: {},
    submittedResult: null,
    unlockedEmail: '',
    emailPreviews: {},
    activePreviewStep: null,
    timerSeconds: 12 * 60,
    timerId: null,
    refCode: localStorage.getItem('eduprep_ref_code') || '',
    utmSource: 'seo'
  };

  function ownsAllCourses() {
    const u = state.user;
    if (!u) return false;
    if (u.role === 'admin') return true;
    if (u.membership === 'monthly' || u.membership === 'yearly') return true;
    const purchased = Array.isArray(u.purchasedCourses) ? u.purchasedCourses : [];
    return state.allCourseIds.length > 0 && state.allCourseIds.every(id => purchased.includes(id));
  }

  function hasOwnedCourse(courseId) {
    const u = state.user;
    if (!u) return false;
    if (ownsAllCourses()) return true;
    return Array.isArray(u.purchasedCourses) && u.purchasedCourses.includes(courseId);
  }

  function hasOwnedPlan(planId) {
    const u = state.user;
    if (!u) return false;
    if (ownsAllCourses()) return true;
    if (u.membership === 'yearly') return true;
    if (planId === 'monthly' && u.membership === 'monthly') return true;
    return false;
  }

  async function syncLoggedInUserAccess() {
    try {
      const cat = await apiFetch('/api/courses');
      if (Array.isArray(cat.courses)) {
        state.allCourseIds = cat.courses.map(c => c.id);
      }
    } catch {}

    if (state.token && state.user && state.user.id) {
      try {
        const res = await fetch(`/api/users/me?userId=${encodeURIComponent(state.user.id)}`, {
          headers: { Authorization: `Bearer ${state.token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            state.user = data.user;
            sessionStorage.setItem('eduprep_user', JSON.stringify(data.user));
          }
        }
      } catch {}
    }

    // Nếu học viên đã sở hữu toàn bộ khóa hoặc có Gói Pro, đổi nút sidebar thành "Vào Phòng học"
    const sideProBtn = document.querySelector('.sidebar-blue-card a.btn-orange');
    if (sideProBtn && ownsAllCourses()) {
      sideProBtn.href = '/course.html';
      sideProBtn.textContent = '✓ Đã mở khóa tất cả — Vào Phòng học →';
    }
  }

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

    // Hỗ trợ cả Clean URL (/thi-thu/<slug>) lẫn query (?slug=...)
    const pathMatch = window.location.pathname.match(/^\/thi-thu\/([^/]+)\/?$/);
    const pathSlug = pathMatch ? decodeURIComponent(pathMatch[1]) : '';
    const requestedSlug = pathSlug || params.get('slug') || params.get('exam');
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
    state.unlockedEmail = '';
    state.emailPreviews = {};
    state.activePreviewStep = null;
    resetFunnelUI();

    document.getElementById('examHeroTitle').textContent = state.currentExam.title;
    document.getElementById('examHeroDesc').textContent =
      state.currentExam.seoDescription || 'Làm bài thi thử miễn phí, chấm điểm tự động và nhận gợi ý lộ trình học.';
    document.getElementById('examCategoryPill').textContent = `${state.currentExam.category} • Chuẩn SEO`;
    document.getElementById('examSlugLabel').innerHTML = `URL thân thiện: <code>/thi-thu/${escapeHtml(state.currentExam.slug)}</code>`;
    if (window.location.pathname.startsWith('/thi-thu')) {
      const qs = window.location.search || '';
      window.history.replaceState({}, '', `/thi-thu/${encodeURIComponent(state.currentExam.slug)}${qs}`);
    }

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
        const planAlreadyOwned = hasOwnedPlan(p.id);
        planBox.innerHTML = `
          <div class="peach-banner">
            <div>
              <span class="badge ${planAlreadyOwned ? 'badge-green' : 'badge-orange'} mb-1">
                ${planAlreadyOwned ? '✓ Tài khoản của bạn đã sở hữu toàn bộ khóa học' : 'Gói Thành Viên Pro Tối Ưu Chi Phí'}
              </span>
              <div style="font-size: 1.08rem; font-weight: 800; color: var(--primary-dark);">
                ${escapeHtml(p.name)} — <span class="text-orange">${formatVND(p.price)}</span>
              </div>
              <div class="text-muted" style="font-size: 0.86rem;">${escapeHtml(p.recommendReason || '')}</div>
            </div>
            ${
              planAlreadyOwned
                ? `<a href="/course.html" class="btn btn-success">✓ Đã sở hữu — Vào Phòng học →</a>`
                : `<a href="/index.html?buyPlan=${encodeURIComponent(p.id)}" class="btn btn-orange">
                    Đăng ký Gói Pro bằng VietQR →
                  </a>`
            }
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
      .map((course, idx) => {
        const owned = hasOwnedCourse(course.id);
        return `
        <article class="course-card card-hover" style="${idx === 0 ? 'border: 2px solid var(--orange);' : ''}">
          <div>
            <div class="flex-between">
              <span class="ribbon-tag ${idx === 0 ? '' : 'ribbon-blue'}">
                ${escapeHtml(course.matchBadge || 'Đề xuất phù hợp')}
              </span>
              ${owned ? '<span class="badge badge-green">✓ Đã sở hữu</span>' : ''}
            </div>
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
                owned
                  ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-success btn-sm">
                      Vào học ngay →
                    </a>`
                  : `
                    ${
                      ['c1', 'c2'].includes(course.id)
                        ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-success btn-sm">Học thử</a>`
                        : ''
                    }
                    <a href="/index.html?buyCourse=${encodeURIComponent(course.id)}" class="btn ${idx === 0 ? 'btn-orange' : 'btn-primary'} btn-sm">
                      Đăng ký ngay →
                    </a>
                  `
              }
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  // ==================== PHỄU EMAIL NUÔI DƯỠNG 3 BƯỚC TUẦN TỰ ====================

  function resetFunnelUI() {
    updateFunnelStepperUI([]);
    const box = document.getElementById('emailPreviewBox');
    if (box) box.classList.add('hidden');
  }

  function updateSubmitButtonLabel() {
    const chk = document.getElementById('chkSendFullSequence');
    const btn = document.getElementById('btnUnlockExplanation');
    if (!chk || !btn) return;
    btn.textContent = chk.checked
      ? 'Mở khóa Lời giải & Gửi cả 3 Bước →'
      : 'Mở khóa Lời giải & Gửi Bước 1 →';
  }

  function renderEmailPreview(stepNumber) {
    const box = document.getElementById('emailPreviewBox');
    const metaEl = document.getElementById('emailPreviewMeta');
    const bodyEl = document.getElementById('emailPreviewBody');
    if (!box || !metaEl || !bodyEl) return;

    const detail = state.emailPreviews[Number(stepNumber)];
    if (!detail) {
      box.classList.add('hidden');
      return;
    }

    state.activePreviewStep = Number(stepNumber);
    box.classList.remove('hidden');

    [1, 2, 3].forEach(num => {
      const tab = document.getElementById(`tabEmailStep${num}`);
      if (!tab) return;
      const unlocked = Boolean(state.emailPreviews[num]);
      tab.disabled = !unlocked;
      tab.classList.toggle('active', unlocked && Number(stepNumber) === num);
    });

    metaEl.innerHTML = `
      <div><strong>Từ:</strong> ${escapeHtml(detail.from || 'EduPrep VN <noreply@eduprep.vn>')}</div>
      <div><strong>Đến:</strong> <code>${escapeHtml(detail.email || state.unlockedEmail)}</code></div>
      <div><strong>Tiêu đề:</strong> ${escapeHtml(detail.subject || '')}</div>
      <div class="flex-row" style="margin-top: 4px; gap: 8px;">
        <span class="badge badge-blue">Bước ${detail.stepNumber}/3 • ${escapeHtml(detail.sendDelayLabel || '')}</span>
        ${detail.logId ? `<span class="badge badge-slate">Mã log: ${escapeHtml(detail.logId)}</span>` : ''}
        <span style="font-size: 0.78rem; color: var(--muted);">Ghi nhận lúc: ${formatDate(detail.sentAt)}</span>
      </div>
    `;

    const highlightsHtml = Array.isArray(detail.highlights)
      ? `<ul class="email-preview-list">${detail.highlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
      : '';

    let extraBlock = '';

    if (detail.stepNumber === 1) {
      extraBlock = `
        <div class="flex-row mt-2">
          <button type="button" class="btn btn-orange btn-sm" data-email-action="scroll-explanations">
            ${escapeHtml(detail.ctaLabel || 'Xem lời giải chi tiết ở trên ↑')}
          </button>
          ${
            !state.emailPreviews[2]
              ? `<button type="button" class="btn btn-primary btn-sm" data-email-action="trigger-step-2">
                  Tiếp tục mô phỏng Bước 2 (Ngày +2) →
                </button>`
              : ''
          }
        </div>
      `;
    } else if (detail.stepNumber === 2) {
      const recCourseId =
        state.submittedResult &&
        state.submittedResult.recommendations &&
        state.submittedResult.recommendations.recommendedCourses &&
        state.submittedResult.recommendations.recommendedCourses[0]
          ? state.submittedResult.recommendations.recommendedCourses[0].id
          : null;
      const ownedRecCourse = recCourseId && hasOwnedCourse(recCourseId);
      const step2Href = ownedRecCourse
        ? `/course.html?courseId=${encodeURIComponent(recCourseId)}`
        : detail.ctaHref || '/index.html';
      const step2Label = ownedRecCourse
        ? '✓ Đã sở hữu — Vào học ngay →'
        : detail.ctaLabel || 'Xem lộ trình học →';

      extraBlock = `
        <div class="email-attachment-box">
          <div>
            <div style="font-weight: 800; color: var(--primary-dark);">📎 ${escapeHtml(detail.attachmentName || 'Ebook_Lo_Trinh_IELTS_EduPrep_2026.pdf')}</div>
            <div style="font-size: 0.8rem; color: var(--muted);">${escapeHtml(detail.attachmentMeta || 'Tài liệu PDF mô phỏng đính kèm theo điểm thi')}</div>
          </div>
          <a href="${escapeHtml(step2Href)}" class="btn ${ownedRecCourse ? 'btn-success' : 'btn-primary'} btn-sm">
            ${escapeHtml(step2Label)}
          </a>
        </div>
        ${
          !state.emailPreviews[3]
            ? `<div class="mt-1">
                <button type="button" class="btn btn-orange btn-sm" data-email-action="trigger-step-3">
                  Tiếp tục mô phỏng Bước 3: Nhận Học bổng 20% (Ngày +5) →
                </button>
              </div>`
            : ''
        }
      `;
    } else if (detail.stepNumber === 3 && detail.offer) {
      const offer = detail.offer;
      const ownedOfferCourse = hasOwnedCourse(offer.courseId);
      const ownedYearlyPlan = hasOwnedPlan('yearly');
      extraBlock = `
        <div class="email-offer-box">
          <div class="flex-between">
            <span class="badge badge-orange">🎁 Ưu đãi Học bổng -${offer.discountPercent}% (Áp dụng ngay tại VietQR)</span>
            <span class="badge badge-amber">Hiệu lực: ${offer.validHours || 48} giờ</span>
          </div>
          <div class="promo-code-row">
            <div>
              <div style="font-size: 0.78rem; color: var(--muted); font-weight: 700;">MÃ HỌC BỔNG GIẢM ${offer.discountPercent}% (NHẬP TẠI GIỎ HÀNG VIETQR)</div>
              <div class="promo-code-chip">${escapeHtml(offer.code)}</div>
            </div>
            <button type="button" class="btn btn-peach btn-sm" data-copy-promo="${escapeHtml(offer.code)}">
              Sao chép mã
            </button>
          </div>
          <div class="offer-price-grid">
            <div class="offer-price-tile">
              <div style="font-size: 0.76rem; color: var(--muted); font-weight: 700;">Khóa học gợi ý</div>
              <div style="font-weight: 800; font-size: 0.85rem; color: var(--primary-dark); margin: 2px 0;">
                ${escapeHtml(offer.courseTitle)}
              </div>
              <div style="font-size: 0.78rem; color: var(--muted); text-decoration: line-through;">
                ${formatVND(offer.originalCoursePrice)}
              </div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--orange-dark);">
                ${formatVND(offer.discountedCoursePrice)}
              </div>
            </div>
            <div class="offer-price-tile">
              <div style="font-size: 0.76rem; color: var(--muted); font-weight: 700;">Gói Pro 1 Tháng</div>
              <div style="font-weight: 800; font-size: 0.85rem; color: var(--primary-dark); margin: 2px 0;">
                Mở khóa cả 5 khóa IELTS
              </div>
              <div style="font-size: 0.78rem; color: var(--muted); text-decoration: line-through;">
                ${formatVND(offer.proMonthlyOriginal)}
              </div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--orange-dark);">
                ${formatVND(offer.proMonthlyDiscounted)}
              </div>
            </div>
            <div class="offer-price-tile">
              <div style="font-size: 0.76rem; color: var(--muted); font-weight: 700;">Gói Pro 1 Năm</div>
              <div style="font-weight: 800; font-size: 0.85rem; color: var(--primary-dark); margin: 2px 0;">
                Tiết kiệm nhất • 365 ngày
              </div>
              <div style="font-size: 0.78rem; color: var(--muted); text-decoration: line-through;">
                ${formatVND(offer.proYearlyOriginal)}
              </div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--orange-dark);">
                ${formatVND(offer.proYearlyDiscounted)}
              </div>
            </div>
          </div>
          <p style="font-size: 0.78rem; color: #9a3412; margin-top: 10px;">
            <em>* ${escapeHtml(offer.note || 'Ưu đãi mô phỏng ở Bước 3 của Phễu Email Marketing.')}</em>
          </p>
          <div class="flex-row mt-2">
            ${
              ownedOfferCourse
                ? `<a href="/course.html?courseId=${encodeURIComponent(offer.courseId)}" class="btn btn-success btn-sm">
                    ✓ Bạn đã sở hữu khóa này — Vào học ngay →
                  </a>`
                : `<a href="${escapeHtml(detail.ctaHref || '/index.html')}" class="btn btn-orange btn-sm">
                    ${escapeHtml(detail.ctaLabel || 'Đăng ký khóa học ngay →')}
                  </a>`
            }
            ${
              ownedYearlyPlan
                ? `<span class="badge badge-green">✓ Đã mở khóa toàn bộ khóa học</span>`
                : `<a href="${escapeHtml(detail.secondaryCtaHref || '/index.html#membershipPlansSection')}" class="btn btn-outline btn-sm">
                    ${escapeHtml(detail.secondaryCtaLabel || 'Xem Gói Thành Viên Pro')}
                  </a>`
            }
          </div>
        </div>
      `;
    }

    bodyEl.innerHTML = `
      <p style="font-weight: 700; color: var(--primary-dark); margin-bottom: 6px;">${escapeHtml(detail.greeting || '')}</p>
      <p class="text-muted" style="margin-bottom: 8px;">${escapeHtml(detail.summary || '')}</p>
      ${highlightsHtml}
      ${extraBlock}
    `;
  }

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
      state.emailPreviews = data.emailPreviews || {};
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
      renderEmailPreview(sendFullSequence && state.emailPreviews[3] ? 3 : 1);
      await loadFunnelLogs();

      showToast(
        sendFullSequence
          ? `Đã mở khóa đáp án & kích hoạt trọn bộ 3 bước Email cho ${data.email}!`
          : `Đã mở khóa lời giải & gửi Email Bước 1 cho ${data.email}! Bạn có thể tiếp tục bấm Gửi Bước 2.`,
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

      state.emailPreviews = data.emailPreviews || state.emailPreviews;
      updateFunnelStepperUI(data.allLogsForEmail || []);
      renderEmailPreview(stepNumber);
      await loadFunnelLogs();
      showToast(
        data.alreadySent
          ? `Email Bước ${stepNumber}/3 đã được gửi trước đó cho ${state.unlockedEmail}.`
          : `Đã gửi Email nuôi dưỡng Bước ${stepNumber}/3 tới ${state.unlockedEmail}!`,
        'success'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function updateFunnelStepperUI(logsForEmail) {
    const hasStep1 = logsForEmail.some(l => l.stage === 'exam_lead' || Number(l.stepNumber) === 1);
    const hasStep2 = logsForEmail.some(l => l.stage === 'study_roadmap' || Number(l.stepNumber) === 2);
    const hasStep3 = logsForEmail.some(l => l.stage === 'vip_offer' || Number(l.stepNumber) === 3);

    const card1 = document.getElementById('funnelStep1Card');
    const card2 = document.getElementById('funnelStep2Card');
    const card3 = document.getElementById('funnelStep3Card');

    card1.classList.toggle('done', hasStep1);
    card1.classList.toggle('ready', !hasStep1);

    card2.classList.toggle('done', hasStep2);
    card2.classList.toggle('ready', hasStep1 && !hasStep2);

    card3.classList.toggle('done', hasStep3);
    card3.classList.toggle('ready', hasStep1 && hasStep2 && !hasStep3);

    // Trạng thái badge từng thẻ
    const b1 = document.getElementById('step1StatusBadge');
    const b2 = document.getElementById('step2StatusBadge');
    const b3 = document.getElementById('step3StatusBadge');

    if (b1) {
      b1.className = `badge ${hasStep1 ? 'badge-green' : 'badge-blue'}`;
      b1.textContent = hasStep1 ? '✓ Đã gửi (T+0)' : 'Sẵn sàng (T+0)';
    }
    if (b2) {
      b2.className = `badge ${hasStep2 ? 'badge-green' : hasStep1 ? 'badge-blue' : 'badge-slate'}`;
      b2.textContent = hasStep2 ? '✓ Đã gửi (T+2)' : hasStep1 ? 'Sẵn sàng gửi' : 'Đang khóa (T+2)';
    }
    if (b3) {
      b3.className = `badge ${hasStep3 ? 'badge-green' : hasStep1 && hasStep2 ? 'badge-orange' : 'badge-slate'}`;
      b3.textContent = hasStep3 ? '✓ Đã gửi (T+5)' : hasStep1 && hasStep2 ? 'Sẵn sàng gửi' : 'Đang khóa (T+5)';
    }

    // Gợi ý khóa tuần tự
    const lock2 = document.getElementById('step2LockHint');
    const lock3 = document.getElementById('step3LockHint');
    if (lock2) lock2.classList.toggle('hidden', hasStep1);
    if (lock3) lock3.classList.toggle('hidden', hasStep1 && hasStep2);

    // Chỉ mở nút Bước 2 sau khi xong Bước 1; chỉ mở nút Bước 3 sau khi xong CẢ Bước 1 & Bước 2
    document.getElementById('btnTriggerStep2').classList.toggle('hidden', !hasStep1 || hasStep2);
    document.getElementById('btnTriggerStep3').classList.toggle('hidden', !hasStep1 || !hasStep2 || hasStep3);

    // Nút xem lại nội dung Email từng bước đã gửi
    const pv1 = document.getElementById('btnPreviewStep1');
    const pv2 = document.getElementById('btnPreviewStep2');
    const pv3 = document.getElementById('btnPreviewStep3');
    if (pv1) pv1.classList.toggle('hidden', !hasStep1);
    if (pv2) pv2.classList.toggle('hidden', !hasStep2);
    if (pv3) pv3.classList.toggle('hidden', !hasStep3);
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
    document.getElementById('chkSendFullSequence').addEventListener('change', updateSubmitButtonLabel);
    document.getElementById('btnTriggerStep2').addEventListener('click', () => triggerNextFunnelStep(2));
    document.getElementById('btnTriggerStep3').addEventListener('click', () => triggerNextFunnelStep(3));
    document.getElementById('btnPreviewStep1').addEventListener('click', () => renderEmailPreview(1));
    document.getElementById('btnPreviewStep2').addEventListener('click', () => renderEmailPreview(2));
    document.getElementById('btnPreviewStep3').addEventListener('click', () => renderEmailPreview(3));
    document.getElementById('btnRefreshFunnelLogs').addEventListener('click', loadFunnelLogs);

    document.querySelectorAll('[data-preview-step]').forEach(tab => {
      tab.addEventListener('click', () => {
        const stepNum = Number(tab.dataset.previewStep);
        if (state.emailPreviews[stepNum]) renderEmailPreview(stepNum);
      });
    });

    document.getElementById('emailPreviewBody').addEventListener('click', async e => {
      const actionBtn = e.target.closest('[data-email-action]');
      if (actionBtn) {
        const act = actionBtn.dataset.emailAction;
        if (act === 'scroll-explanations') {
          const qEl = document.getElementById('questionsContainer');
          if (qEl) qEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (act === 'trigger-step-2') {
          await triggerNextFunnelStep(2);
        } else if (act === 'trigger-step-3') {
          await triggerNextFunnelStep(3);
        }
        return;
      }

      const copyBtn = e.target.closest('[data-copy-promo]');
      if (copyBtn) {
        const code = copyBtn.dataset.copyPromo;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
          }
          showToast(`Đã sao chép mã học bổng mô phỏng: ${code}`, 'success');
        } catch {
          showToast(`Mã học bổng mô phỏng của bạn: ${code}`, 'success');
        }
      }
    });

    updateSubmitButtonLabel();
  }

  async function init() {
    bindEvents();
    trackEvent('page_view');
    await syncLoggedInUserAccess();
    await loadExamList();
    await loadFunnelLogs();
  }

  init().catch(err => console.error('[Mock Exam Init Error]', err));
})();
