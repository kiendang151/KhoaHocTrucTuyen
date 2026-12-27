(() => {
  const STORAGE_KEYS = {
    JWT: 'eduprep_jwt',
    USER: 'eduprep_user',
    REF: 'eduprep_ref_code',
    UTM_SOURCE: 'eduprep_utm_source',
    UTM_CAMPAIGN: 'eduprep_utm_campaign'
  };

  // Dọn khóa đăng nhập cũ trong localStorage để đảm bảo mở app/trình duyệt mới luôn phải đăng nhập lại
  localStorage.removeItem(STORAGE_KEYS.JWT);
  localStorage.removeItem(STORAGE_KEYS.USER);

  const params = new URLSearchParams(window.location.search);

  // Giữ lại thông số Affiliate/UTM nếu người dùng bấm từ link tiếp thị vào "/"
  const urlRef = (params.get('ref') || '').trim().toUpperCase();
  const urlUtmSource = (params.get('utm_source') || '').trim();
  const urlUtmCampaign = (params.get('utm_campaign') || '').trim();
  if (urlRef) localStorage.setItem(STORAGE_KEYS.REF, urlRef);
  if (urlUtmSource) sessionStorage.setItem(STORAGE_KEYS.UTM_SOURCE, urlUtmSource);
  if (urlUtmCampaign) sessionStorage.setItem(STORAGE_KEYS.UTM_CAMPAIGN, urlUtmCampaign);

  function resolveRedirectUrl() {
    const rawRedirect = (params.get('redirect') || '').trim();
    if (rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.startsWith('/login.html')) {
      return rawRedirect;
    }
    const forward = new URLSearchParams();
    for (const key of ['ref', 'utm_source', 'utm_campaign', 'q', 'buyCourse', 'buyPlan']) {
      if (params.get(key)) forward.set(key, params.get(key));
    }
    const qs = forward.toString();
    return qs ? `/index.html?${qs}` : '/index.html';
  }

  // Nếu phiên hiện tại đã đăng nhập sẵn trong sessionStorage -> chuyển thẳng vào ứng dụng
  if (sessionStorage.getItem(STORAGE_KEYS.JWT)) {
    window.location.replace(resolveRedirectUrl());
    return;
  }

  const alertBox = document.getElementById('authAlert');
  const loginForm = document.getElementById('loginPageForm');
  const registerForm = document.getElementById('registerPageForm');
  const dbStatusBadge = document.getElementById('dbStatusBadge');

  function showAlert(message, type = 'error') {
    alertBox.textContent = message;
    alertBox.className = `auth-alert ${type}`;
  }

  function clearAlert() {
    alertBox.textContent = '';
    alertBox.className = 'auth-alert';
  }

  function persistSession(user, token) {
    sessionStorage.setItem(STORAGE_KEYS.JWT, token || '');
    sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user || null));
    localStorage.removeItem(STORAGE_KEYS.JWT);
    localStorage.removeItem(STORAGE_KEYS.USER);
  }

  async function submitLogin(email, password) {
    clearAlert();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || 'Email hoặc mật khẩu không đúng.');
    }
    persistSession(data.user, data.token);
    showAlert(`Đăng nhập thành công! Đang chuyển vào EduPrep VN...`, 'success');
    setTimeout(() => {
      window.location.replace(resolveRedirectUrl());
    }, 350);
  }

  // Chuyển tab Đăng nhập / Đăng ký
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      clearAlert();
      const tab = btn.dataset.authTab;
      document.querySelectorAll('[data-auth-tab]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      loginForm.classList.toggle('hidden', tab !== 'login');
      registerForm.classList.toggle('hidden', tab !== 'register');
    });
  });

  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = document.getElementById('btnLoginSubmit');
    submitBtn.disabled = true;
    try {
      await submitLogin(email, password);
    } catch (err) {
      showAlert(err.message, 'error');
      submitBtn.disabled = false;
    }
  });

  registerForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearAlert();
    const submitBtn = document.getElementById('btnRegisterSubmit');
    submitBtn.disabled = true;
    try {
      const source =
        sessionStorage.getItem(STORAGE_KEYS.UTM_SOURCE) ||
        (localStorage.getItem(STORAGE_KEYS.REF) ? 'affiliate' : 'direct');
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('regName').value.trim(),
          email: document.getElementById('regEmail').value.trim(),
          password: document.getElementById('regPassword').value,
          source
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Đăng ký tài khoản thất bại.');
      }
      persistSession(data.user, data.token);
      showAlert(`Tạo tài khoản thành công! Chào mừng ${data.user.name}...`, 'success');
      setTimeout(() => {
        window.location.replace(resolveRedirectUrl());
      }, 350);
    } catch (err) {
      showAlert(err.message, 'error');
      submitBtn.disabled = false;
    }
  });

  // Kiểm tra trạng thái DB từ /api/health
  fetch('/api/health')
    .then(r => r.json())
    .then(data => {
      if (!dbStatusBadge) return;
      if (data.dbEngine === 'mysql') {
        dbStatusBadge.innerHTML = '<span>✅</span><span>Database: <strong>MySQL 8.0 (eduprep_db)</strong> đang hoạt động</span>';
      } else {
        dbStatusBadge.innerHTML = '<span>ℹ️</span><span>Database: <strong>JSON Fallback</strong> (cập nhật DB_PASSWORD trong .env để bật MySQL)</span>';
      }
    })
    .catch(() => {
      if (dbStatusBadge) {
        dbStatusBadge.innerHTML = '<span>⚠️</span><span>Không kết nối được API máy chủ</span>';
      }
    });
})();
