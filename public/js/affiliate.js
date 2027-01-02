(() => {
  localStorage.removeItem('eduprep_jwt');
  localStorage.removeItem('eduprep_user');
  if (!sessionStorage.getItem('eduprep_jwt')) {
    const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${redirectTarget}`);
    return;
  }

  try {
    const u = JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
    const isAdmin = Boolean(u && u.role === 'admin');
    document.querySelectorAll('a[href="/dashboard.html"], a[href="/bang-dieu-khien"]').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
  } catch {}

  const REF_STORAGE_KEY = 'eduprep_ref_code';

  const state = {
    affiliates: [],
    attributedOrders: [],
    summary: {}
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
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `Lỗi HTTP ${res.status}`);
    }
    return data;
  }

  function updateStoredRefIndicator() {
    const stored = localStorage.getItem(REF_STORAGE_KEY) || '';
    document.getElementById('currentStoredRefText').textContent = stored || 'Chưa có';
  }

  async function captureInboundRefIfPresent() {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get('ref') || '').trim().toUpperCase();
    if (ref) {
      localStorage.setItem(REF_STORAGE_KEY, ref);
      updateStoredRefIndicator();
      try {
        await apiFetch('/api/marketing/affiliates/click', {
          method: 'POST',
          body: JSON.stringify({
            refCode: ref,
            utmSource: 'affiliate',
            utmCampaign: params.get('utm_campaign') || 'affiliate_portal',
            deviceType: detectDeviceType(),
            landingPage: window.location.pathname + window.location.search
          })
        });
        showToast(`Đã ghi nhận lượt click & lưu mã giới thiệu ${ref}!`, 'success');
      } catch {
        // Bỏ qua nếu mã thử nghiệm không có trong danh sách
      }
    } else {
      updateStoredRefIndicator();
    }
  }

  async function loadAffiliateData() {
    const data = await apiFetch('/api/marketing/affiliates');
    state.summary = data.summary || {};
    state.affiliates = Array.isArray(data.affiliates) ? data.affiliates : [];
    state.attributedOrders = Array.isArray(data.attributedOrders) ? data.attributedOrders : [];

    renderKpis();
    populateBuilderSelect();
    renderAffiliatesTable();
    renderAttributedOrders();
    updateGeneratedLink();
  }

  function renderKpis() {
    const s = state.summary;
    document.getElementById('affiliateKpiRow').innerHTML = `
      <div class="card" style="margin-bottom:0; padding:18px;">
        <div class="text-muted" style="font-size:0.8rem; font-weight:700;">TỔNG ĐỐI TÁC CTV</div>
        <div style="font-size:1.65rem; font-weight:900; color:var(--primary-dark); margin-top:4px;">
          ${s.totalPartners || 0} đối tác
        </div>
      </div>
      <div class="card" style="margin-bottom:0; padding:18px;">
        <div class="text-muted" style="font-size:0.8rem; font-weight:700;">TỔNG LƯỢT CLICK QUA LINK</div>
        <div style="font-size:1.65rem; font-weight:900; color:var(--primary); margin-top:4px;">
          ${(s.totalClicks || 0).toLocaleString('vi-VN')} clicks
        </div>
      </div>
      <div class="card" style="margin-bottom:0; padding:18px;">
        <div class="text-muted" style="font-size:0.8rem; font-weight:700;">ĐƠN CHUYỂN ĐỔI (CR TB)</div>
        <div style="font-size:1.65rem; font-weight:900; color:var(--success); margin-top:4px;">
          ${s.totalConversions || 0} đơn <small style="font-size:0.86rem;">(${s.avgConversionRate || 0}%)</small>
        </div>
      </div>
      <div class="card" style="margin-bottom:0; padding:18px;">
        <div class="text-muted" style="font-size:0.8rem; font-weight:700;">TỔNG HOA HỒNG ĐÃ CỘNG</div>
        <div style="font-size:1.65rem; font-weight:900; color:var(--orange-dark); margin-top:4px;">
          ${formatVND(s.totalEarned || 0)}
        </div>
      </div>
    `;
  }

  function populateBuilderSelect() {
    const sel = document.getElementById('builderRefSelect');
    const current = sel.value;
    sel.innerHTML = state.affiliates
      .map(
        a =>
          `<option value="${escapeHtml(a.refCode)}">${escapeHtml(a.refCode)} — ${escapeHtml(a.partnerName)}</option>`
      )
      .join('');

    const stored = localStorage.getItem(REF_STORAGE_KEY);
    if (current && state.affiliates.some(a => a.refCode === current)) {
      sel.value = current;
    } else if (stored && state.affiliates.some(a => a.refCode === stored)) {
      sel.value = stored;
    }
  }

  function updateGeneratedLink() {
    const refCode = document.getElementById('builderRefSelect').value || 'CTV01';
    const landing = document.getElementById('builderLandingSelect').value || '/';
    const campaign =
      (document.getElementById('builderCampaignInput').value || 'edu_affiliate').trim() ||
      'edu_affiliate';

    const origin = window.location.origin || 'http://localhost:3000';
    const relativeUrl =
      `${landing}?ref=${encodeURIComponent(refCode)}` +
      `&utm_source=affiliate` +
      `&utm_campaign=${encodeURIComponent(campaign)}`;

    document.getElementById('generatedAffiliateLink').value = `${origin}${relativeUrl}`;
    document.getElementById('btnOpenGeneratedLink').setAttribute('href', relativeUrl);
  }

  function renderAffiliatesTable() {
    const tbody = document.getElementById('affiliatesTbody');
    if (state.affiliates.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-muted">Chưa có cộng tác viên nào.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.affiliates
      .map(
        a => `
        <tr>
          <td><span class="badge badge-orange mono">${escapeHtml(a.refCode)}</span></td>
          <td><strong>${escapeHtml(a.partnerName)}</strong></td>
          <td><strong>${a.clicks.toLocaleString('vi-VN')}</strong></td>
          <td><strong>${a.conversions}</strong></td>
          <td><span class="badge badge-blue">${a.conversionRate}%</span></td>
          <td>${Math.round((a.commissionRate || 0.2) * 100)}%</td>
          <td><strong class="text-orange">${formatVND(a.totalEarned)}</strong></td>
          <td>
            <button type="button" class="btn btn-peach btn-sm" data-pick-ref="${escapeHtml(a.refCode)}">
              Lấy Link
            </button>
          </td>
        </tr>
      `
      )
      .join('');
  }

  function renderAttributedOrders() {
    const tbody = document.getElementById('attributedOrdersTbody');
    if (state.attributedOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-muted">Chưa có đơn hàng nào ghi nhận qua mã CTV.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.attributedOrders
      .map(order => {
        const statusHtml =
          order.status === 'paid'
            ? '<span class="badge badge-green">✓ Đã cộng HH</span>'
            : order.status === 'pending'
              ? '<span class="badge badge-amber">⏳ Chờ thanh toán</span>'
              : '<span class="badge badge-red">✕ Đã hủy</span>';

        return `
          <tr>
            <td><code>${escapeHtml(order.id)}</code></td>
            <td><span class="badge badge-orange">${escapeHtml(order.refCode)}</span></td>
            <td><strong>${escapeHtml(order.itemName)}</strong></td>
            <td>${formatVND(order.amount)}</td>
            <td><strong class="text-orange">+${formatVND(order.commission)}</strong></td>
            <td>${statusHtml}</td>
            <td style="font-size:0.8rem; color:var(--muted);">${formatDate(order.createdAt)}</td>
          </tr>
        `;
      })
      .join('');
  }

  function bindEvents() {
    document.getElementById('builderRefSelect').addEventListener('change', updateGeneratedLink);
    document.getElementById('builderLandingSelect').addEventListener('change', updateGeneratedLink);
    document.getElementById('builderCampaignInput').addEventListener('input', updateGeneratedLink);

    document.getElementById('btnCopyAffLink').addEventListener('click', async () => {
      const val = document.getElementById('generatedAffiliateLink').value;
      try {
        await navigator.clipboard.writeText(val);
        showToast('Đã sao chép link giới thiệu CTV vào bộ nhớ tạm!', 'success');
      } catch {
        document.getElementById('generatedAffiliateLink').select();
        showToast('Đã bôi đen link giới thiệu — nhấn Ctrl+C để sao chép.');
      }
    });

    document.getElementById('btnSimulateClick').addEventListener('click', async () => {
      const refCode = document.getElementById('builderRefSelect').value;
      const campaign = document.getElementById('builderCampaignInput').value.trim();
      if (!refCode) return;

      try {
        localStorage.setItem(REF_STORAGE_KEY, refCode);
        updateStoredRefIndicator();

        const res = await apiFetch('/api/marketing/affiliates/click', {
          method: 'POST',
          body: JSON.stringify({
            refCode,
            utmSource: 'affiliate',
            utmCampaign: campaign || 'test_click',
            deviceType: detectDeviceType(),
            landingPage: document.getElementById('builderLandingSelect').value
          })
        });

        await loadAffiliateData();
        document.getElementById('builderRefSelect').value = refCode;
        updateGeneratedLink();

        showToast(
          `Đã ghi nhận +1 Click cho ${refCode} (Tổng: ${res.affiliate.clicks} clicks) & lưu vào trình duyệt!`,
          'success'
        );
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnActivateDemoRef').addEventListener('click', () => {
      const refCode = document.getElementById('builderRefSelect').value || 'CTV01';
      window.location.href = `/?ref=${encodeURIComponent(refCode)}&utm_source=affiliate&utm_campaign=demo_e2e`;
    });

    document.getElementById('affiliatesTbody').addEventListener('click', e => {
      const btn = e.target.closest('[data-pick-ref]');
      if (!btn) return;
      const ref = btn.dataset.pickRef;
      document.getElementById('builderRefSelect').value = ref;
      localStorage.setItem(REF_STORAGE_KEY, ref);
      updateStoredRefIndicator();
      updateGeneratedLink();
      showToast(`Đã chọn mã ${ref} và cập nhật link giới thiệu!`);
    });

    document.getElementById('registerAffiliateForm').addEventListener('submit', async e => {
      e.preventDefault();
      const partnerName = document.getElementById('newPartnerName').value.trim();
      const refCode = document.getElementById('newRefCode').value.trim();

      try {
        const res = await apiFetch('/api/marketing/affiliates/register', {
          method: 'POST',
          body: JSON.stringify({ partnerName, refCode })
        });

        document.getElementById('newPartnerName').value = '';
        document.getElementById('newRefCode').value = '';

        await loadAffiliateData();
        document.getElementById('builderRefSelect').value = res.affiliate.refCode;
        updateGeneratedLink();

        showToast(`Đăng ký thành công mã CTV mới: ${res.affiliate.refCode}!`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('btnRefreshAffiliate').addEventListener('click', loadAffiliateData);
  }

  async function init() {
    bindEvents();
    await captureInboundRefIfPresent();
    await loadAffiliateData();
  }

  init().catch(err => console.error('[Affiliate Init Error]', err));
})();
