(() => {
  // ==================== TRẠNG THÁI & LƯU TRỮ ĐỒNG BỘ TOÀN HỆ THỐNG ====================
  const STORAGE_KEYS = {
    JWT: 'eduprep_jwt',
    USER: 'eduprep_user',
    CART: 'eduprep_cart',
    REF: 'eduprep_ref_code',
    UTM_SOURCE: 'eduprep_utm_source',
    UTM_CAMPAIGN: 'eduprep_utm_campaign'
  };

  // Bắt buộc đăng nhập theo phiên trình duyệt (sessionStorage) mỗi khi mở ứng dụng
  localStorage.removeItem(STORAGE_KEYS.JWT);
  localStorage.removeItem(STORAGE_KEYS.USER);
  if (!sessionStorage.getItem(STORAGE_KEYS.JWT)) {
    const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${redirectTarget}`);
    return;
  }

  const state = {
    serverStage: 'stage-1',
    token: sessionStorage.getItem(STORAGE_KEYS.JWT) || '',
    user: loadSessionJSON(STORAGE_KEYS.USER, null),
    progress: {},
    certificates: [],
    courses: [],
    memberships: [],
    cart: loadJSON(STORAGE_KEYS.CART, []),
    userOrders: [],
    adminOrders: [],
    activePendingOrder: null, // Đơn hàng đang hiển thị VietQR
    utmSource: 'direct',
    utmCampaign: null,
    refCode: localStorage.getItem(STORAGE_KEYS.REF) || '',
    deviceType: detectDeviceType()
  };

  function loadSessionJSON(key, fallback) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveAuth(user, token = '') {
    state.user = user;
    state.token = token || '';
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.JWT);
    if (user) {
      sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.USER);
    }
    if (token) {
      sessionStorage.setItem(STORAGE_KEYS.JWT, token);
    } else if (!user) {
      sessionStorage.removeItem(STORAGE_KEYS.JWT);
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.cart));
    renderCartBadges();
  }

  function detectDeviceType() {
    const w = window.innerWidth || 1200;
    if (w <= 640) return 'mobile';
    if (w <= 1024) return 'tablet';
    return 'desktop';
  }

  function formatVND(amount) {
    return (Number(amount) || 0).toLocaleString('vi-VN') + 'đ';
  }

  function formatDate(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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
    const headers = {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {})
    };
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Lỗi HTTP ${res.status}`);
    }
    return data;
  }

  // ==================== UTM, AFFILIATE REF & EVENT TRACKING ====================

  async function captureAttributionAndTrackLanding() {
    const params = new URLSearchParams(window.location.search);
    const urlRef = (params.get('ref') || '').trim().toUpperCase();
    const urlUtmSource = (params.get('utm_source') || '').trim();
    const urlUtmCampaign = (params.get('utm_campaign') || '').trim();
    const urlSearch = (params.get('q') || '').trim();
    const buyCourse = (params.get('buyCourse') || '').trim();
    const buyPlan = (params.get('buyPlan') || '').trim();

    if (urlUtmSource) {
      state.utmSource = urlUtmSource;
      sessionStorage.setItem(STORAGE_KEYS.UTM_SOURCE, urlUtmSource);
    } else {
      state.utmSource =
        sessionStorage.getItem(STORAGE_KEYS.UTM_SOURCE) || (urlRef ? 'affiliate' : 'direct');
    }

    if (urlUtmCampaign) {
      state.utmCampaign = urlUtmCampaign;
      sessionStorage.setItem(STORAGE_KEYS.UTM_CAMPAIGN, urlUtmCampaign);
    } else {
      state.utmCampaign = sessionStorage.getItem(STORAGE_KEYS.UTM_CAMPAIGN) || null;
    }

    if (urlRef) {
      state.refCode = urlRef;
      localStorage.setItem(STORAGE_KEYS.REF, urlRef);
      // Đếm click Affiliate mỗi phiên truy cập mới qua link ?ref=
      const clickKey = `eduprep_ref_clicked_${urlRef}`;
      if (!sessionStorage.getItem(clickKey)) {
        sessionStorage.setItem(clickKey, '1');
        apiFetch('/api/marketing/affiliates/click', {
          method: 'POST',
          body: JSON.stringify({
            refCode: urlRef,
            utmSource: state.utmSource,
            utmCampaign: state.utmCampaign,
            deviceType: state.deviceType,
            landingPage: window.location.pathname + window.location.search
          })
        }).catch(() => {});
      }
    }

    if (urlSearch) {
      const searchInput = document.getElementById('searchKeyword');
      if (searchInput) searchInput.value = urlSearch;
    }

    updateAttributionUI();

    trackEvent('page_view', {
      path: window.location.pathname + window.location.search
    });

    // Hỗ trợ chuyển thẳng từ trang Thi thử SEO (Gợi ý khóa học -> Mua ngay)
    return { buyCourse, buyPlan };
  }

  function updateAttributionUI() {
    document.getElementById('heroUtmText').textContent = state.utmSource || 'direct';
    document.getElementById('heroRefText').textContent = state.refCode || 'Không có';
    document.getElementById('heroDeviceText').textContent = state.deviceType;

    const refBanner = document.getElementById('refBanner');
    const refBadge = document.getElementById('activeRefCodeBadge');
    const checkoutRefInput = document.getElementById('checkoutRefInput');

    if (state.refCode) {
      refBanner.classList.remove('hidden');
      refBadge.textContent = state.refCode;
    } else {
      refBanner.classList.add('hidden');
    }
    if (checkoutRefInput) {
      checkoutRefInput.value = state.refCode || '';
    }
  }

  function trackEvent(eventName, extra = {}) {
    const payload = {
      eventName,
      userId: state.user ? state.user.id : null,
      courseId: extra.courseId || null,
      orderId: extra.orderId || null,
      amount: extra.amount !== undefined ? extra.amount : null,
      utmSource: state.utmSource || 'direct',
      utmCampaign: state.utmCampaign || null,
      refCode: state.refCode || null,
      deviceType: state.deviceType,
      path: extra.path || window.location.pathname
    };
    fetch('/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(state.token ? { Authorization: `Bearer ${state.token}` } : {})
      },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  // ==================== SCHEMA MARKUP JSON-LD ĐỘNG CHO KHÓA HỌC & GÓI ====================

  function injectCatalogJsonLd() {
    const scriptEl = document.getElementById('dynamicCatalogJsonLd');
    if (!scriptEl) return;

    const courseItems = state.courses.slice(0, 20).map((course, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': ['Course', 'Product'],
        '@id': `http://localhost:3000/#course-${course.id}`,
        name: course.title,
        description: course.description || course.title,
        brand: {
          '@type': 'Brand',
          name: 'EduPrep VN'
        },
        provider: {
          '@type': 'Organization',
          name: 'EduPrep VN',
          sameAs: 'http://localhost:3000/'
        },
        offers: {
          '@type': 'Offer',
          price: course.price,
          priceCurrency: 'VND',
          availability: 'https://schema.org/InStock',
          category: course.category
        }
      }
    }));

    const planItems = state.memberships.map((plan, idx) => ({
      '@type': 'ListItem',
      position: courseItems.length + idx + 1,
      item: {
        '@type': 'Product',
        '@id': `http://localhost:3000/#plan-${plan.id}`,
        name: plan.name,
        description: (plan.features || []).join('. '),
        brand: {
          '@type': 'Brand',
          name: 'EduPrep VN'
        },
        offers: {
          '@type': 'Offer',
          price: plan.price,
          priceCurrency: 'VND',
          availability: 'https://schema.org/InStock'
        }
      }
    }));

    scriptEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Danh sách Khóa học & Gói Thành Viên EduPrep VN',
      numberOfItems: courseItems.length + planItems.length,
      itemListElement: [...courseItems, ...planItems]
    });
  }

  // ==================== TẢI DỮ LIỆU CATALOG & HỒ SƠ ====================

  async function checkServerStage() {
    try {
      const health = await apiFetch('/api/health');
      state.serverStage = health.stage || 'stage-1';
    } catch {
      state.serverStage = 'stage-1';
    }
  }

  async function loadCatalog() {
    const data = await apiFetch('/api/courses');
    state.courses = Array.isArray(data.courses) ? data.courses : [];
    state.memberships = Array.isArray(data.memberships) ? data.memberships : [];

    // Đồng bộ lại giỏ hàng theo đúng đơn giá mới nhất (Gói Pro Tháng/Năm & Mua lẻ khóa học)
    if (Array.isArray(state.cart) && state.cart.length > 0) {
      state.cart = state.cart
        .filter(item => item && ['course', 'monthly', 'yearly'].includes(item.type))
        .map(item => resolveCartItem(item.type, item.itemId))
        .filter(Boolean);
      saveCart();
    }

    populateFilterOptions();
    renderMemberships();
    renderCourses();
    injectCatalogJsonLd();
  }

  async function refreshUserProfile() {
    if (!state.user || !state.user.id) {
      state.progress = {};
      state.certificates = [];
      renderAuthUI();
      return;
    }

    try {
      const data = await apiFetch(`/api/users/me?userId=${encodeURIComponent(state.user.id)}`);
      if (data.user) {
        saveAuth(data.user, state.token);
      }
      state.progress = data.progress || {};
      state.certificates = data.certificates || [];
    } catch {
      // Nếu JWT hết hạn hoặc không hợp lệ -> xóa phiên và quay về trang đăng nhập
      saveAuth(null, '');
      const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login.html?redirect=${redirectTarget}`);
      return;
    }
    renderAuthUI();
    renderMemberships();
    renderCourses();
  }

  const FREE_TRIAL_COURSE_IDS = ['c1', 'c2']; // Miễn phí học thử 2 bài đầu của khóa Mất gốc & IELTS 4.0

  function hasFreeTrial(courseId) {
    return FREE_TRIAL_COURSE_IDS.includes(courseId);
  }

  function hasAccessToCourse(courseId) {
    if (!state.user) return false;
    if (state.user.role === 'admin') return true;
    if (state.user.membership === 'monthly' || state.user.membership === 'yearly') return true;
    return Array.isArray(state.user.purchasedCourses) && state.user.purchasedCourses.includes(courseId);
  }

  // ==================== RENDER GIAO DIỆN AUTH & HERO & SIDEBAR ====================

  function renderAuthUI() {
    const navAvatar = document.getElementById('navUserAvatar');
    const navName = document.getElementById('navUserName');
    const heroRolePill = document.getElementById('heroRolePill');
    const heroProgressLabel = document.getElementById('heroProgressLabel');
    const heroProgressFill = document.getElementById('heroProgressFill');
    const heroAccessSummary = document.getElementById('heroAccessSummary');

    const sidebarPlanBadge = document.getElementById('sidebarPlanBadge');
    const sideStatPlan = document.getElementById('sideStatPlan');
    const sideStatCourses = document.getElementById('sideStatCourses');
    const sideStatLessons = document.getElementById('sideStatLessons');
    const sideStatCerts = document.getElementById('sideStatCerts');

    if (!state.user) {
      navAvatar.textContent = 'KH';
      navName.textContent = 'Đăng nhập';
      heroRolePill.textContent = 'Khách truy cập';
      heroProgressLabel.textContent = 'Tiến độ học tập: 0%';
      heroProgressFill.style.width = '0%';
      heroAccessSummary.textContent = 'Đăng nhập để lưu tiến độ & nhận chứng chỉ QR';

      sidebarPlanBadge.textContent = 'Khách';
      sideStatPlan.textContent = 'Chưa có';
      sideStatCourses.textContent = '0';
      sideStatLessons.textContent = '0';
      sideStatCerts.textContent = '0';
      updateAdminVisibility();
      return;
    }

    const initials = state.user.name
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map(w => w[0].toUpperCase())
      .join('');
    navAvatar.textContent = initials || 'HV';
    navName.textContent = state.user.name;

    const planMap = {
      yearly: 'Pro Năm',
      monthly: 'Pro Tháng',
      none: 'Gói Mua lẻ'
    };
    const planLabel = planMap[state.user.membership] || 'Gói Mua lẻ';
    heroRolePill.textContent = state.user.role === 'admin' ? 'Quản trị viên (Admin)' : planLabel;
    sidebarPlanBadge.textContent = state.user.role === 'admin' ? 'Admin' : planLabel;
    sideStatPlan.textContent = state.user.membership === 'yearly'
      ? 'Pro Năm'
      : state.user.membership === 'monthly'
        ? 'Pro Tháng'
        : 'Gói Mua lẻ';

    const unlockedCount =
      state.user.membership === 'yearly' || state.user.membership === 'monthly' || state.user.role === 'admin'
        ? state.courses.length
        : (state.user.purchasedCourses || []).length;

    let completedLessonsCount = 0;
    let totalLessonsInUnlocked = 0;
    for (const c of state.courses) {
      const doneArr = (state.progress && state.progress[c.id]) || [];
      completedLessonsCount += doneArr.length;
      if (hasAccessToCourse(c.id)) {
        totalLessonsInUnlocked += (c.lessons || []).length;
      }
    }

    const pct =
      totalLessonsInUnlocked > 0
        ? Math.min(100, Math.round((completedLessonsCount / totalLessonsInUnlocked) * 100))
        : 0;

    heroProgressLabel.textContent = `Tiến độ học tập: ${pct}%`;
    heroProgressFill.style.width = `${pct}%`;
    heroAccessSummary.textContent = `Đã mở khóa ${unlockedCount}/${state.courses.length} khóa • Hoàn thành ${completedLessonsCount} bài`;

    sideStatCourses.textContent = `${unlockedCount}/${state.courses.length}`;
    sideStatLessons.textContent = String(completedLessonsCount);
    sideStatCerts.textContent = String((state.certificates || []).length);

    updateAdminVisibility();
  }

  function renderCartBadges() {
    const count = state.cart.length;
    document.getElementById('cartCountBadge').textContent = String(count);
    document.getElementById('sidebarCartCount').textContent = String(count);
  }

  // ==================== GÓI THÀNH VIÊN & LỌC ĐA TIÊU CHÍ KHÓA HỌC ====================

  function populateFilterOptions() {
    const catSelect = document.getElementById('filterCategory');
    const instSelect = document.getElementById('filterInstructor');
    const currentCat = catSelect.value;
    const currentInst = instSelect.value;

    const categories = [...new Set(state.courses.map(c => c.category).filter(Boolean))].sort();
    const instructors = [...new Set(state.courses.map(c => c.instructor).filter(Boolean))].sort();

    catSelect.innerHTML =
      '<option value="all">Tất cả danh mục</option>' +
      categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');

    instSelect.innerHTML =
      '<option value="all">Tất cả giảng viên</option>' +
      instructors.map(i => `<option value="${escapeHtml(i)}">${escapeHtml(i)}</option>`).join('');

    if (categories.includes(currentCat)) catSelect.value = currentCat;
    if (instructors.includes(currentInst)) instSelect.value = currentInst;
  }

  function renderMemberships() {
    const grid = document.getElementById('membershipGrid');
    if (!grid) return;

    grid.innerHTML = state.memberships
      .map(plan => {
        const isYearly = plan.id === 'yearly';
        const isOwned =
          state.user &&
          (state.user.membership === plan.id ||
            (state.user.membership === 'yearly' && plan.id === 'monthly'));

        return `
          <article class="plan-card card-hover ${isYearly ? 'plan-featured' : ''}">
            <div>
              <span class="ribbon-tag ${isYearly ? '' : 'ribbon-blue'}">
                ${isYearly ? '★ Tiết kiệm >60% so với mua lẻ • Đề xuất nhất' : 'Linh hoạt 30 ngày'}
              </span>
              <h3 style="font-size: 1.2rem; color: var(--primary-dark); font-weight: 800;">
                ${escapeHtml(plan.name)}
              </h3>
              <div class="plan-price">
                ${formatVND(plan.price)}
                <small>/ ${plan.durationDays} ngày</small>
              </div>
              <ul class="plan-features">
                ${(plan.features || []).map(f => `<li>${escapeHtml(f)}</li>`).join('')}
              </ul>
            </div>

            <div class="flex-row">
              ${
                isOwned
                  ? `<a href="/course.html" class="btn btn-success btn-block">✓ Đang kích hoạt — Vào Phòng học</a>`
                  : `
                    <button type="button" class="btn ${isYearly ? 'btn-orange' : 'btn-primary'}" style="flex:1;" data-buy-now-type="${escapeHtml(plan.id)}" data-buy-now-id="${escapeHtml(plan.id)}">
                      Đăng ký VietQR ngay
                    </button>
                    <button type="button" class="btn btn-peach" data-add-cart-type="${escapeHtml(plan.id)}" data-add-cart-id="${escapeHtml(plan.id)}">
                      + Giỏ
                    </button>
                  `
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function getFilteredAndSortedCourses() {
    const keyword = (document.getElementById('searchKeyword').value || '').trim().toLowerCase();
    const category = document.getElementById('filterCategory').value;
    const priceRange = document.getElementById('filterPrice').value;
    const instructor = document.getElementById('filterInstructor').value;
    const sortOrder = document.getElementById('sortOrder').value;

    let list = state.courses.filter(course => {
      if (keyword) {
        const haystack = `${course.title} ${course.description || ''} ${course.instructor || ''} ${course.category || ''}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      if (category !== 'all' && course.category !== category) return false;
      if (instructor !== 'all' && course.instructor !== instructor) return false;

      const price = Number(course.price) || 0;
      if (priceRange === 'under2m' && price >= 2000000) return false;
      if (priceRange === '2mto4m' && (price < 2000000 || price > 4000000)) return false;
      if (priceRange === 'over4m' && price <= 4000000) return false;

      return true;
    });

    if (sortOrder === 'price-asc') {
      list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortOrder === 'price-desc') {
      list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    } else if (sortOrder === 'lessons-desc') {
      list.sort((a, b) => ((b.lessons || []).length) - ((a.lessons || []).length));
    } else if (sortOrder === 'title-asc') {
      list.sort((a, b) => String(a.title).localeCompare(String(b.title), 'vi'));
    }

    return list;
  }

  function renderCourses() {
    const grid = document.getElementById('courseGrid');
    const countText = document.getElementById('courseCountText');
    if (!grid) return;

    const filtered = getFilteredAndSortedCourses();
    countText.textContent = `Hiển thị ${filtered.length} / ${state.courses.length} khóa học phù hợp tiêu chí`;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 36px;">
          <h3 style="color: var(--primary-dark); margin-bottom: 8px;">Không tìm thấy khóa học phù hợp</h3>
          <p class="text-muted mb-2">Hãy thử nới rộng khoảng giá hoặc đặt lại bộ lọc tìm kiếm.</p>
          <button type="button" class="btn btn-orange" id="btnEmptyReset">Xem toàn bộ khóa học</button>
        </div>
      `;
      const btnEmpty = document.getElementById('btnEmptyReset');
      if (btnEmpty) btnEmpty.addEventListener('click', resetFilters);
      return;
    }

    grid.innerHTML = filtered
      .map(course => {
        const unlocked = hasAccessToCourse(course.id);
        const lessons = Array.isArray(course.lessons) ? course.lessons : [];
        const previewLessons = lessons.slice(0, 2);
        const doneList = (state.progress && state.progress[course.id]) || [];

        return `
          <article class="course-card card-hover">
            <div>
              <div class="flex-between">
                <span class="ribbon-tag ${course.category === 'Luyện thi ĐH' ? 'ribbon-blue' : ''}">
                  ${escapeHtml(course.category || 'Khóa học')}
                </span>
                ${
                  unlocked
                    ? `<span class="badge badge-green">Đã mở khóa (${doneList.length}/${lessons.length} bài)</span>`
                    : hasFreeTrial(course.id)
                      ? `<span class="badge badge-green">🎁 Học thử 2 bài đầu</span>`
                      : `<span class="badge badge-slate">${lessons.length} bài giảng</span>`
                }
              </div>

              <h3 class="course-title">${escapeHtml(course.title)}</h3>
              <div class="course-meta">
                <span>GV: <strong>${escapeHtml(course.instructor || 'EduPrep')}</strong></span>
                <span>•</span>
                <span>Mã: <code>${escapeHtml(course.id)}</code></span>
              </div>
              <p class="text-muted" style="font-size: 0.87rem; margin-bottom: 12px;">
                ${escapeHtml(course.description || '')}
              </p>

              <!-- Lộ trình bài giảng tiêu biểu -->
              <div class="peach-tech-box">
                <div style="font-size: 0.78rem; font-weight: 800; color: var(--orange-dark); margin-bottom: 7px;">
                  Lộ trình tiêu biểu (${lessons.length} bài video + PDF)
                </div>
                <div class="action-tile-grid" style="grid-template-columns: 1fr;">
                  ${previewLessons
                    .map(
                      l => `
                      <div class="action-tile" data-view-course="${escapeHtml(course.id)}">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(l.title)}</span>
                        <span class="arrow">${escapeHtml(l.duration || '15:00')} →</span>
                      </div>
                    `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="course-price-row">
              <div>
                <div style="font-size: 0.72rem; color: var(--muted); font-weight: 600;">Học phí trọn khóa</div>
                <div class="price-tag">${formatVND(course.price)}</div>
              </div>
              <div class="flex-row">
                <button type="button" class="btn btn-outline btn-sm" data-view-course="${escapeHtml(course.id)}">
                  Chi tiết
                </button>
                ${
                  unlocked
                    ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-orange btn-sm">Vào lớp →</a>`
                    : `
                      ${
                        hasFreeTrial(course.id)
                          ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-success btn-sm">Học thử</a>`
                          : ''
                      }
                      <button type="button" class="btn btn-peach btn-sm" data-add-cart-type="course" data-add-cart-id="${escapeHtml(course.id)}">
                        + Giỏ
                      </button>
                      <button type="button" class="btn btn-orange btn-sm" data-buy-now-type="course" data-buy-now-id="${escapeHtml(course.id)}">
                        Đăng ký ngay
                      </button>
                    `
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function resetFilters() {
    document.getElementById('searchKeyword').value = '';
    document.getElementById('filterCategory').value = 'all';
    document.getElementById('filterPrice').value = 'all';
    document.getElementById('filterInstructor').value = 'all';
    document.getElementById('sortOrder').value = 'default';
    renderCourses();
  }

  // ==================== CHI TIẾT KHÓA HỌC & GIỎ HÀNG & VIETQR ĐỘNG ====================

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('open');
  }

  function openCourseDetail(courseId) {
    const course = state.courses.find(c => c.id === courseId);
    if (!course) return;

    trackEvent('product_view', {
      courseId: course.id,
      amount: course.price,
      path: `/?course=${course.id}`
    });

    const unlocked = hasAccessToCourse(course.id);
    const lessons = course.lessons || [];
    document.getElementById('detailModalTitle').textContent = course.title;

    document.getElementById('courseDetailBody').innerHTML = `
      <div class="flex-between mb-2">
        <span class="ribbon-tag">${escapeHtml(course.category)}</span>
        <span class="badge badge-blue">Giảng viên: ${escapeHtml(course.instructor)}</span>
      </div>
      <p class="mb-2" style="color: var(--text-secondary);">${escapeHtml(course.description)}</p>

      <div class="peach-tech-box mb-2">
        <h4 style="color: var(--orange-dark); margin-bottom: 10px;">
          Khung chương trình học (${lessons.length} bài giảng bảo vệ Signed URL)
        </h4>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${lessons
            .map(
              (l, idx) => `
              <div class="action-tile">
                <span><strong>#${idx + 1}.</strong> ${escapeHtml(l.title)}</span>
                <div class="flex-row" style="gap:6px;">
                  ${!unlocked && hasFreeTrial(course.id) && idx < 2 ? `<span class="badge badge-green">Học thử miễn phí</span>` : ''}
                  <span class="badge badge-orange">${escapeHtml(l.duration || '20:00')}</span>
                </div>
              </div>
            `
            )
            .join('')}
        </div>
      </div>

      <div class="flex-between pt-2" style="gap: 14px; flex-wrap: wrap;">
        <div>
          <div style="font-size: 0.8rem; color: var(--muted); font-weight: 700;">Học phí trọn khóa (mở khóa toàn bộ bài giảng &amp; chứng chỉ QR)</div>
          <div class="price-tag" style="font-size: 1.45rem;">${formatVND(course.price)}</div>
        </div>
        <div class="flex-row">
          ${
            unlocked
              ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-orange btn-lg">Vào Phòng học ngay →</a>`
              : `
                ${
                  hasFreeTrial(course.id)
                    ? `<a href="/course.html?courseId=${encodeURIComponent(course.id)}" class="btn btn-success">Học thử 2 bài đầu →</a>`
                    : ''
                }
                <button type="button" class="btn btn-peach" id="modalBtnAddCart">Thêm vào giỏ</button>
                <button type="button" class="btn btn-orange btn-lg" id="modalBtnBuyNow">Thanh toán VietQR →</button>
              `
          }
        </div>
      </div>
    `;

    const btnAdd = document.getElementById('modalBtnAddCart');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        addToCart('course', course.id);
        closeModal('courseDetailModal');
      });
    }
    const btnBuy = document.getElementById('modalBtnBuyNow');
    if (btnBuy) {
      btnBuy.addEventListener('click', () => {
        closeModal('courseDetailModal');
        buyNow('course', course.id);
      });
    }

    openModal('courseDetailModal');
  }

  function resolveCartItem(type, itemId) {
    if (type === 'monthly' || type === 'yearly') {
      const plan = state.memberships.find(m => m.id === type);
      if (!plan) return null;
      return {
        key: `plan:${plan.id}`,
        type: plan.id,
        billingCycle: plan.id,
        itemId: plan.id,
        title: plan.name,
        subtitle: `Gói Thành Viên Pro ${plan.durationDays} ngày • Mở toàn bộ khóa học`,
        price: Number(plan.price) || 0
      };
    }

    if (type !== 'course') return null;
    const course = state.courses.find(c => c.id === itemId);
    if (!course) return null;
    return {
      key: `course:${course.id}`,
      type: 'course',
      billingCycle: 'one_time',
      itemId: course.id,
      title: course.title,
      subtitle: `Gói Mua lẻ trọn khóa • GV: ${course.instructor}`,
      price: Number(course.price) || 0
    };
  }

  function addToCart(type, itemId, silent = false) {
    const resolved = resolveCartItem(type, itemId);
    if (!resolved) return;

    if (type === 'monthly' || type === 'yearly') {
      // Nếu chọn gói Pro mới, thay thế gói Pro cũ trong giỏ
      state.cart = state.cart.filter(i => i.type === 'course');
    } else {
      state.cart = state.cart.filter(i => !(i.type === 'course' && i.itemId === itemId));
    }
    state.cart.push(resolved);
    saveCart();

    trackEvent('add_to_cart', {
      courseId: type === 'course' ? itemId : null,
      amount: resolved.price
    });

    if (!silent) {
      showToast(`Đã thêm "${resolved.title}" vào giỏ hàng!`, 'success');
    }
  }

  function buyNow(type, itemId) {
    const resolved = resolveCartItem(type, itemId);
    if (!resolved) return;
    state.cart = [resolved];
    saveCart();
    openCartCheckoutModal();
  }

  function openCartCheckoutModal() {
    document.getElementById('cartStepView').classList.remove('hidden');
    document.getElementById('vietqrStepView').classList.add('hidden');
    renderCartModalContent();
    openModal('checkoutModal');
  }

  function renderCartModalContent() {
    const listEl = document.getElementById('cartItemsList');
    const totalEl = document.getElementById('cartTotalText');
    const btnGenerate = document.getElementById('btnGenerateVietQR');
    const refInput = document.getElementById('checkoutRefInput');
    if (refInput && !refInput.value && state.refCode) {
      refInput.value = state.refCode;
    }

    if (state.cart.length === 0) {
      listEl.innerHTML = `
        <div class="peach-tech-box" style="text-align: center; padding: 26px;">
          <p class="text-muted">Giỏ hàng của bạn đang trống. Hãy chọn Gói Thành Viên Pro hoặc Khóa học mua lẻ để đăng ký!</p>
        </div>
      `;
      totalEl.textContent = '0đ';
      btnGenerate.disabled = true;
      return;
    }

    btnGenerate.disabled = false;
    const total = state.cart.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    totalEl.textContent = formatVND(total);

    listEl.innerHTML = state.cart
      .map(
        (item, index) => `
        <div class="peach-banner">
          <div>
            <div style="font-weight: 800; color: var(--primary-dark);">${escapeHtml(item.title)}</div>
            <div class="text-muted" style="font-size: 0.82rem;">${escapeHtml(item.subtitle)}</div>
          </div>
          <div class="flex-row">
            <strong class="text-orange">${formatVND(item.price)}</strong>
            <button type="button" class="btn btn-outline btn-sm" data-remove-cart-idx="${index}">Xóa</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  function buildClientVietQRUrl(orderCode, amount) {
    const transferContent = `EDUPREP ${orderCode}`;
    return {
      bankId: 'MB',
      accountNo: '0388123456',
      accountName: 'EDUPREP VN',
      amount,
      transferContent,
      vietqrUrl:
        `https://img.vietqr.io/image/MB-0388123456-compact2.png` +
        `?amount=${encodeURIComponent(amount)}` +
        `&addInfo=${encodeURIComponent(transferContent)}` +
        `&accountName=${encodeURIComponent('EDUPREP VN')}`
    };
  }

  async function startVietQRCheckout() {
    if (!state.user) {
      closeModal('checkoutModal');
      showToast('Vui lòng đăng nhập tài khoản trước khi thanh toán VietQR.', 'error');
      openAuthModal();
      return;
    }

    if (state.cart.length === 0) return;

    const cleanRef = (document.getElementById('checkoutRefInput').value || '').trim().toUpperCase();
    if (cleanRef) {
      state.refCode = cleanRef;
      localStorage.setItem(STORAGE_KEYS.REF, cleanRef);
      updateAttributionUI();
    }

    const totalAmount = state.cart.reduce((s, i) => s + i.price, 0);
    trackEvent('begin_checkout', {
      courseId: state.cart[0].type === 'course' ? state.cart[0].itemId : null,
      amount: totalAmount
    });

    // Tương thích kép:
    // - Khi chạy với API Stage 2 (có pending order & VietQR từ server): tạo ngay đơn pending trên server.
    // - Khi chạy trên nền Stage 1 (POST /api/orders tạo đơn paid luôn): hiển thị VietQR động trước, khi bấm "Tôi đã chuyển khoản" mới gọi POST /api/orders.
    if (state.serverStage !== 'stage-1') {
      try {
        const createdOrders = [];
        for (const item of state.cart) {
          const res = await apiFetch('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
              userId: state.user.id,
              type: item.type,
              itemId: item.itemId,
              clientAmount: item.price,
              refCode: cleanRef || null,
              utmSource: state.utmSource
            })
          });
          if (res.order) createdOrders.push(res.order);
        }

        const primaryOrder = createdOrders[0];
        const combinedOrderIds = createdOrders.map(o => o.id).join(', ');
        const qrInfo =
          createdOrders.length === 1 && primaryOrder.vietqr
            ? primaryOrder.vietqr
            : buildClientVietQRUrl(createdOrders.map(o => o.id).join('-'), totalAmount);

        state.activePendingOrder = {
          mode: 'stage-2',
          orders: createdOrders,
          refCode: cleanRef || null,
          vietqr: qrInfo,
          displayId: combinedOrderIds
        };

        showVietQRView(state.activePendingOrder);
        await loadUserOrders();
      } catch (err) {
        showToast(err.message, 'error');
      }
    } else {
      const previewCode = 'QR' + String(Date.now()).slice(-5);
      state.activePendingOrder = {
        mode: 'stage-1',
        items: [...state.cart],
        refCode: cleanRef || null,
        vietqr: buildClientVietQRUrl(previewCode, totalAmount),
        displayId: `${previewCode} (Chờ xác nhận)`
      };
      showVietQRView(state.activePendingOrder);
    }
  }

  function showVietQRView(pendingSession) {
    const { vietqr, displayId } = pendingSession;
    document.getElementById('cartStepView').classList.add('hidden');
    document.getElementById('vietqrStepView').classList.remove('hidden');

    document.getElementById('vietqrImage').src = vietqr.vietqrUrl;
    document.getElementById('qrBankName').textContent = `${vietqr.bankId} Bank`;
    document.getElementById('qrAccountNo').textContent = vietqr.accountNo;
    document.getElementById('qrAccountName').textContent = vietqr.accountName;
    document.getElementById('qrAmountText').textContent = formatVND(vietqr.amount);
    document.getElementById('qrTransferContent').textContent = vietqr.transferContent;
    document.getElementById('qrOrderIdText').textContent = displayId;
    document.getElementById('qrOrderStatusBadge').textContent = 'Chờ quét VietQR';
  }

  async function confirmVietQRPayment() {
    if (!state.activePendingOrder || !state.user) return;
    const btn = document.getElementById('btnConfirmVietQRPaid');
    btn.disabled = true;

    try {
      let lastOrderId = null;
      let paidTotal = 0;

      if (state.activePendingOrder.mode === 'stage-2') {
        for (const ord of state.activePendingOrder.orders) {
          const res = await apiFetch(`/api/orders/${encodeURIComponent(ord.id)}/confirm`, {
            method: 'POST',
            body: JSON.stringify({})
          });
          lastOrderId = ord.id;
          paidTotal += Number(ord.amount) || 0;
          if (res.user) saveAuth(res.user, state.token);
        }
      } else {
        for (const item of state.activePendingOrder.items) {
          const res = await apiFetch('/api/orders', {
            method: 'POST',
            body: JSON.stringify({
              userId: state.user.id,
              type: item.type,
              itemId: item.itemId,
              refCode: state.activePendingOrder.refCode || null
            })
          });
          if (res.order) {
            lastOrderId = res.order.id;
            paidTotal += Number(res.order.amount) || 0;
          }
          if (res.user) saveAuth(res.user, state.token);
        }

        trackEvent('purchase', {
          orderId: lastOrderId,
          amount: paidTotal
        });
      }

      state.cart = [];
      state.activePendingOrder = null;
      saveCart();
      closeModal('checkoutModal');

      await refreshUserProfile();
      await loadUserOrders();
      showToast('Thanh toán VietQR thành công! Khóa học đã được mở khóa.', 'success');
      switchMainTab('viewOrders');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function cancelPendingVietQROrder() {
    if (!state.activePendingOrder) {
      closeModal('checkoutModal');
      return;
    }

    try {
      if (state.activePendingOrder.mode === 'stage-2') {
        for (const ord of state.activePendingOrder.orders) {
          await apiFetch(`/api/orders/${encodeURIComponent(ord.id)}/cancel`, {
            method: 'POST',
            body: JSON.stringify({ reason: 'Học viên hủy trên màn hình VietQR' })
          });
        }
        await loadUserOrders();
      }
      state.activePendingOrder = null;
      closeModal('checkoutModal');
      showToast('Đã hủy giao dịch thanh toán VietQR.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== VIEW 2: THEO DÕI TRẠNG THÁI ĐƠN HÀNG ====================

  function getOrderProductLabel(order) {
    if (order.itemName) return order.itemName;
    if (order.type === 'yearly') return 'Gói Thành Viên Pro (Năm)';
    if (order.type === 'monthly') return 'Gói Thành Viên Pro (Tháng)';
    const c = state.courses.find(item => item.id === order.itemId);
    return c ? c.title : `Khóa học (${order.itemId})`;
  }

  function renderStatusBadge(status) {
    if (status === 'paid') return '<span class="badge badge-green">✓ Đã thanh toán</span>';
    if (status === 'pending') return '<span class="badge badge-amber">⏳ Chờ quét VietQR</span>';
    if (status === 'cancelled') return '<span class="badge badge-red">✕ Đã hủy</span>';
    return `<span class="badge badge-slate">${escapeHtml(status)}</span>`;
  }

  async function loadUserOrders() {
    const tabBadge = document.getElementById('ordersTabCount');
    if (!state.user) {
      state.userOrders = [];
      tabBadge.textContent = '0';
      renderUserOrdersView();
      return;
    }

    try {
      const data = await apiFetch(`/api/orders?userId=${encodeURIComponent(state.user.id)}`);
      const rawOrders = Array.isArray(data.orders) ? data.orders : [];
      state.userOrders = rawOrders
        .filter(o => o.userId === state.user.id)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      tabBadge.textContent = String(state.userOrders.length);
      renderUserOrdersView();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderUserOrdersView() {
    const statsEl = document.getElementById('orderStatsRow');
    const container = document.getElementById('userOrdersContainer');
    const filterStatus = document.getElementById('userOrderStatusFilter').value;

    if (!state.user) {
      statsEl.innerHTML = '';
      container.innerHTML = `
        <div style="text-align: center; padding: 24px;">
          <p class="text-muted mb-2">Vui lòng đăng nhập để theo dõi trạng thái đơn hàng của bạn.</p>
          <button type="button" class="btn btn-orange" id="btnOrderLoginPrompt">Đăng nhập ngay</button>
        </div>
      `;
      const btn = document.getElementById('btnOrderLoginPrompt');
      if (btn) btn.addEventListener('click', openAuthModal);
      return;
    }

    const paidOrders = state.userOrders.filter(o => o.status === 'paid');
    const pendingOrders = state.userOrders.filter(o => o.status === 'pending');
    const totalSpent = paidOrders.reduce((s, o) => s + (Number(o.amount) || 0), 0);

    statsEl.innerHTML = `
      <div class="card" style="margin-bottom:0; padding:16px;">
        <div class="text-muted" style="font-size:0.8rem;">Tổng số đơn hàng</div>
        <div style="font-size:1.45rem; font-weight:900; color:var(--primary-dark);">${state.userOrders.length}</div>
      </div>
      <div class="card" style="margin-bottom:0; padding:16px;">
        <div class="text-muted" style="font-size:0.8rem;">Chờ thanh toán VietQR</div>
        <div style="font-size:1.45rem; font-weight:900; color:var(--warning);">${pendingOrders.length}</div>
      </div>
      <div class="card" style="margin-bottom:0; padding:16px;">
        <div class="text-muted" style="font-size:0.8rem;">Đơn hoàn tất</div>
        <div style="font-size:1.45rem; font-weight:900; color:var(--success);">${paidOrders.length}</div>
      </div>
      <div class="card" style="margin-bottom:0; padding:16px;">
        <div class="text-muted" style="font-size:0.8rem;">Tổng học phí đã thanh toán</div>
        <div style="font-size:1.45rem; font-weight:900; color:var(--orange-dark);">${formatVND(totalSpent)}</div>
      </div>
    `;

    const filtered =
      filterStatus === 'all'
        ? state.userOrders
        : state.userOrders.filter(o => o.status === filterStatus);

    if (filtered.length === 0) {
      container.innerHTML = `<p class="text-muted">Chưa có đơn hàng nào ở trạng thái này.</p>`;
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Khóa học / Gói thành viên</th>
              <th>Số tiền</th>
              <th>Mã CTV</th>
              <th>Trạng thái</th>
              <th>Thời gian tạo</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map(order => {
                const targetUrl =
                  order.type === 'course'
                    ? `/course.html?courseId=${encodeURIComponent(order.itemId)}`
                    : '/course.html';

                let actionsHtml = '';
                if (order.status === 'paid') {
                  actionsHtml = `<a href="${targetUrl}" class="btn btn-orange btn-sm">Vào học →</a>`;
                } else if (order.status === 'pending') {
                  actionsHtml = `
                    <div class="flex-row">
                      <button type="button" class="btn btn-orange btn-sm" data-reopen-qr="${escapeHtml(order.id)}">Quét VietQR</button>
                      <button type="button" class="btn btn-outline btn-sm" data-cancel-order="${escapeHtml(order.id)}">Hủy</button>
                    </div>
                  `;
                } else {
                  actionsHtml = `<span class="text-muted" style="font-size:0.8rem;">Đã đóng</span>`;
                }

                return `
                  <tr>
                    <td><code>${escapeHtml(order.id)}</code></td>
                    <td><strong>${escapeHtml(getOrderProductLabel(order))}</strong></td>
                    <td><strong class="text-orange">${formatVND(order.amount)}</strong></td>
                    <td>${order.refCode ? `<span class="badge badge-orange">${escapeHtml(order.refCode)}</span>` : '--'}</td>
                    <td>${renderStatusBadge(order.status)}</td>
                    <td style="font-size:0.82rem; color:var(--muted);">${formatDate(order.createdAt)}</td>
                    <td>${actionsHtml}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function reopenOrderVietQR(orderId) {
    const ord = state.userOrders.find(o => o.id === orderId);
    if (!ord) return;

    const qrInfo = ord.vietqr || buildClientVietQRUrl(ord.id, ord.amount);
    state.activePendingOrder = {
      mode: 'stage-2',
      orders: [ord],
      refCode: ord.refCode || null,
      vietqr: qrInfo,
      displayId: ord.id
    };
    openModal('checkoutModal');
    showVietQRView(state.activePendingOrder);
  }

  async function cancelOrderById(orderId) {
    try {
      await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Học viên hủy từ trang Theo dõi đơn hàng' })
      });
      showToast(`Đã hủy đơn hàng ${orderId}.`);
      await loadUserOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== VIEW 3: QUẢN TRỊ ADMIN (KHÓA HỌC & ĐƠN HÀNG) ====================

  function populateAdminFilterOptions() {
    const courseFilterEl = document.getElementById('adminCourseFilterCourse');
    const instFilterEl = document.getElementById('adminCourseFilterInstructor');
    const orderCourseEl = document.getElementById('adminOrderCourseFilter');
    const orderInstEl = document.getElementById('adminOrderInstructorFilter');
    const orderRefEl = document.getElementById('adminOrderRefFilter');

    const instructors = [...new Set(state.courses.map(c => c.instructor).filter(Boolean))].sort();

    if (courseFilterEl) {
      const prev = courseFilterEl.value;
      courseFilterEl.innerHTML =
        '<option value="all">Tất cả khóa học</option>' +
        state.courses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.id.toUpperCase())} — ${escapeHtml(c.title)}</option>`).join('');
      if ([...courseFilterEl.options].some(o => o.value === prev)) courseFilterEl.value = prev;
    }

    if (instFilterEl) {
      const prev = instFilterEl.value;
      instFilterEl.innerHTML =
        '<option value="all">Tất cả giảng viên</option>' +
        instructors.map(i => `<option value="${escapeHtml(i)}">${escapeHtml(i)}</option>`).join('');
      if ([...instFilterEl.options].some(o => o.value === prev)) instFilterEl.value = prev;
    }

    if (orderCourseEl) {
      const prev = orderCourseEl.value;
      orderCourseEl.innerHTML =
        '<option value="all">Tất cả khóa học &amp; gói</option>' +
        '<option value="__plan_monthly">Gói Thành Viên Pro (Tháng)</option>' +
        '<option value="__plan_yearly">Gói Thành Viên Pro (Năm)</option>' +
        state.courses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.id.toUpperCase())} — ${escapeHtml(c.title)}</option>`).join('');
      if ([...orderCourseEl.options].some(o => o.value === prev)) orderCourseEl.value = prev;
    }

    if (orderInstEl) {
      const prev = orderInstEl.value;
      orderInstEl.innerHTML =
        '<option value="all">Tất cả giảng viên</option>' +
        instructors.map(i => `<option value="${escapeHtml(i)}">${escapeHtml(i)}</option>`).join('');
      if ([...orderInstEl.options].some(o => o.value === prev)) orderInstEl.value = prev;
    }

    if (orderRefEl) {
      const prev = orderRefEl.value;
      const refs = [...new Set(state.adminOrders.map(o => o.refCode).filter(Boolean))].sort();
      orderRefEl.innerHTML =
        '<option value="all">Tất cả cộng tác viên</option>' +
        '<option value="__has_ref">Có mã CTV (Bất kỳ)</option>' +
        '<option value="__no_ref">Không có CTV (Trực tiếp)</option>' +
        refs.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
      if ([...orderRefEl.options].some(o => o.value === prev)) orderRefEl.value = prev;
    }
  }

  function updateAdminVisibility() {
    const isAdmin = state.user && state.user.role === 'admin';
    const guardBox = document.getElementById('adminGuardNotice');
    const workspace = document.getElementById('adminWorkspace');

    if (isAdmin) {
      guardBox.classList.add('hidden');
      workspace.classList.remove('hidden');
      populateAdminFilterOptions();
      renderAdminCoursesTable();
    } else {
      guardBox.classList.remove('hidden');
      workspace.classList.add('hidden');
    }
  }

  function renderAdminCoursesTable() {
    const tbody = document.getElementById('adminCoursesTbody');
    const summaryEl = document.getElementById('adminCourseFilterSummary');
    if (!tbody) return;

    const filterCourse = (document.getElementById('adminCourseFilterCourse') || {}).value || 'all';
    const filterInst = (document.getElementById('adminCourseFilterInstructor') || {}).value || 'all';

    const filteredCourses = state.courses.filter(c => {
      if (filterCourse !== 'all' && c.id !== filterCourse) return false;
      if (filterInst !== 'all' && c.instructor !== filterInst) return false;
      return true;
    });

    if (summaryEl) {
      summaryEl.textContent = `Hiển thị ${filteredCourses.length} / ${state.courses.length} khóa học — Thêm mới, chỉnh sửa học phí, giảng viên hoặc xóa khóa học`;
    }

    if (filteredCourses.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-muted">Không có khóa học nào khớp bộ lọc.</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredCourses
      .map(
        c => `
        <tr>
          <td><code>${escapeHtml(c.id)}</code></td>
          <td><strong>${escapeHtml(c.title)}</strong></td>
          <td><span class="badge badge-blue">${escapeHtml(c.category)}</span></td>
          <td>${escapeHtml(c.instructor)}</td>
          <td>${(c.lessons || []).length} bài</td>
          <td><strong class="text-orange">${formatVND(c.price)}</strong></td>
          <td>
            <div class="flex-row">
              <button type="button" class="btn btn-peach btn-sm" data-admin-edit-course="${escapeHtml(c.id)}">Sửa</button>
              <button type="button" class="btn btn-danger btn-sm" data-admin-del-course="${escapeHtml(c.id)}">Xóa</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  async function loadAdminOrders() {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const data = await apiFetch('/api/admin/orders');
      state.adminOrders = Array.isArray(data.orders) ? data.orders : [];
      populateAdminFilterOptions();
      renderAdminOrdersTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderAdminOrdersTable() {
    const tbody = document.getElementById('adminOrdersTbody');
    const summaryEl = document.getElementById('adminOrderFilterSummary');
    if (!tbody) return;

    const filterCourse = (document.getElementById('adminOrderCourseFilter') || {}).value || 'all';
    const filterInst = (document.getElementById('adminOrderInstructorFilter') || {}).value || 'all';
    const filterRef = (document.getElementById('adminOrderRefFilter') || {}).value || 'all';
    const dateFrom = (document.getElementById('adminOrderDateFrom') || {}).value || '';
    const dateTo = (document.getElementById('adminOrderDateTo') || {}).value || '';
    const filterStatus = (document.getElementById('adminOrderStatusFilter') || {}).value || '';

    const courseMap = new Map(state.courses.map(c => [c.id, c]));

    const filteredOrders = state.adminOrders
      .filter(order => {
        if (filterStatus && order.status !== filterStatus) return false;

        if (filterCourse !== 'all') {
          if (filterCourse === '__plan_monthly' && order.type !== 'monthly') return false;
          if (filterCourse === '__plan_yearly' && order.type !== 'yearly') return false;
          if (!filterCourse.startsWith('__plan_') && !(order.type === 'course' && order.itemId === filterCourse)) {
            return false;
          }
        }

        if (filterInst !== 'all') {
          const course = order.type === 'course' ? courseMap.get(order.itemId) : null;
          if (!course || course.instructor !== filterInst) return false;
        }

        if (filterRef !== 'all') {
          if (filterRef === '__has_ref' && !order.refCode) return false;
          if (filterRef === '__no_ref' && order.refCode) return false;
          if (!filterRef.startsWith('__') && order.refCode !== filterRef) return false;
        }

        if (dateFrom || dateTo) {
          const orderDay = String(order.createdAt || '').slice(0, 10);
          if (!orderDay) return false;
          if (dateFrom && orderDay < dateFrom) return false;
          if (dateTo && orderDay > dateTo) return false;
        }

        return true;
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const paidTotal = filteredOrders
      .filter(o => o.status === 'paid')
      .reduce((sum, o) => sum + (Number(o.amount) || 0), 0);

    if (summaryEl) {
      summaryEl.textContent = `Hiển thị ${filteredOrders.length} / ${state.adminOrders.length} đơn hàng • Tổng thực thu (Paid): ${formatVND(paidTotal)}`;
    }

    if (filteredOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-muted">Không có đơn hàng nào khớp bộ lọc.</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredOrders
      .map(
        order => `
        <tr>
          <td><code>${escapeHtml(order.id)}</code></td>
          <td><code>${escapeHtml(order.userId)}</code></td>
          <td><strong>${escapeHtml(getOrderProductLabel(order))}</strong></td>
          <td><strong class="text-orange">${formatVND(order.amount)}</strong></td>
          <td>${order.refCode ? `<span class="badge badge-orange">${escapeHtml(order.refCode)}</span>` : '--'}</td>
          <td>${renderStatusBadge(order.status)}</td>
          <td style="font-size:0.8rem; color:var(--muted);">${formatDate(order.createdAt)}</td>
          <td>
            <div class="flex-row">
              ${
                order.status !== 'paid'
                  ? `<button type="button" class="btn btn-success btn-sm" data-admin-order-id="${escapeHtml(order.id)}" data-admin-set-status="paid">Duyệt Paid</button>`
                  : ''
              }
              ${
                order.status !== 'cancelled'
                  ? `<button type="button" class="btn btn-outline btn-sm" data-admin-order-id="${escapeHtml(order.id)}" data-admin-set-status="cancelled">Hủy</button>`
                  : ''
              }
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  function openAdminCourseForm(courseId = null) {
    const modalTitle = document.getElementById('adminCourseModalTitle');
    const idInput = document.getElementById('adminCourseId');
    const titleInput = document.getElementById('adminCourseTitle');
    const catInput = document.getElementById('adminCourseCategory');
    const priceInput = document.getElementById('adminCoursePrice');
    const instInput = document.getElementById('adminCourseInstructor');
    const descInput = document.getElementById('adminCourseDesc');
    const lessonsInput = document.getElementById('adminCourseLessons');

    if (courseId) {
      const c = state.courses.find(item => item.id === courseId);
      if (!c) return;
      modalTitle.textContent = `Cập nhật Khóa học (${c.id})`;
      idInput.value = c.id;
      titleInput.value = c.title || '';
      catInput.value = c.category || 'Ngoại ngữ';
      priceInput.value = c.price || 0;
      instInput.value = c.instructor || '';
      descInput.value = c.description || '';
      lessonsInput.value = (c.lessons || [])
        .map(l => `${l.title} | ${l.duration || '20:00'}`)
        .join('\n');
    } else {
      modalTitle.textContent = 'Thêm Khóa học Mới';
      idInput.value = '';
      titleInput.value = '';
      catInput.value = 'Ngoại ngữ';
      priceInput.value = 990000;
      instInput.value = 'ThS. Hoàng Minh';
      descInput.value = '';
      lessonsInput.value =
        'Bài 1: Tổng quan lộ trình & phương pháp học | 18:00\nBài 2: Thực hành chuyên đề trọng tâm | 24:30';
    }

    openModal('adminCourseModal');
  }

  function parseLessonsText(rawText) {
    return String(rawText || '')
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const parts = line.split('|');
        return {
          id: `l${index + 1}`,
          title: (parts[0] || `Bài ${index + 1}`).trim(),
          duration: (parts[1] || '20:00').trim()
        };
      });
  }

  async function saveAdminCourse(e) {
    e.preventDefault();
    const courseId = document.getElementById('adminCourseId').value.trim();
    const payload = {
      title: document.getElementById('adminCourseTitle').value.trim(),
      category: document.getElementById('adminCourseCategory').value.trim(),
      price: Number(document.getElementById('adminCoursePrice').value),
      instructor: document.getElementById('adminCourseInstructor').value.trim(),
      description: document.getElementById('adminCourseDesc').value.trim(),
      lessons: parseLessonsText(document.getElementById('adminCourseLessons').value)
    };

    try {
      if (courseId) {
        await apiFetch(`/api/admin/courses/${encodeURIComponent(courseId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast(`Đã cập nhật khóa học ${courseId}!`, 'success');
      } else {
        await apiFetch('/api/admin/courses', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Đã tạo khóa học mới thành công!', 'success');
      }
      closeModal('adminCourseModal');
      await loadCatalog();
      renderAdminCoursesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function deleteAdminCourse(courseId) {
    const c = state.courses.find(item => item.id === courseId);
    if (!window.confirm(`Bạn chắc chắn muốn xóa khóa học "${c ? c.title : courseId}"?`)) return;
    try {
      await apiFetch(`/api/admin/courses/${encodeURIComponent(courseId)}`, {
        method: 'DELETE'
      });
      showToast(`Đã xóa khóa học ${courseId}.`, 'success');
      await loadCatalog();
      renderAdminCoursesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function changeAdminOrderStatus(orderId, status) {
    try {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      showToast(`Đã cập nhật đơn ${orderId} -> ${status.toUpperCase()}!`, 'success');
      await loadAdminOrders();
      await loadUserOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ==================== ĐĂNG NHẬP / ĐĂNG KÝ & ĐỔI TÀI KHOẢN NHANH ====================

  function openAuthModal() {
    const profileBox = document.getElementById('loggedInProfileBox');
    const formsBox = document.getElementById('authFormsBox');

    if (state.user) {
      profileBox.classList.remove('hidden');
      formsBox.classList.add('hidden');
      document.getElementById('profileBoxName').textContent = state.user.name;
      document.getElementById('profileBoxEmail').textContent = state.user.email;
      document.getElementById('profileBoxRole').textContent = state.user.role;
      const profilePlanMap = {
        yearly: 'Pro Năm',
        monthly: 'Pro Tháng',
        none: 'Gói Mua lẻ'
      };
      document.getElementById('profileBoxPlan').textContent =
        profilePlanMap[state.user.membership] || 'Gói Mua lẻ';
    } else {
      profileBox.classList.add('hidden');
      formsBox.classList.remove('hidden');
    }
    openModal('authModal');
  }

  async function loginWithCredentials(email, password) {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    saveAuth(data.user, data.token || '');
    await refreshUserProfile();
    await loadUserOrders();
    if (state.user && state.user.role === 'admin') {
      await loadAdminOrders();
    }
    showToast(`Xin chào ${data.user.name}!`, 'success');
  }

  // ==================== ĐIỀU HƯỚNG TAB & GẮN SỰ KIỆN ====================

  function switchMainTab(targetViewId) {
    document.querySelectorAll('.view-tabs .tab-btn').forEach(btn => {
      const active = btn.dataset.view === targetViewId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    ['viewCatalog', 'viewOrders', 'viewAdmin'].forEach(id => {
      const sec = document.getElementById(id);
      if (sec) sec.classList.toggle('hidden', id !== targetViewId);
    });

    if (targetViewId === 'viewOrders') {
      loadUserOrders();
    } else if (targetViewId === 'viewAdmin') {
      updateAdminVisibility();
      if (state.user && state.user.role === 'admin') {
        loadAdminOrders();
      }
    }
  }

  function bindEvents() {
    // Chuyển tab chính
    document.querySelectorAll('.view-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchMainTab(btn.dataset.view));
    });

    // Bộ lọc đa tiêu chí
    document.getElementById('searchKeyword').addEventListener('input', renderCourses);
    document.getElementById('filterCategory').addEventListener('change', renderCourses);
    document.getElementById('filterPrice').addEventListener('change', renderCourses);
    document.getElementById('filterInstructor').addEventListener('change', renderCourses);
    document.getElementById('sortOrder').addEventListener('change', renderCourses);
    document.getElementById('btnResetFilters').addEventListener('click', resetFilters);

    // Xóa mã CTV đang gắn
    document.getElementById('btnClearRef').addEventListener('click', () => {
      state.refCode = '';
      localStorage.removeItem(STORAGE_KEYS.REF);
      updateAttributionUI();
      showToast('Đã gỡ mã giới thiệu Cộng tác viên.');
    });

    // Event delegation cho toàn bộ nút động trên Catalog, Giỏ hàng, Đơn hàng, Admin
    document.body.addEventListener('click', e => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }

      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.remove('open');
        return;
      }

      const viewCourseBtn = e.target.closest('[data-view-course]');
      if (viewCourseBtn) {
        openCourseDetail(viewCourseBtn.dataset.viewCourse);
        return;
      }

      const addCartBtn = e.target.closest('[data-add-cart-type]');
      if (addCartBtn) {
        addToCart(addCartBtn.dataset.addCartType, addCartBtn.dataset.addCartId);
        return;
      }

      const buyNowBtn = e.target.closest('[data-buy-now-type]');
      if (buyNowBtn) {
        buyNow(buyNowBtn.dataset.buyNowType, buyNowBtn.dataset.buyNowId);
        return;
      }

      const removeCartBtn = e.target.closest('[data-remove-cart-idx]');
      if (removeCartBtn) {
        const idx = Number(removeCartBtn.dataset.removeCartIdx);
        state.cart.splice(idx, 1);
        saveCart();
        renderCartModalContent();
        return;
      }

      const reopenQrBtn = e.target.closest('[data-reopen-qr]');
      if (reopenQrBtn) {
        reopenOrderVietQR(reopenQrBtn.dataset.reopenQr);
        return;
      }

      const cancelOrdBtn = e.target.closest('[data-cancel-order]');
      if (cancelOrdBtn) {
        cancelOrderById(cancelOrdBtn.dataset.cancelOrder);
        return;
      }

      const adminEditBtn = e.target.closest('[data-admin-edit-course]');
      if (adminEditBtn) {
        openAdminCourseForm(adminEditBtn.dataset.adminEditCourse);
        return;
      }

      const adminDelBtn = e.target.closest('[data-admin-del-course]');
      if (adminDelBtn) {
        deleteAdminCourse(adminDelBtn.dataset.adminDelCourse);
        return;
      }

      const adminStatusBtn = e.target.closest('[data-admin-set-status]');
      if (adminStatusBtn) {
        changeAdminOrderStatus(
          adminStatusBtn.dataset.adminOrderId,
          adminStatusBtn.dataset.adminSetStatus
        );
      }
    });

    // Giỏ hàng & VietQR
    document.getElementById('btnOpenCart').addEventListener('click', openCartCheckoutModal);
    document.getElementById('btnSidebarCart').addEventListener('click', openCartCheckoutModal);
    document.getElementById('btnClearCart').addEventListener('click', () => {
      state.cart = [];
      saveCart();
      renderCartModalContent();
    });
    document.getElementById('btnGenerateVietQR').addEventListener('click', startVietQRCheckout);
    document.getElementById('btnBackToCart').addEventListener('click', () => {
      document.getElementById('vietqrStepView').classList.add('hidden');
      document.getElementById('cartStepView').classList.remove('hidden');
    });
    document.getElementById('btnConfirmVietQRPaid').addEventListener('click', confirmVietQRPayment);
    document.getElementById('btnCancelPendingOrder').addEventListener('click', cancelPendingVietQROrder);

    // Theo dõi đơn hàng
    document.getElementById('userOrderStatusFilter').addEventListener('change', renderUserOrdersView);
    document.getElementById('btnRefreshOrders').addEventListener('click', loadUserOrders);

    // Auth Modal & Quick Demo Switcher
    document.getElementById('btnUserAuth').addEventListener('click', openAuthModal);
    document.querySelectorAll('[data-auth-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('[data-auth-tab]').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.dataset.authTab;
        document.getElementById('loginForm').classList.toggle('hidden', target !== 'loginForm');
        document.getElementById('registerForm').classList.toggle('hidden', target !== 'registerForm');
      });
    });

    document.getElementById('loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await loginWithCredentials(
          document.getElementById('loginEmail').value.trim(),
          document.getElementById('loginPassword').value
        );
        closeModal('authModal');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('registerForm').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('regName').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            password: document.getElementById('regPassword').value,
            source: state.utmSource || (state.refCode ? 'affiliate' : 'direct')
          })
        });
        saveAuth(data.user, data.token || '');
        await refreshUserProfile();
        await loadUserOrders();
        closeModal('authModal');
        showToast(`Đăng ký thành công! Chào mừng ${data.user.name}.`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnLogout').addEventListener('click', () => {
      saveAuth(null, '');
      state.progress = {};
      state.certificates = [];
      state.userOrders = [];
      window.location.replace('/login.html');
    });

    // Admin actions & Bộ lọc 5 tiêu chí
    document.getElementById('btnAdminAddCourse').addEventListener('click', () => openAdminCourseForm(null));
    document.getElementById('adminCourseForm').addEventListener('submit', saveAdminCourse);

    document.getElementById('adminCourseFilterCourse').addEventListener('change', renderAdminCoursesTable);
    document.getElementById('adminCourseFilterInstructor').addEventListener('change', renderAdminCoursesTable);
    document.getElementById('btnAdminResetCourseFilters').addEventListener('click', () => {
      document.getElementById('adminCourseFilterCourse').value = 'all';
      document.getElementById('adminCourseFilterInstructor').value = 'all';
      renderAdminCoursesTable();
    });

    [
      'adminOrderCourseFilter',
      'adminOrderInstructorFilter',
      'adminOrderRefFilter',
      'adminOrderDateFrom',
      'adminOrderDateTo',
      'adminOrderStatusFilter'
    ].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', renderAdminOrdersTable);
    });

    document.getElementById('btnAdminResetOrderFilters').addEventListener('click', () => {
      document.getElementById('adminOrderCourseFilter').value = 'all';
      document.getElementById('adminOrderInstructorFilter').value = 'all';
      document.getElementById('adminOrderRefFilter').value = 'all';
      document.getElementById('adminOrderDateFrom').value = '';
      document.getElementById('adminOrderDateTo').value = '';
      document.getElementById('adminOrderStatusFilter').value = '';
      renderAdminOrdersTable();
    });
    document.getElementById('btnAdminRefreshOrders').addEventListener('click', loadAdminOrders);
  }

  // ==================== KHỞI ĐỘNG ====================

  async function init() {
    renderCartBadges();
    bindEvents();
    const { buyCourse, buyPlan } = await captureAttributionAndTrackLanding();
    await checkServerStage();
    await loadCatalog();
    await refreshUserProfile();
    if (state.user) {
      await loadUserOrders();
    }

    // Nếu học viên bấm từ khối "Gợi ý khóa học thông minh" ở trang Thi thử SEO sang
    if (buyCourse) {
      buyNow('course', buyCourse);
    } else if (buyPlan) {
      buyNow(buyPlan, buyPlan);
    }
  }

  init().catch(err => {
    console.error('[EduPrep App Init Error]', err);
  });
})();
