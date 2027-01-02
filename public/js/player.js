(() => {
  // Mỗi tab trình duyệt giữ 1 Device ID riêng trong sessionStorage để dễ demo chống chia sẻ đa thiết bị
  let deviceId = sessionStorage.getItem('eduprep_device_id');
  if (!deviceId) {
    deviceId = 'DEV-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    sessionStorage.setItem('eduprep_device_id', deviceId);
  }
  document.getElementById('deviceIdText').textContent = deviceId;

  // Bắt buộc đăng nhập theo phiên trình duyệt (sessionStorage) trước khi vào phòng học
  localStorage.removeItem('eduprep_jwt');
  localStorage.removeItem('eduprep_user');
  let authToken = sessionStorage.getItem('eduprep_jwt') || '';
  if (!authToken) {
    const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${redirectTarget}`);
    return;
  }
  let currentUser = null;
  let courses = [];
  let currentCourse = null;
  let currentLesson = null;
  let completedLessons = [];
  let currentSignedUrl = '';
  let expiresAt = 0;
  let isPlaying = false;
  let heartbeatTimer = null;
  let countdownTimer = null;
  let activeResourceTab = 'pdf'; // 'pdf' | 'vocab' | 'practice'
  const lessonQuizState = {};

  const alertBox = document.getElementById('alertBox');
  const lessonResourcePanel = document.getElementById('lessonResourcePanel');
  const userStatusBadge = document.getElementById('userStatusBadge');
  const courseSelect = document.getElementById('courseSelect');
  const currentCourseTitle = document.getElementById('currentCourseTitle');
  const currentCourseMeta = document.getElementById('currentCourseMeta');
  const courseStatusPill = document.getElementById('courseStatusPill');
  const heroPercentText = document.getElementById('heroPercentText');
  const lockStatusBadge = document.getElementById('lockStatusBadge');
  const videoStage = document.getElementById('videoStage');
  const signedUrlBox = document.getElementById('signedUrlBox');
  const ttlCountdown = document.getElementById('ttlCountdown');
  const heartbeatTimeText = document.getElementById('heartbeatTimeText');
  const lessonList = document.getElementById('lessonList');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');
  const certResultBox = document.getElementById('certResultBox');

  const statPercent = document.getElementById('statPercent');
  const statLessons = document.getElementById('statLessons');
  const statPlan = document.getElementById('statPlan');
  const statSession = document.getElementById('statSession');

  const btnLogoutPlayer = document.getElementById('btnLogoutPlayer');
  const btnTestTamper = document.getElementById('btnTestTamper');
  const btnTestExpired = document.getElementById('btnTestExpired');
  const btnTakeover = document.getElementById('btnTakeover');
  const btnStopVideo = document.getElementById('btnStopVideo');
  const btnMarkComplete = document.getElementById('btnMarkComplete');
  const btnIssueCert = document.getElementById('btnIssueCert');

  function authHeaders(extra = {}) {
    return {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...extra
    };
  }

  function showAlert(message, type = 'info') {
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = message;
    alertBox.style.display = 'block';
  }

  function hideAlert() {
    alertBox.style.display = 'none';
  }

  function stopTimers() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function resetPlayerUI(message) {
    stopTimers();
    isPlaying = false;
    currentSignedUrl = '';
    expiresAt = 0;
    signedUrlBox.textContent = 'Chưa cấp Signed URL';
    ttlCountdown.textContent = '--s';
    ttlCountdown.className = 'badge badge-amber';
    heartbeatTimeText.textContent = 'Chưa chạy';
    btnTestTamper.disabled = true;
    btnTestExpired.disabled = true;
    btnStopVideo.disabled = true;
    btnMarkComplete.disabled = true;
    btnTakeover.style.display = 'none';
    lockStatusBadge.className = 'badge badge-blue';
    lockStatusBadge.textContent = 'Chưa phát';
    statSession.textContent = 'Chưa phát';
    videoStage.innerHTML = `<p style="color:#cbd5e1;">${message}</p>`;
  }

  async function releaseCurrentDeviceSession() {
    if (!currentUser || !isPlaying || !authToken) return;
    try {
      await fetch('/api/video/stop', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ deviceId })
      });
    } catch {
      // Bỏ qua lỗi mạng khi chuyển tài khoản/thoát trang
    }
  }

  async function trackPageView(courseId) {
    try {
      const params = new URLSearchParams(window.location.search);
      await fetch('/api/events', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          eventName: 'page_view',
          courseId: courseId || null,
          utmSource: params.get('utm_source') || 'direct',
          utmCampaign: params.get('utm_campaign') || null,
          path: window.location.pathname + window.location.search
        })
      });
    } catch {
      // Không chặn luồng học nếu tracking lỗi
    }
  }

  const FREE_TRIAL_COURSE_IDS = ['c1', 'c2']; // Khóa IELTS Mất Gốc & Khóa IELTS 4.0
  const FREE_TRIAL_LESSON_COUNT = 2; // Miễn phí học thử 2 bài đầu

  function hasAccessToCourse(courseId) {
    if (!currentUser || !courseId) return false;
    if (currentUser.role === 'admin') return true;
    if (currentUser.membership === 'monthly' || currentUser.membership === 'yearly') return true;
    return Array.isArray(currentUser.purchasedCourses) && currentUser.purchasedCourses.includes(courseId);
  }

  function isFreeTrialCourse(courseId) {
    return FREE_TRIAL_COURSE_IDS.includes(courseId);
  }

  function isFreeTrialLesson(course, lessonId) {
    if (!course || !lessonId || !isFreeTrialCourse(course.id)) return false;
    const idx = (course.lessons || []).findIndex(l => l.id === lessonId);
    return idx >= 0 && idx < FREE_TRIAL_LESSON_COUNT;
  }

  function hasLessonAccess(course, lessonId) {
    if (!course || !currentUser) return false;
    if (hasAccessToCourse(course.id)) return true;
    return isFreeTrialLesson(course, lessonId);
  }

  function updateUserUI() {
    if (!currentUser) {
      userStatusBadge.textContent = 'Chưa đăng nhập (Khách)';
      statPlan.textContent = 'Chưa ĐN';
      return;
    }
    const planShort =
      currentUser.role === 'admin'
        ? 'Admin'
        : currentUser.membership === 'yearly'
          ? 'Pro Năm'
          : currentUser.membership === 'monthly'
            ? 'Pro Tháng'
            : (currentUser.purchasedCourses || []).length > 0
              ? `Mua lẻ (${currentUser.purchasedCourses.length} khóa)`
              : 'Gói Mua lẻ';

    userStatusBadge.textContent = `${currentUser.name} (${planShort})`;
    statPlan.textContent = planShort;

    // Ẩn toàn bộ phần kỹ thuật & nút test 403 khỏi học viên; chỉ hiện cho Admin
    const isAdmin = currentUser.role === 'admin';
    const adminHeroCard = document.getElementById('adminHeroSecurityCard');
    const adminTtlWrap = document.getElementById('adminTtlWrap');
    const adminSecDetails = document.getElementById('adminSecurityDetails');
    if (adminHeroCard) adminHeroCard.style.display = isAdmin ? 'block' : 'none';
    if (adminTtlWrap) adminTtlWrap.style.display = isAdmin ? 'inline-flex' : 'none';
    if (adminSecDetails) adminSecDetails.style.display = isAdmin ? 'block' : 'none';
    document.querySelectorAll('a[href="/dashboard.html"], a[href="/bang-dieu-khien"]').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
  }

  function updateAddressBarWithSignedUrl({ courseId, lessonId, userId, devId, expires, sig }) {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('courseId', courseId);
    if (lessonId) nextUrl.searchParams.set('lessonId', lessonId);
    if (userId) nextUrl.searchParams.set('userId', userId);
    if (devId) nextUrl.searchParams.set('deviceId', devId);
    if (expires) nextUrl.searchParams.set('expires', String(expires));
    if (sig) nextUrl.searchParams.set('sig', sig);
    window.history.replaceState({}, '', nextUrl.toString());
  }

  function resetAddressBarToCourse(courseId) {
    const nextUrl = new URL(window.location.href);
    nextUrl.search = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    window.history.replaceState({}, '', nextUrl.toString());
  }

  function renderStreamContent(streamRes, signedUrl) {
    const contentType = streamRes.headers.get('content-type') || '';
    if (contentType.includes('video/mp4')) {
      const isTrial = currentCourse && currentLesson && !hasAccessToCourse(currentCourse.id) && isFreeTrialLesson(currentCourse, currentLesson.id);
      videoStage.innerHTML = `
        <div style="width:100%;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px; text-align:left;">
            <strong style="font-size:0.95rem; color:#ffffff;">${escapeHtml(currentLesson ? currentLesson.title : 'Bài giảng video')}</strong>
            <span class="badge badge-green">${isTrial ? '🎁 Học thử miễn phí' : 'HD Video • Signed URL'}</span>
          </div>
          <video controls autoplay playsinline controlsList="nodownload" style="width:100%; max-height:380px; border-radius:10px; background:#000;" src="${signedUrl}"></video>
        </div>
        <div class="watermark">${escapeHtml(currentUser.name)} • ${escapeHtml(deviceId)}</div>
      `;
      return Promise.resolve();
    }
    return streamRes.json().then(streamInfo => {
      const badgeLabel = streamInfo.isTrial ? '🎁 HỌC THỬ MIỄN PHÍ (2 BÀI ĐẦU)' : 'ĐANG PHÁT BÀI GIẢNG';
      videoStage.innerHTML = `
        <span class="badge badge-green" style="margin-bottom:12px;">${badgeLabel}</span>
        <h3 style="font-size:1.22rem; margin-bottom:8px;">${streamInfo.lessonTitle}</h3>
        <p style="color:#cbd5e1; font-size:0.9rem;">Khóa học: ${streamInfo.courseTitle} • Thời lượng: ${streamInfo.duration}</p>
        <p style="color:#38bdf8; font-size:0.85rem; margin-top:14px;">
          ▶ ${streamInfo.isTrial ? 'Bạn đang trải nghiệm học thử miễn phí — đăng ký khóa hoặc Gói Pro để mở toàn bộ lộ trình' : 'Bản quyền video được bảo vệ riêng cho tài khoản của bạn'}
        </p>
        <div class="watermark">${streamInfo.watermarkedUser}</div>
      `;
    });
  }

  function showSignedUrlWarning(status, errData, lesson) {
    isPlaying = false;
    stopTimers();
    const errorCode = (errData && errData.error) || `HTTP_${status}`;
    const message = (errData && errData.message) || 'Liên kết bài học không hợp lệ hoặc đã hết hạn.';

    const titleMap = {
      URL_EXPIRED: 'Liên kết bài học đã hết hạn (HTTP 403)',
      INVALID_SIGNATURE: 'Chữ ký liên kết không hợp lệ (HTTP 403)',
      ACCESS_DENIED: 'Bạn không có quyền truy cập bài học này (HTTP 403)'
    };
    const heading = titleMap[errorCode] || `Truy cập bị từ chối (HTTP ${status})`;

    lockStatusBadge.className = 'badge badge-red';
    lockStatusBadge.textContent = `Cảnh báo ${status}`;
    statSession.textContent = `Lỗi ${status}`;

    videoStage.innerHTML = `
      <div style="max-width:520px; padding:6px 12px;">
        <p style="color:#f87171; font-weight:800; font-size:1.05rem; margin-bottom:8px;">⚠️ ${heading}</p>
        <p style="color:#e2e8f0; font-size:0.9rem; margin-bottom:14px;">${message}</p>
        ${
          lesson && errorCode !== 'ACCESS_DENIED'
            ? `<button type="button" id="btnReloadFreshLesson" class="btn btn-orange btn-sm">Cấp lại link &amp; Học tiếp bài này →</button>`
            : ''
        }
      </div>
    `;
    const btnReload = document.getElementById('btnReloadFreshLesson');
    if (btnReload && lesson) {
      btnReload.addEventListener('click', () => playLesson(lesson, false));
    }

    showAlert(`HTTP ${status} (${errorCode}): ${message}`, 'danger');
  }

  function showConflictWarning(message, lesson) {
    isPlaying = false;
    stopTimers();
    lockStatusBadge.className = 'badge badge-red';
    lockStatusBadge.textContent = 'Xung đột thiết bị (409)';
    statSession.textContent = 'Xung đột 409';
    videoStage.innerHTML = `
      <p style="color:#fbbf24; font-weight:700; margin-bottom:8px;">⚠️ ${message}</p>
      <p style="font-size:0.86rem; color:#cbd5e1; margin-bottom:14px;">
        Mỗi tài khoản chỉ được xem trên 1 thiết bị tại một thời điểm.
      </p>
      <button type="button" id="btnInlineTakeover" class="btn btn-orange btn-sm">Chuyển sang xem trên thiết bị này</button>
    `;
    const inlineBtn = document.getElementById('btnInlineTakeover');
    if (inlineBtn && lesson) {
      inlineBtn.addEventListener('click', () => playLesson(lesson, true));
    }
    btnTakeover.style.display = 'inline-flex';
    showAlert(`HTTP 409: ${message}`, 'danger');
  }

  function showLockedCourseStage() {
    if (!currentCourse) return;
    if (!currentUser) {
      lockStatusBadge.className = 'badge badge-red';
      lockStatusBadge.textContent = 'Chưa đăng nhập';
      statSession.textContent = 'Yêu cầu ĐN';
      videoStage.innerHTML = `
        <p style="color:#fbbf24; font-weight:700; margin-bottom:10px;">🔒 Bạn chưa đăng nhập tài khoản</p>
        <p style="color:#cbd5e1; font-size:0.88rem; margin-bottom:14px;">
          Vui lòng đăng nhập (hoặc chọn tài khoản demo ở góc trên) và đăng ký khóa học để xem bài giảng bảo mật.
        </p>
        <a href="/login.html" class="btn btn-orange btn-sm">Đăng nhập tài khoản →</a>
      `;
      return;
    }
    if (!hasAccessToCourse(currentCourse.id)) {
      if (isFreeTrialCourse(currentCourse.id)) {
        lockStatusBadge.className = 'badge badge-green';
        lockStatusBadge.textContent = 'Học thử 2 bài đầu';
        statSession.textContent = 'Học thử';
        videoStage.innerHTML = `
          <span class="badge badge-green" style="margin-bottom:10px;">🎁 MIỄN PHÍ HỌC THỬ 2 BÀI ĐẦU</span>
          <p style="color:#ffffff; font-weight:700; font-size:1.05rem; margin-bottom:8px;">
            Chọn Bài 1 hoặc Bài 2 bên dưới để học thử miễn phí ngay!
          </p>
          <p style="color:#cbd5e1; font-size:0.88rem; margin-bottom:14px; max-width:520px;">
            Khóa <strong>${escapeHtml(currentCourse.title)}</strong> mở miễn phí 2 bài đầu kèm Slide PDF, Bộ từ vựng và Bài tập luyện thêm. Đăng ký trọn khóa (${Number(currentCourse.price || 0).toLocaleString('vi-VN')}đ) hoặc Gói Pro để mở toàn bộ bài học &amp; Chứng chỉ QR.
          </p>
          <a href="/index.html?buyCourse=${encodeURIComponent(currentCourse.id)}" class="btn btn-orange btn-sm">Đăng ký trọn khóa ngay →</a>
        `;
        return;
      }

      lockStatusBadge.className = 'badge badge-red';
      lockStatusBadge.textContent = 'Chưa mua khóa';
      statSession.textContent = 'Bị khóa';
      videoStage.innerHTML = `
        <p style="color:#f87171; font-weight:700; margin-bottom:10px;">🔒 Bạn chưa đăng ký khóa "${currentCourse.title}"</p>
        <p style="color:#cbd5e1; font-size:0.88rem; margin-bottom:14px;">
          Đăng ký trọn khóa học này (${Number(currentCourse.price || 0).toLocaleString('vi-VN')}đ) để mở khóa toàn bộ video &amp; chứng chỉ QR.
        </p>
        <a href="/index.html?buyCourse=${encodeURIComponent(currentCourse.id)}" class="btn btn-orange btn-sm">Đăng ký khóa học này ngay →</a>
      `;
    }
  }

  async function restoreSessionFromStorage() {
    authToken = sessionStorage.getItem('eduprep_jwt') || '';
    if (!authToken) {
      const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login.html?redirect=${redirectTarget}`);
      return;
    }

    const res = await fetch('/api/users/me', { headers: authHeaders() });
    if (!res.ok) {
      // Token hết hạn hoặc không hợp lệ -> xóa session cũ và chuyển về trang đăng nhập
      authToken = '';
      currentUser = null;
      completedLessons = [];
      sessionStorage.removeItem('eduprep_jwt');
      sessionStorage.removeItem('eduprep_user');
      localStorage.removeItem('eduprep_jwt');
      localStorage.removeItem('eduprep_user');
      const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login.html?redirect=${redirectTarget}`);
      return;
    }

    const data = await res.json();
    currentUser = data.user;
    completedLessons = (data.progress && currentCourse && data.progress[currentCourse.id]) || [];
    const existingCert = currentCourse
      ? (data.certificates || []).find(c => c.courseId === currentCourse.id)
      : null;
    if (existingCert) {
      renderCertBanner(existingCert, `/verify.html?code=${encodeURIComponent(existingCert.certCode)}`);
    } else {
      certResultBox.innerHTML = '';
    }

    updateUserUI();
    renderLessons();
    if (!hasAccessToCourse(currentCourse && currentCourse.id)) {
      showLockedCourseStage();
    } else {
      resetPlayerUI('Chọn một bài học trong Khung chương trình bên dưới để xin Signed URL và phát video.');
    }
  }

  async function loadCourses() {
    const res = await fetch('/api/courses');
    const data = await res.json();
    courses = data.courses || [];

    courseSelect.innerHTML = courses
      .map(c => `<option value="${c.id}">${c.title}</option>`)
      .join('');

    const urlParams = new URLSearchParams(window.location.search);
    const requestedId = urlParams.get('courseId');
    currentCourse = courses.find(c => c.id === requestedId) || courses[0] || null;

    if (currentCourse) {
      courseSelect.value = currentCourse.id;
      updateCourseHeader();
    }
  }

  function updateCourseHeader() {
    if (!currentCourse) return;
    currentCourseTitle.textContent = currentCourse.title;
    currentCourseMeta.textContent =
      `GV: ${currentCourse.instructor} • Danh mục: ${currentCourse.category}`;
  }

  async function loadUserProgress() {
    if (!currentUser || !currentCourse || !authToken) return;
    const res = await fetch('/api/users/me', { headers: authHeaders() });
    const data = await res.json();
    if (res.ok) {
      currentUser = data.user;
      completedLessons = (data.progress && data.progress[currentCourse.id]) || [];

      const existingCert = (data.certificates || []).find(c => c.courseId === currentCourse.id);
      if (existingCert) {
        renderCertBanner(existingCert, `/verify.html?code=${encodeURIComponent(existingCert.certCode)}`);
      } else {
        certResultBox.innerHTML = '';
      }
    }
  }

  function renderCertBanner(cert, verifyUrl) {
    certResultBox.innerHTML = `
      <div class="cert-banner">
        <div style="font-weight:700; color:#166534; margin-bottom:4px;">✓ Chứng chỉ: ${cert.certCode}</div>
        <a href="${verifyUrl}" target="_blank" style="font-weight:700; color:#1d4ed8; text-decoration:none;">
          Mở phôi chứng chỉ &amp; Mã QR →
        </a>
      </div>
    `;
  }

  function renderLessons() {
    if (!currentCourse) return;
    const unlocked = hasAccessToCourse(currentCourse.id);
    lessonList.innerHTML = currentCourse.lessons
      .map((lesson, idx) => {
        const isTrial = !unlocked && isFreeTrialLesson(currentCourse, lesson.id);
        const lessonUnlocked = unlocked || isTrial;
        const isDone = completedLessons.includes(lesson.id);
        const isActive = currentLesson && currentLesson.id === lesson.id;
        return `
          <div class="lesson-card ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}" data-lesson-id="${lesson.id}">
            <div class="lesson-left">
              <div class="lesson-num">${!lessonUnlocked ? '🔒' : isDone ? '✓' : idx + 1}</div>
              <div>
                <div class="lesson-title">${lesson.title}</div>
                <div class="lesson-sub">Thời lượng: ${lesson.duration} • ${unlocked ? 'Bài giảng video' : isTrial ? 'Học thử miễn phí (Video + PDF + Từ vựng + Bài tập)' : 'Cần đăng ký khóa học để mở khóa'}</div>
              </div>
            </div>
            <span class="badge ${!lessonUnlocked ? 'badge-red' : isActive ? 'badge-amber' : isDone ? 'badge-green' : isTrial ? 'badge-green' : 'badge-blue'}">
              ${!lessonUnlocked ? 'Chưa mua' : isActive ? (isTrial ? 'Đang học thử' : 'Đang phát') : isDone ? 'Hoàn thành' : isTrial ? 'Học thử miễn phí' : 'Vào học'}
            </span>
          </div>
        `;
      })
      .join('');

    lessonList.querySelectorAll('.lesson-card').forEach(el => {
      el.addEventListener('click', () => {
        const lesson = currentCourse.lessons.find(l => l.id === el.dataset.lessonId);
        if (lesson) playLesson(lesson, false);
      });
    });

    const total = currentCourse.lessons.length;
    const doneCount = completedLessons.length;
    const percent = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    heroPercentText.textContent = `${percent}%`;
    progressText.textContent = `${doneCount}/${total} bài học`;
    progressFill.style.width = `${percent}%`;
    statPercent.textContent = `${percent}%`;
    statLessons.textContent = `${doneCount} / ${total}`;
    courseStatusPill.textContent = percent === 100 && total > 0 ? 'Đã hoàn thành' : 'Đang học';
    btnIssueCert.disabled = doneCount < total || total === 0;
    renderLessonResources();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function speakEnglishWord(word) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showAlert('Trình duyệt hiện tại không hỗ trợ phát âm tự động.', 'info');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = 'en-US';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      // Bỏ qua lỗi audio nếu trình duyệt chặn autoplay
    }
  }

  function getActiveLessonForResources() {
    if (!currentCourse || !Array.isArray(currentCourse.lessons) || !currentCourse.lessons.length) {
      return { lesson: null, index: 0 };
    }
    const target = currentLesson || currentCourse.lessons[0];
    const index = Math.max(0, currentCourse.lessons.findIndex(l => l.id === target.id));
    return { lesson: target, index };
  }

  function renderLessonResources() {
    if (!lessonResourcePanel) return;

    document.querySelectorAll('[data-resource-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.resourceTab === activeResourceTab);
    });

    if (!currentCourse || !currentUser) {
      lessonResourcePanel.innerHTML = `<p class="text-muted" style="font-size:0.9rem;">Đang tải tài liệu ôn tập...</p>`;
      return;
    }

    const { lesson, index } = getActiveLessonForResources();
    if (!lesson) {
      lessonResourcePanel.innerHTML = `<p class="text-muted">Khóa học này chưa có bài giảng.</p>`;
      return;
    }

    if (!hasLessonAccess(currentCourse, lesson.id)) {
      lessonResourcePanel.innerHTML = `
        <div style="text-align:center; padding: 14px 8px;">
          <p style="font-weight:700; color: var(--danger); margin-bottom:6px;">
            🔒 Tài liệu PDF, Bộ từ vựng &amp; Bài tập luyện thêm của bài này đang bị khóa
          </p>
          <p class="text-muted" style="font-size:0.86rem; margin-bottom:12px;">
            ${
              isFreeTrialCourse(currentCourse.id)
                ? `Khóa <strong>${escapeHtml(currentCourse.title)}</strong> chỉ miễn phí học thử <strong>2 bài đầu (Bài 1 &amp; Bài 2)</strong>. Đăng ký khóa học hoặc <strong>Gói Pro</strong> để mở các bài còn lại.`
                : `Vui lòng đăng ký khóa <strong>${escapeHtml(currentCourse.title)}</strong> hoặc nâng cấp <strong>Gói Pro</strong> để mở khóa toàn bộ học liệu.`
            }
          </p>
          <a href="/index.html?buyCourse=${encodeURIComponent(currentCourse.id)}" class="btn btn-orange btn-sm">
            Đăng ký mở khóa ngay →
          </a>
        </div>
      `;
      return;
    }

    const contentApi = window.EDUPREP_CONTENT;
    const content = contentApi
      ? contentApi.getLessonContent(currentCourse, lesson, index)
      : { summary: '', chapters: [], vocabulary: [], quiz: [] };

    if (activeResourceTab === 'pdf') {
      const pdfViewUrl = `/api/courses/${encodeURIComponent(currentCourse.id)}/lessons/${encodeURIComponent(lesson.id)}/pdf?token=${encodeURIComponent(authToken)}`;
      const pdfDownloadUrl = `${pdfViewUrl}&download=1`;

      lessonResourcePanel.innerHTML = `
        <div class="resource-head">
          <div>
            <span class="badge badge-orange">Slide tóm tắt PDF • ${escapeHtml(lesson.id.toUpperCase())}</span>
            <h4 style="margin-top:6px; color: var(--primary-dark);">${escapeHtml(lesson.title)}</h4>
          </div>
          <div class="flex-row">
            <a href="${pdfViewUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">
              👁️ Mở xem PDF ↗
            </a>
            <a href="${pdfDownloadUrl}" class="btn btn-orange btn-sm">
              ⬇️ Tải file PDF
            </a>
          </div>
        </div>
        <p style="font-size:0.9rem; color: var(--text-secondary);">${escapeHtml(content.summary)}</p>
        <div class="pdf-chapter-list">
          ${(content.chapters || [])
            .map(
              ch => `
            <div class="pdf-chapter-item">
              <strong style="color: var(--primary);">${escapeHtml(ch.title)}</strong>
              <div style="margin-top:4px; color: var(--text-secondary);">• ${(ch.bullets || []).map(escapeHtml).join('<br>• ')}</div>
              <div style="margin-top:5px; font-size:0.83rem; color: var(--orange-dark);">💡 ${escapeHtml(ch.tip)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
      return;
    }

    if (activeResourceTab === 'vocab') {
      const vocab = content.vocabulary || [];
      lessonResourcePanel.innerHTML = `
        <div class="resource-head">
          <div>
            <span class="badge badge-blue">Bộ từ vựng trọng tâm • ${vocab.length} từ học thuật</span>
            <h4 style="margin-top:6px; color: var(--primary-dark);">${escapeHtml(lesson.title)}</h4>
          </div>
          <span class="text-muted" style="font-size:0.82rem;">Bấm nút 🔊 để nghe phát âm tiếng Anh chuẩn</span>
        </div>
        <div class="vocab-grid">
          ${vocab
            .map(
              v => `
            <div class="vocab-card">
              <div class="vocab-word-row">
                <div>
                  <span class="vocab-word">${escapeHtml(v.word)}</span>
                  <span class="text-muted" style="font-size:0.8rem;">(${escapeHtml(v.pos)})</span>
                </div>
                <button type="button" class="btn btn-peach btn-sm" data-speak-word="${escapeHtml(v.word)}" title="Nghe phát âm">
                  🔊 Nghe
                </button>
              </div>
              <div class="vocab-ipa">${escapeHtml(v.ipa)}</div>
              <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
              <div class="vocab-example">“${escapeHtml(v.example)}”</div>
            </div>
          `
            )
            .join('')}
        </div>
      `;

      lessonResourcePanel.querySelectorAll('[data-speak-word]').forEach(btn => {
        btn.addEventListener('click', () => speakEnglishWord(btn.dataset.speakWord));
      });
      return;
    }

    if (activeResourceTab === 'practice') {
      const quiz = content.quiz || [];
      const key = `${currentCourse.id}:${lesson.id}`;
      if (!lessonQuizState[key]) {
        lessonQuizState[key] = { picks: {}, submitted: false };
      }
      const qState = lessonQuizState[key];
      const letters = ['A', 'B', 'C', 'D'];
      const correctCount = qState.submitted
        ? quiz.filter((q, idx) => qState.picks[idx] === q.answer).length
        : 0;

      lessonResourcePanel.innerHTML = `
        <div class="resource-head">
          <div>
            <span class="badge badge-green">Bài tập luyện thêm • ${quiz.length} câu hỏi</span>
            <h4 style="margin-top:6px; color: var(--primary-dark);">${escapeHtml(lesson.title)}</h4>
          </div>
          ${
            qState.submitted
              ? `<span class="badge ${correctCount === quiz.length ? 'badge-green' : 'badge-orange'}">Kết quả: ${correctCount} / ${quiz.length} câu đúng</span>`
              : `<span class="text-muted" style="font-size:0.82rem;">Chọn đáp án rồi bấm Chấm điểm</span>`
          }
        </div>
        <div class="quiz-list">
          ${quiz
            .map((q, qIdx) => {
              const picked = qState.picks[qIdx];
              return `
              <div class="quiz-card">
                <div class="quiz-q">Câu ${qIdx + 1}: ${escapeHtml(q.q)}</div>
                <div class="quiz-options">
                  ${(q.options || [])
                    .map((opt, oIdx) => {
                      let cls = 'quiz-opt-btn';
                      if (qState.submitted) {
                        if (oIdx === q.answer) cls += ' correct';
                        else if (picked === oIdx && picked !== q.answer) cls += ' wrong';
                      } else if (picked === oIdx) {
                        cls += ' selected';
                      }
                      return `
                        <button type="button" class="${cls}" data-quiz-q="${qIdx}" data-quiz-o="${oIdx}" ${qState.submitted ? 'disabled' : ''}>
                          <strong>${letters[oIdx]}.</strong>
                          <span>${escapeHtml(opt)}</span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
                ${
                  qState.submitted
                    ? `<div class="quiz-explain"><strong>Giải thích:</strong> ${escapeHtml(q.explain)}</div>`
                    : ''
                }
              </div>
            `;
            })
            .join('')}
        </div>
        <div class="action-bar mt-2">
          ${
            qState.submitted
              ? `<button type="button" id="btnResetLessonQuiz" class="btn btn-outline btn-sm">↺ Làm lại bài tập</button>`
              : `<button type="button" id="btnSubmitLessonQuiz" class="btn btn-orange btn-sm">✓ Nộp bài &amp; Chấm điểm</button>`
          }
        </div>
      `;

      lessonResourcePanel.querySelectorAll('[data-quiz-q]').forEach(btn => {
        btn.addEventListener('click', () => {
          const qi = Number(btn.dataset.quizQ);
          const oi = Number(btn.dataset.quizO);
          qState.picks[qi] = oi;
          renderLessonResources();
        });
      });

      const submitBtn = document.getElementById('btnSubmitLessonQuiz');
      if (submitBtn) {
        submitBtn.addEventListener('click', () => {
          if (Object.keys(qState.picks).length < quiz.length) {
            return showAlert('Vui lòng chọn đủ đáp án cho tất cả câu hỏi trước khi chấm điểm.', 'info');
          }
          qState.submitted = true;
          hideAlert();
          renderLessonResources();
        });
      }

      const resetBtn = document.getElementById('btnResetLessonQuiz');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          lessonQuizState[key] = { picks: {}, submitted: false };
          renderLessonResources();
        });
      }
    }
  }

  async function playLesson(lesson, forceTakeover = false) {
    if (!currentUser || !authToken) {
      return showAlert('Vui lòng đăng nhập tài khoản trước khi học.', 'danger');
    }

    stopTimers();
    currentLesson = lesson;
    renderLessons();
    btnTakeover.style.display = 'none';

    const signRes = await fetch('/api/video/sign', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        courseId: currentCourse.id,
        lessonId: lesson.id,
        deviceId,
        forceTakeover
      })
    });
    const signData = await signRes.json();

    if (signRes.status === 403) {
      isPlaying = false;
      lockStatusBadge.className = 'badge badge-red';
      lockStatusBadge.textContent = 'Không có quyền (403)';
      statSession.textContent = 'Bị chặn 403';
      videoStage.innerHTML = `<p style="color:#f87171; font-weight:600;">🔒 ${signData.message}</p>`;
      return showAlert(`HTTP 403: ${signData.message}`, 'danger');
    }

    if (signRes.status === 409) {
      return showConflictWarning(signData.message, lesson);
    }

    if (!signRes.ok) {
      return showAlert(signData.message || 'Không thể cấp Signed URL.', 'danger');
    }

    currentSignedUrl = signData.signedUrl;
    expiresAt = signData.expires;
    signedUrlBox.textContent = currentSignedUrl;
    btnTestTamper.disabled = false;
    btnTestExpired.disabled = false;
    btnStopVideo.disabled = false;
    btnMarkComplete.disabled = !hasAccessToCourse(currentCourse.id);

    // Đồng bộ Signed URL lên thanh địa chỉ để F5 giữ nguyên bài học / dán lại khi hết hạn hiện cảnh báo 403
    updateAddressBarWithSignedUrl({
      courseId: currentCourse.id,
      lessonId: lesson.id,
      userId: currentUser.id,
      devId: signData.deviceId || deviceId,
      expires: signData.expires,
      sig: signData.sig
    });

    const streamRes = await fetch(currentSignedUrl, { headers: { Range: 'bytes=0-1' } });
    if (!streamRes.ok) {
      const err = await streamRes.json().catch(() => ({}));
      return showSignedUrlWarning(streamRes.status, err, lesson);
    }

    await renderStreamContent(streamRes, currentSignedUrl);

    isPlaying = true;
    lockStatusBadge.className = 'badge badge-green';
    lockStatusBadge.textContent = 'Đang phát (1 thiết bị)';
    statSession.textContent = 'Hợp lệ (1/1)';
    heartbeatTimeText.textContent = new Date().toLocaleTimeString('vi-VN');
    hideAlert();
    startTimers();
  }

  async function verifySignedUrlFromAddressBar() {
    const params = new URLSearchParams(window.location.search);
    const hasSignedParams = params.has('expires') || params.has('sig');
    if (!hasSignedParams || !currentCourse || !currentUser) return false;

    const lessonId = params.get('lessonId') || (currentCourse.lessons[0] && currentCourse.lessons[0].id);
    const userId = params.get('userId') || currentUser.id;
    const urlDeviceId = params.get('deviceId') || deviceId;
    const expires = params.get('expires') || '';
    const sig = params.get('sig') || '';
    const lesson = (currentCourse.lessons || []).find(l => l.id === lessonId) || currentCourse.lessons[0] || null;

    if (!lesson) return false;
    currentLesson = lesson;
    renderLessons();

    const streamUrl =
      `/api/video/stream?userId=${encodeURIComponent(userId)}` +
      `&courseId=${encodeURIComponent(currentCourse.id)}` +
      `&lessonId=${encodeURIComponent(lesson.id)}` +
      `&deviceId=${encodeURIComponent(urlDeviceId)}` +
      `&expires=${encodeURIComponent(expires)}` +
      `&sig=${encodeURIComponent(sig)}`;

    currentSignedUrl = streamUrl;
    expiresAt = Number(expires) || 0;
    signedUrlBox.textContent = streamUrl;

    const streamRes = await fetch(streamUrl, { headers: { Range: 'bytes=0-1' } });
    if (streamRes.status === 403) {
      const err = await streamRes.json().catch(() => ({}));
      showSignedUrlWarning(403, err, lesson);
      return true;
    }

    if (streamRes.status === 409) {
      // Nếu là cùng 1 tab bấm F5 (beforeunload vừa giải phóng phiên) và link vẫn còn hạn -> cấp lại phiên mượt mà
      if (urlDeviceId === deviceId && Date.now() <= Number(expires)) {
        await playLesson(lesson, true);
        return true;
      }
      const err = await streamRes.json().catch(() => ({}));
      showConflictWarning(err.message || 'Tài khoản đang phát video trên thiết bị khác.', lesson);
      return true;
    }

    if (!streamRes.ok) {
      const err = await streamRes.json().catch(() => ({}));
      showSignedUrlWarning(streamRes.status, err, lesson);
      return true;
    }

    // Signed URL trên thanh địa chỉ vẫn còn hạn & hợp lệ -> tải lại bài học đó ngay
    btnTestTamper.disabled = false;
    btnTestExpired.disabled = false;
    btnStopVideo.disabled = false;
    btnMarkComplete.disabled = !hasAccessToCourse(currentCourse.id);
    await renderStreamContent(streamRes, streamUrl);
    isPlaying = true;
    lockStatusBadge.className = 'badge badge-green';
    lockStatusBadge.textContent = 'Đang phát (1 thiết bị)';
    statSession.textContent = 'Hợp lệ (1/1)';
    heartbeatTimeText.textContent = new Date().toLocaleTimeString('vi-VN');
    hideAlert();
    startTimers();
    return true;
  }

  function startTimers() {
    countdownTimer = setInterval(() => {
      const remain = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      ttlCountdown.textContent = `${remain}s`;
      ttlCountdown.className = remain === 0 ? 'badge badge-red' : 'badge badge-amber';
    }, 1000);

    heartbeatTimer = setInterval(async () => {
      if (!currentUser || !isPlaying || !authToken) return;
      try {
        const res = await fetch('/api/video/heartbeat', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ deviceId })
        });

        if (res.status === 409) {
          const data = await res.json();
          stopTimers();
          isPlaying = false;
          lockStatusBadge.className = 'badge badge-red';
          lockStatusBadge.textContent = 'Phiên bị ngắt (409)';
          statSession.textContent = 'Bị ngắt 409';
          videoStage.innerHTML = `<p style="color:#f87171; font-weight:600;">🚫 ${data.message}</p>`;
          btnTakeover.style.display = 'inline-flex';
          btnStopVideo.disabled = true;
          showAlert(`HTTP 409: ${data.message}`, 'danger');
          return;
        }

        if (res.ok) {
          heartbeatTimeText.textContent = new Date().toLocaleTimeString('vi-VN');
        }
      } catch {
        // Giữ nguyên khi tạm mất kết nối
      }
    }, 5000);
  }

  // ==================== TABS & EVENT LISTENERS ====================

  document.querySelectorAll('.inner-tab').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      document.querySelectorAll('.inner-tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      tabBtn.classList.add('active');
      const target = document.getElementById(tabBtn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  document.querySelectorAll('[data-resource-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeResourceTab = btn.dataset.resourceTab;
      renderLessonResources();
    });
  });

  if (btnLogoutPlayer) {
    btnLogoutPlayer.addEventListener('click', async () => {
      await releaseCurrentDeviceSession();
      sessionStorage.removeItem('eduprep_jwt');
      sessionStorage.removeItem('eduprep_user');
      localStorage.removeItem('eduprep_jwt');
      localStorage.removeItem('eduprep_user');
      window.location.replace('/login.html');
    });
  }

  courseSelect.addEventListener('change', async e => {
    await releaseCurrentDeviceSession();
    currentCourse = courses.find(c => c.id === e.target.value) || null;
    currentLesson = null;
    if (currentCourse) resetAddressBarToCourse(currentCourse.id);
    updateCourseHeader();
    resetPlayerUI('Đã chuyển khóa học. Chọn một bài học trong Khung chương trình bên dưới để phát.');
    await loadUserProgress();
    renderLessons();
    if (!hasAccessToCourse(currentCourse && currentCourse.id)) {
      showLockedCourseStage();
    }
    if (currentCourse) trackPageView(currentCourse.id);
  });

  btnTakeover.addEventListener('click', () => {
    if (currentLesson) playLesson(currentLesson, true);
  });

  btnStopVideo.addEventListener('click', async () => {
    await releaseCurrentDeviceSession();
    resetPlayerUI('Đã dừng phát video và giải phóng khóa thiết bị.');
    showAlert('Đã dừng phát và giải phóng phiên thiết bị hiện tại.', 'info');
  });

  btnTestTamper.addEventListener('click', async () => {
    if (!currentSignedUrl) return;
    const tamperedUrl = currentSignedUrl.slice(0, -4) + 'ffff';
    const res = await fetch(tamperedUrl);
    const data = await res.json();
    showAlert(`Test sửa chữ ký → HTTP ${res.status} (${data.error}): ${data.message}`, 'danger');
  });

  btnTestExpired.addEventListener('click', async () => {
    if (!currentSignedUrl) return;
    const expiredUrl = currentSignedUrl.replace(/expires=\d+/, `expires=${Date.now() - 5000}`);
    const res = await fetch(expiredUrl);
    const data = await res.json();
    showAlert(`Test URL hết hạn → HTTP ${res.status} (${data.error}): ${data.message}`, 'danger');
  });

  btnMarkComplete.addEventListener('click', async () => {
    if (!currentUser || !currentCourse || !currentLesson) return;
    const res = await fetch('/api/courses/progress', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        courseId: currentCourse.id,
        lessonId: currentLesson.id
      })
    });
    const data = await res.json();
    if (!res.ok) {
      return showAlert(data.message || data.error || 'Không thể lưu tiến độ.', 'danger');
    }
    completedLessons = data.completedLessons || [];
    renderLessons();
    showAlert(`Đã đánh dấu hoàn thành "${currentLesson.title}" (${data.progressPercent}%).`, 'success');
  });

  btnIssueCert.addEventListener('click', async () => {
    if (!currentUser || !currentCourse) return;
    const res = await fetch('/api/certificates/issue', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ courseId: currentCourse.id })
    });
    const data = await res.json();
    if (!res.ok) {
      return showAlert(data.message || data.error || 'Chưa đủ điều kiện cấp chứng chỉ.', 'danger');
    }
    renderCertBanner(data.certificate, data.verifyUrl);
    showAlert(`Cấp chứng chỉ điện tử thành công: ${data.certificate.certCode}`, 'success');
  });

  window.addEventListener('beforeunload', () => {
    if (currentUser && isPlaying && authToken && navigator.sendBeacon) {
      const payload = new Blob(
        [JSON.stringify({ deviceId, token: authToken })],
        { type: 'application/json' }
      );
      navigator.sendBeacon('/api/video/stop', payload);
    }
  });

  (async function init() {
    await loadCourses();
    await restoreSessionFromStorage();
    const handledFromUrl = await verifySignedUrlFromAddressBar();
    if (!handledFromUrl && currentCourse) {
      trackPageView(currentCourse.id);
    }
  })();
})();
