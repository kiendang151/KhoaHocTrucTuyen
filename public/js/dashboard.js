/**
 * public/js/dashboard.js — Thành viên 3 (Dashboard BI 5 Biểu đồ Tương tác)
 * Kết nối trực tiếp GET /api/analytics & GET /api/analytics/drilldown từ data/db.json
 * Hỗ trợ:
 *  - 5 biểu đồ tương tác Apache ECharts với Tooltip đa chiều
 *  - Bộ lọc động (khoảng ngày, tháng, danh mục, kênh UTM, thiết bị)
 *  - Cross-filtering giữa Biểu đồ 1 (Tháng), Biểu đồ 4 (Kênh LTV) và toàn bộ Dashboard
 *  - Drill-down Modal (xem chi tiết đơn hàng / học viên / securityLogs + tìm kiếm + xuất CSV)
 */

(() => {
  localStorage.removeItem('eduprep_jwt');
  localStorage.removeItem('eduprep_user');
  const authToken = sessionStorage.getItem('eduprep_jwt') || '';
  if (!authToken) {
    const redirectTarget = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${redirectTarget}`);
    return;
  }

  function renderAdminForbiddenView(detailMessage) {
    const main = document.querySelector('main.container');
    if (main) {
      main.innerHTML = `
        <section class="card" style="max-width:640px; margin:36px auto; text-align:center; padding:34px 28px;">
          <span class="ribbon-tag">HTTP 403 • Khu vực Quản trị viên (Admin)</span>
          <h2 style="color: var(--primary-dark); margin: 12px 0 10px;">Bạn không có quyền truy cập Dashboard BI</h2>
          <p class="text-muted" style="margin-bottom:20px;">
            ${escapeHtml(detailMessage || 'Dashboard BI chứa dữ liệu doanh thu, đơn hàng và nhật ký an ninh nội bộ nên chỉ dành riêng cho tài khoản Quản trị viên (Admin).')}
          </p>
          <div class="flex-row" style="justify-content:center;">
            <a href="/index.html" class="btn btn-primary">← Quay về Trang chủ</a>
            <button type="button" id="btnSwitchToAdminLogin" class="btn btn-orange">Đăng xuất để đăng nhập Admin</button>
          </div>
        </section>
      `;
      const btn = document.getElementById('btnSwitchToAdminLogin');
      if (btn) {
        btn.addEventListener('click', () => {
          sessionStorage.removeItem('eduprep_jwt');
          sessionStorage.removeItem('eduprep_user');
          window.location.replace('/login.html?redirect=%2Fdashboard.html');
        });
      }
    }
  }

  const savedUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
    } catch {
      return null;
    }
  })();
  if (!savedUser || savedUser.role !== 'admin') {
    document.addEventListener('DOMContentLoaded', () => {
      renderAdminForbiddenView();
    });
    return;
  }

  const state = {
    filters: {
      from: '',
      to: '',
      month: '',
      category: 'all',
      source: 'all',
      deviceType: 'all'
    },
    funnelMode: 'learning',     // 'learning' | 'ecommerce'
    corrMode: 'buckets',        // 'buckets' | 'scatter'
    secMode: 'category',        // 'category' | 'trend'
    data: null,
    metaInitialized: false,
    charts: {
      revenue: null,
      funnel: null,
      progress: null,
      ltv: null,
      security: null
    },
    drilldown: {
      columns: [],
      rows: [],
      title: ''
    }
  };

  // ==================== FORMATTERS & HELPERS ====================

  function fmtVnd(value) {
    const num = Number(value) || 0;
    return num.toLocaleString('vi-VN') + ' đ';
  }

  function fmtVndShort(value) {
    const num = Number(value) || 0;
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(2) + ' tỷ';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + ' Tr';
    if (num >= 1_000) return Math.round(num / 1_000) + 'K';
    return String(num);
  }

  function fmtDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function showError(msg) {
    const box = document.getElementById('dashboardAlert');
    if (!box) return;
    if (!msg) {
      box.style.display = 'none';
      return;
    }
    box.textContent = msg;
    box.style.display = 'flex';
  }

  function buildQueryString(extra = {}) {
    const params = new URLSearchParams();
    const f = state.filters;
    if (f.from) params.set('from', f.from);
    if (f.to) params.set('to', f.to);
    if (f.month) params.set('month', f.month);
    if (f.category && f.category !== 'all') params.set('category', f.category);
    if (f.source && f.source !== 'all') params.set('source', f.source);
    if (f.deviceType && f.deviceType !== 'all') params.set('deviceType', f.deviceType);
    for (const [k, v] of Object.entries(extra)) {
      if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
    }
    return params.toString();
  }

  // Bảo đảm thư viện ECharts sẵn sàng (fallback CDN dự phòng nếu jsDelivr bị chậm)
  function ensureEChartsLoaded() {
    if (typeof window.echarts !== 'undefined') return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/echarts@5.5.1/dist/echarts.min.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Không thể tải thư viện Apache ECharts từ CDN.'));
      document.head.appendChild(script);
    });
  }

  // ==================== FETCH DATA ====================

  async function fetchAndRender(silent = false) {
    showError('');
    try {
      const qs = buildQueryString();
      const token = sessionStorage.getItem('eduprep_jwt') || '';
      const res = await fetch(`/api/analytics${qs ? '?' + qs : ''}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.status === 403) {
        const errBody = await res.json().catch(() => ({}));
        renderAdminForbiddenView(errBody.message || 'Chỉ tài khoản Admin mới được phép truy cập Dashboard BI.');
        return;
      }
      if (res.status === 401) {
        sessionStorage.removeItem('eduprep_jwt');
        sessionStorage.removeItem('eduprep_user');
        window.location.replace('/login.html?redirect=%2Fdashboard.html');
        return;
      }
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      state.data = data;

      populateFilterOptions(data.meta);
      syncFilterControls();
      renderHeroAndKpis(data);
      renderActiveFilterChips(data.meta);
      renderAllCharts(data);
      renderInsights(data.insights || []);
      renderTopProducts(data.topProducts || []);
      renderRecentSecurity(data.securityMonitoring?.recentLogs || []);

      if (!silent) {
        showToast('Đã cập nhật số liệu Dashboard BI từ DB thực!', 'success');
      }
    } catch (err) {
      console.error('[Dashboard Error]', err);
      showError(`Không thể tải dữ liệu Dashboard: ${err.message}`);
    }
  }

  function populateFilterOptions(meta) {
    if (state.metaInitialized || !meta) return;
    state.metaInitialized = true;

    const fromEl = document.getElementById('filterFrom');
    const toEl = document.getElementById('filterTo');
    if (meta.dateBounds) {
      fromEl.min = meta.dateBounds.min;
      fromEl.max = meta.dateBounds.max;
      toEl.min = meta.dateBounds.min;
      toEl.max = meta.dateBounds.max;
    }

    const monthSel = document.getElementById('filterMonth');
    monthSel.innerHTML = '<option value="">Tất cả 6 tháng</option>';
    (meta.availableMonths || []).forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.key;
      opt.textContent = m.label;
      monthSel.appendChild(opt);
    });

    const catSel = document.getElementById('filterCategory');
    catSel.innerHTML = '<option value="all">Tất cả danh mục</option>';
    (meta.availableCategories || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      catSel.appendChild(opt);
    });

    const srcSel = document.getElementById('filterSource');
    srcSel.innerHTML = '<option value="all">Tất cả kênh UTM</option>';
    (meta.availableSources || []).forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.key;
      opt.textContent = s.label;
      srcSel.appendChild(opt);
    });
  }

  function syncFilterControls() {
    document.getElementById('filterFrom').value = state.filters.from;
    document.getElementById('filterTo').value = state.filters.to;
    document.getElementById('filterMonth').value = state.filters.month;
    document.getElementById('filterCategory').value = state.filters.category;
    document.getElementById('filterSource').value = state.filters.source;
    document.getElementById('filterDevice').value = state.filters.deviceType;

    // Viền nổi bật cho biểu đồ đang đóng vai trò Cross-filter
    document.getElementById('cardChart1').classList.toggle('cross-active', Boolean(state.filters.month));
    document.getElementById('cardChart4').classList.toggle('cross-active', state.filters.source !== 'all');
  }

  function renderActiveFilterChips(meta) {
    const container = document.getElementById('activeFilterChips');
    const chips = [];
    const f = state.filters;

    if (f.from || f.to) {
      chips.push({
        key: 'date',
        label: `Ngày: ${f.from || '...'} → ${f.to || '...'}`
      });
    }
    if (f.month) {
      const mObj = (meta.availableMonths || []).find(m => m.key === f.month);
      chips.push({
        key: 'month',
        label: `Cross-filter Tháng: ${mObj ? mObj.label : f.month}`
      });
    }
    if (f.category !== 'all') {
      chips.push({ key: 'category', label: `Danh mục: ${f.category}` });
    }
    if (f.source !== 'all') {
      const sObj = (meta.availableSources || []).find(s => s.key === f.source);
      chips.push({
        key: 'source',
        label: `Cross-filter Kênh: ${sObj ? sObj.label : f.source}`
      });
    }
    if (f.deviceType !== 'all') {
      chips.push({ key: 'deviceType', label: `Thiết bị: ${f.deviceType.toUpperCase()}` });
    }

    if (!chips.length) {
      container.innerHTML =
        '<span class="text-muted">Chưa áp dụng bộ lọc chéo — Nhấp vào cột trên <strong>Biểu đồ 1 (Tháng)</strong> hoặc <strong>Biểu đồ 4 (Kênh LTV)</strong> để Cross-filter toàn Dashboard.</span>';
      return;
    }

    container.innerHTML =
      '<strong style="font-size:0.82rem;color:var(--primary-dark);">Đang lọc:</strong>' +
      chips
        .map(
          c =>
            `<span class="filter-chip">${escapeHtml(c.label)} <button type="button" data-remove-chip="${c.key}" title="Gỡ bộ lọc">×</button></span>`
        )
        .join('');

    container.querySelectorAll('[data-remove-chip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-remove-chip');
        if (key === 'date') {
          state.filters.from = '';
          state.filters.to = '';
        } else if (key === 'month') {
          state.filters.month = '';
        } else {
          state.filters[key] = 'all';
        }
        fetchAndRender(true);
      });
    });
  }

  // ==================== HERO & KPI CARDS ====================

  function renderHeroAndKpis(data) {
    const { kpis, meta, progressVsRenewal, securityMonitoring } = data;
    const ds = meta.datasetCounts || {};

    document.getElementById('metaProducts').textContent = `${ds.totalProducts || 0} khóa & tài liệu`;
    document.getElementById('metaOrders').textContent = `${ds.filteredOrders || 0} / ${ds.totalOrdersAll || 0} đơn`;
    document.getElementById('metaEvents').textContent = `${(ds.filteredEvents || 0).toLocaleString('vi-VN')} / ${(ds.totalEventsAll || 0).toLocaleString('vi-VN')}`;
    document.getElementById('metaSecurity').textContent = `${ds.filteredSecurityLogs || 0} / ${ds.totalSecurityLogsAll || 0} logs`;

    const periodText = state.filters.month
      ? `Tháng ${state.filters.month}`
      : `${state.filters.from || meta.dateBounds?.min || '2026-07-01'} → ${state.filters.to || meta.dateBounds?.max || '2026-12-27'}`;
    document.getElementById('heroPeriodBadge').textContent = `Kỳ dữ liệu: ${periodText}`;
    document.getElementById('heroPearsonBadge').textContent = `Tương quan Tiến độ ↔ Gia hạn: r = ${progressVsRenewal.pearsonR} (nhóm r = ${progressVsRenewal.bucketPearsonR})`;
    document.getElementById('heroUpdatedBadge').textContent = `Cập nhật: ${new Date(meta.generatedAt).toLocaleTimeString('vi-VN')}`;

    // KPI 1: Revenue
    document.getElementById('kpiRevenue').textContent = fmtVnd(kpis.totalRevenue);
    document.getElementById('kpiAov').textContent = `AOV: ${fmtVndShort(kpis.aov)}`;
    const revGEl = document.getElementById('kpiRevGrowth');
    if (kpis.revenueGrowthMoM !== null && kpis.revenueGrowthMoM !== undefined) {
      const sign = kpis.revenueGrowthMoM >= 0 ? '+' : '';
      revGEl.textContent = `${sign}${kpis.revenueGrowthMoM}% MoM`;
      revGEl.className = `badge ${kpis.revenueGrowthMoM >= 0 ? 'badge-green' : 'badge-red'}`;
    } else {
      revGEl.textContent = '1 kỳ lọc';
      revGEl.className = 'badge badge-slate';
    }

    // KPI 2: Orders
    document.getElementById('kpiOrders').textContent = `${kpis.totalOrders.toLocaleString('vi-VN')} đơn`;
    document.getElementById('kpiPaidOrders').textContent = `Paid: ${kpis.paidOrders} • Hủy: ${kpis.cancelledOrders}`;
    document.getElementById('kpiSuccessRate').textContent = `${kpis.paymentSuccessRate}% Paid`;

    // KPI 3: Students
    document.getElementById('kpiStudents').textContent = `${kpis.totalStudents.toLocaleString('vi-VN')} HV`;
    document.getElementById('kpiPayingStudents').textContent = `Trả phí: ${kpis.payingStudents}`;
    const payRate = kpis.totalStudents ? ((kpis.payingStudents / kpis.totalStudents) * 100).toFixed(1) : '0.0';
    document.getElementById('kpiPayingRate').textContent = `${payRate}% mua`;

    // KPI 4: Certificates & Completion
    document.getElementById('kpiCerts').textContent = `${kpis.certificatesIssued} chứng chỉ`;
    document.getElementById('kpiCompletionRate').textContent = `${kpis.completionRate}% hoàn thành`;

    // KPI 5: Renewal
    document.getElementById('kpiRenewal').textContent = `${kpis.avgRenewalRate}%`;
    document.getElementById('kpiPearson').textContent = `r = ${progressVsRenewal.pearsonR}`;

    // KPI 6: Security
    document.getElementById('kpiSecurity').textContent = `${kpis.totalSecurityIncidents} sự kiện`;
    document.getElementById('kpiHighSec').textContent = `Mức High: ${kpis.highSeverityIncidents}`;
    document.getElementById('kpiPayErr').textContent = `Lỗi TT: ${kpis.paymentErrorRate}%`;

    // Security mini strip inside Chart 5
    const catMap = {};
    (securityMonitoring.categories || []).forEach(c => {
      catMap[c.key] = c.count;
    });
    document.getElementById('secPayErrRate').textContent = `${securityMonitoring.rates.paymentErrorRate}%`;
    document.getElementById('secCancelRate').textContent = `${securityMonitoring.rates.cancelRate}%`;
    document.getElementById('sec409Count').textContent = `${catMap.device_conflict_409 || 0} vụ`;
    document.getElementById('sec403Count').textContent = `${catMap.signed_url_403 || 0} vụ`;
  }

  // ==================== CHARTS INITIALIZATION & RENDERING ====================

  function getOrInitChart(key, domId) {
    const dom = document.getElementById(domId);
    if (!dom) return null;
    if (!state.charts[key]) {
      state.charts[key] = window.echarts.init(dom);
    }
    return state.charts[key];
  }

  function renderAllCharts(data) {
    renderChart1Revenue(data);
    renderChart2Funnel(data);
    renderChart3ProgressRenewal(data);
    renderChart4Ltv(data);
    renderChart5Security(data);
  }

  // ---------- BIỂU ĐỒ 1: TIME-SERIES DOANH THU & ĐƠN HÀNG 6 THÁNG ----------
  function renderChart1Revenue(data) {
    const chart = getOrInitChart('revenue', 'chartRevenueTimeSeries');
    if (!chart) return;
    const rows = data.revenueTimeSeries || [];

    const totalRev = rows.reduce((s, r) => s + r.revenue, 0);
    const totalPaid = rows.reduce((s, r) => s + r.paidOrders, 0);
    document.getElementById('chart1SummaryNote').textContent =
      `${rows.length} kỳ • ${fmtVndShort(totalRev)} • ${totalPaid} đơn paid`;

    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#38bdf8',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter(params) {
          const idx = params[0]?.dataIndex ?? 0;
          const r = rows[idx];
          if (!r) return '';
          const growthLine =
            r.growthPct !== null
              ? `<div style="margin-top:4px;">Tăng trưởng MoM: <strong style="color:${r.growthPct >= 0 ? '#4ade80' : '#f87171'};">${r.growthPct >= 0 ? '+' : ''}${r.growthPct}%</strong></div>`
              : '';
          return `
            <div style="min-width:220px;">
              <div style="font-weight:800;font-size:13px;color:#fde68a;margin-bottom:6px;">Tháng ${r.label}</div>
              <div>Doanh thu thực thu: <strong style="color:#38bdf8;">${fmtVnd(r.revenue)}</strong></div>
              <div>Đơn thanh toán (Paid): <strong style="color:#4ade80;">${r.paidOrders}</strong> / ${r.totalOrders} đơn</div>
              <div>Đơn chờ / Đơn hủy: <strong>${r.pendingOrders}</strong> chờ • <strong style="color:#f87171;">${r.cancelledOrders}</strong> hủy</div>
              <div>Giá trị đơn TB (AOV): <strong>${fmtVnd(r.aov)}</strong></div>
              <div>Học viên đăng ký mới: <strong>${r.newUsers}</strong> học viên</div>
              ${growthLine}
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">
                Nhấp vào cột để lọc chéo toàn Dashboard theo ${r.label}
              </div>
            </div>`;
        }
      },
      legend: {
        top: 0,
        textStyle: { color: '#334155', fontWeight: 600 }
      },
      grid: { left: 66, right: 56, top: 46, bottom: 34 },
      xAxis: {
        type: 'category',
        data: rows.map(r => r.label),
        axisLine: { lineStyle: { color: '#cbd5e1' } },
        axisLabel: { color: '#334155', fontWeight: 700 }
      },
      yAxis: [
        {
          type: 'value',
          name: 'Doanh thu (VNĐ)',
          nameTextStyle: { color: '#64748b', fontWeight: 600 },
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
          axisLabel: { color: '#475569', formatter: v => fmtVndShort(v) }
        },
        {
          type: 'value',
          name: 'Số đơn hàng',
          nameTextStyle: { color: '#64748b', fontWeight: 600 },
          splitLine: { show: false },
          axisLabel: { color: '#475569' }
        }
      ],
      series: [
        {
          name: 'Doanh thu (VNĐ)',
          type: 'bar',
          barMaxWidth: 46,
          data: rows.map(r => ({
            value: r.revenue,
            monthKey: r.key,
            itemStyle: {
              borderRadius: [8, 8, 0, 0],
              color:
                state.filters.month === r.key
                  ? '#f97316'
                  : new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                      { offset: 0, color: '#0ea5e9' },
                      { offset: 1, color: '#0b5ed7' }
                    ])
            }
          }))
        },
        {
          name: 'Đơn thanh toán (Paid)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 9,
          lineStyle: { width: 3, color: '#f97316' },
          itemStyle: { color: '#f97316', borderColor: '#fff', borderWidth: 2 },
          areaStyle: {
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(249, 115, 22, 0.20)' },
              { offset: 1, color: 'rgba(249, 115, 22, 0.01)' }
            ])
          },
          data: rows.map(r => r.paidOrders)
        },
        {
          name: 'Đơn hủy (Cancelled)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbol: 'diamond',
          symbolSize: 7,
          lineStyle: { width: 2, type: 'dashed', color: '#dc2626' },
          itemStyle: { color: '#dc2626' },
          data: rows.map(r => r.cancelledOrders)
        }
      ]
    };

    chart.setOption(option, true);
    chart.off('click');
    chart.on('click', params => {
      const r = rows[params.dataIndex];
      if (!r) return;
      // Toggle Cross-filter theo tháng
      if (state.filters.month === r.key) {
        state.filters.month = '';
        showToast(`Đã gỡ lọc chéo tháng ${r.label}.`, 'info');
      } else {
        state.filters.month = r.key;
        showToast(`Cross-filter: Đang lọc toàn Dashboard theo ${r.label}`, 'success');
      }
      fetchAndRender(true);
    });
  }

  // ---------- BIỂU ĐỒ 2: PHỄU HỌC TẬP & PHỄU SỰ KIỆN TMĐT ----------
  function renderChart2Funnel(data) {
    const chart = getOrInitChart('funnel', 'chartLearningFunnel');
    if (!chart) return;

    const funnelObj = data.learningFunnel || {};
    const devText = (funnelObj.deviceBreakdown || [])
      .map(d => `${d.label} ${d.pct}%`)
      .join(' • ');
    document.getElementById('chart2DeviceNote').textContent = devText || 'Thiết bị: --';

    const isLearning = state.funnelMode === 'learning';
    const items = isLearning ? funnelObj.stages || [] : funnelObj.ecommerceFunnel || [];
    const palette = isLearning
      ? ['#0b5ed7', '#0ea5e9', '#f97316', '#16a34a']
      : ['#052c65', '#0b5ed7', '#0ea5e9', '#f97316', '#16a34a'];

    const option = {
      color: palette,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#38bdf8',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter(p) {
          const raw = p.data.raw;
          if (!raw) return '';
          if (!isLearning) {
            return `
              <div style="min-width:200px;">
                <div style="font-weight:800;color:#fde68a;margin-bottom:5px;">${raw.stage}</div>
                <div>Số sự kiện ghi nhận: <strong>${raw.count.toLocaleString('vi-VN')}</strong></div>
                <div>Tỷ lệ so với đỉnh phễu: <strong style="color:#38bdf8;">${raw.pctOfTop}%</strong></div>
              </div>`;
          }
          return `
            <div style="min-width:215px;">
              <div style="font-weight:800;color:#fde68a;margin-bottom:5px;">${raw.stage}</div>
              <div>Số lượng học viên: <strong style="color:#38bdf8;">${raw.count.toLocaleString('vi-VN')}</strong></div>
              <div>Tỷ lệ so với đầu phễu: <strong>${raw.pctOfTop}%</strong></div>
              <div>Chuyển đổi từ bước trước: <strong style="color:#4ade80;">${raw.conversionFromPrev}%</strong></div>
              <div>Tỷ lệ rơi rụng (Drop-off): <strong style="color:#f87171;">${raw.dropOffRate}%</strong></div>
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">
                Nhấp để mở Drill-down danh sách học viên
              </div>
            </div>`;
        }
      },
      series: [
        {
          name: isLearning ? 'Phễu học tập' : 'Phễu sự kiện TMĐT',
          type: 'funnel',
          left: '8%',
          right: '8%',
          top: 14,
          bottom: 14,
          minSize: '44%',
          maxSize: '95%',
          sort: 'none',
          gap: 5,
          label: {
            show: true,
            position: 'inside',
            color: '#ffffff',
            fontWeight: 700,
            fontSize: 12,
            formatter(p) {
              const raw = p.data.raw;
              return `${raw.stage}: ${raw.count} (${raw.pctOfTop}%)`;
            }
          },
          itemStyle: {
            borderColor: '#ffffff',
            borderWidth: 2,
            borderRadius: 6
          },
          emphasis: {
            label: { fontSize: 13 }
          },
          data: items.map(it => ({
            name: it.stage,
            value: it.count,
            raw: it
          }))
        }
      ]
    };

    chart.setOption(option, true);
    chart.off('click');
    chart.on('click', params => {
      if (!isLearning || !params.data?.raw) return;
      openDrilldown('funnel', params.data.raw.key);
    });
  }

  // ---------- BIỂU ĐỒ 3: TƯƠNG QUAN TIẾN ĐỘ HỌC & TỶ LỆ GIA HẠN ----------
  function renderChart3ProgressRenewal(data) {
    const chart = getOrInitChart('progress', 'chartProgressRenewal');
    if (!chart) return;

    const pvr = data.progressVsRenewal || { buckets: [], scatterPoints: [], pearsonR: 0, bucketPearsonR: 0 };
    document.getElementById('chart3PearsonNote').textContent =
      `Pearson cá nhân r = ${pvr.pearsonR} • Nhóm r = ${pvr.bucketPearsonR}`;

    if (state.corrMode === 'scatter') {
      const renewedPts = (pvr.scatterPoints || []).filter(p => p.renewed);
      const nonRenewedPts = (pvr.scatterPoints || []).filter(p => !p.renewed);

      const option = {
        tooltip: {
          trigger: 'item',
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          borderColor: '#f97316',
          borderWidth: 1,
          textStyle: { color: '#f8fafc', fontSize: 12 },
          formatter(p) {
            const pt = p.data.raw;
            return `
              <div style="min-width:210px;">
                <div style="font-weight:800;color:#fde68a;margin-bottom:4px;">${escapeHtml(pt.userName)} (${pt.userId})</div>
                <div>Tiến độ học TB: <strong style="color:#38bdf8;">${pt.progressPct}%</strong></div>
                <div>Trạng thái gia hạn: <strong style="color:${pt.renewed ? '#4ade80' : '#f87171'};">${pt.renewed ? 'Đã gia hạn' : 'Chưa gia hạn'}</strong></div>
                <div>Tổng chi tiêu: <strong>${fmtVnd(pt.totalSpent)}</strong> (${pt.ordersCount} đơn)</div>
                <div>Kênh UTM: <strong>${escapeHtml(pt.sourceLabel)}</strong></div>
              </div>`;
          }
        },
        legend: { top: 0, textStyle: { color: '#334155', fontWeight: 600 } },
        grid: { left: 66, right: 24, top: 42, bottom: 42 },
        xAxis: {
          type: 'value',
          name: 'Tiến độ học (%)',
          nameLocation: 'middle',
          nameGap: 26,
          min: 0,
          max: 105,
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
        },
        yAxis: {
          type: 'value',
          name: 'Tổng chi tiêu (VNĐ)',
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
          axisLabel: { formatter: v => fmtVndShort(v) }
        },
        series: [
          {
            name: 'Đã gia hạn',
            type: 'scatter',
            symbolSize: (_val, params) => Math.min(22, Math.max(9, 7 + ((params?.data?.raw?.ordersCount) || 1) * 3)),
            itemStyle: { color: 'rgba(22, 163, 74, 0.82)', borderColor: '#fff', borderWidth: 1.5 },
            data: renewedPts.map(pt => ({ value: [pt.progressPct, pt.totalSpent], raw: pt }))
          },
          {
            name: 'Chưa gia hạn',
            type: 'scatter',
            symbolSize: (_val, params) => Math.min(18, Math.max(8, 7 + ((params?.data?.raw?.ordersCount) || 1) * 2)),
            itemStyle: { color: 'rgba(249, 115, 22, 0.78)', borderColor: '#fff', borderWidth: 1.5 },
            data: nonRenewedPts.map(pt => ({ value: [pt.progressPct, pt.totalSpent], raw: pt }))
          }
        ]
      };
      chart.setOption(option, true);
      chart.off('click');
      chart.on('click', params => {
        if (params.data?.raw?.bucket) openDrilldown('progress_bucket', params.data.raw.bucket);
      });
      return;
    }

    // Chế độ mặc định: 4 Nhóm tiến độ (Combo Bar + Line)
    const buckets = pvr.buckets || [];
    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#f97316',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter(params) {
          const b = buckets[params[0]?.dataIndex ?? 0];
          if (!b) return '';
          return `
            <div style="min-width:215px;">
              <div style="font-weight:800;color:#fde68a;margin-bottom:5px;">Nhóm tiến độ ${b.bucket}</div>
              <div>Số học viên trả phí: <strong>${b.users}</strong> học viên</div>
              <div>Số học viên gia hạn: <strong style="color:#4ade80;">${b.renewedUsers}</strong> học viên</div>
              <div>Tỷ lệ gia hạn: <strong style="color:#fb923c;">${b.renewalRate}%</strong></div>
              <div>Tiến độ học TB: <strong>${b.avgProgress}%</strong></div>
              <div>Chi tiêu TB/học viên: <strong style="color:#38bdf8;">${fmtVnd(b.avgRevenue)}</strong></div>
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">
                Nhấp để mở Drill-down danh sách học viên nhóm ${b.bucket}
              </div>
            </div>`;
        }
      },
      legend: { top: 0, textStyle: { color: '#334155', fontWeight: 600 } },
      grid: { left: 48, right: 54, top: 44, bottom: 32 },
      xAxis: {
        type: 'category',
        data: buckets.map(b => b.bucket),
        axisLabel: { color: '#334155', fontWeight: 700 }
      },
      yAxis: [
        {
          type: 'value',
          name: 'Học viên',
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
        },
        {
          type: 'value',
          name: 'Gia hạn (%)',
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { formatter: '{value}%' }
        }
      ],
      series: [
        {
          name: 'Số học viên trả phí',
          type: 'bar',
          barMaxWidth: 42,
          itemStyle: {
            borderRadius: [8, 8, 0, 0],
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#93c5fd' },
              { offset: 1, color: '#2563eb' }
            ])
          },
          data: buckets.map(b => b.users)
        },
        {
          name: 'Tỷ lệ gia hạn (%)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 10,
          lineStyle: { width: 3.5, color: '#f97316' },
          itemStyle: { color: '#ea580c', borderColor: '#fff', borderWidth: 2 },
          label: {
            show: true,
            position: 'top',
            formatter: '{c}%',
            color: '#c2410c',
            fontWeight: 800,
            fontSize: 11
          },
          data: buckets.map(b => b.renewalRate)
        }
      ]
    };

    chart.setOption(option, true);
    chart.off('click');
    chart.on('click', params => {
      const b = buckets[params.dataIndex];
      if (b) openDrilldown('progress_bucket', b.key);
    });
  }

  // ---------- BIỂU ĐỒ 4: PHÂN TÍCH NGUỒN HỌC VIÊN MANG LẠI LTV CAO NHẤT ----------
  function renderChart4Ltv(data) {
    const chart = getOrInitChart('ltv', 'chartLtvBySource');
    if (!chart) return;
    const rows = data.ltvBySource || [];

    const top = rows[0];
    document.getElementById('chart4TopChannelNote').textContent = top
      ? `Top LTV: ${top.sourceLabel} (${fmtVndShort(top.avgLtv)})`
      : 'Top LTV: --';

    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#38bdf8',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter(params) {
          const r = rows[params[0]?.dataIndex ?? 0];
          if (!r) return '';
          return `
            <div style="min-width:230px;">
              <div style="font-weight:800;color:#fde68a;margin-bottom:5px;">${escapeHtml(r.sourceLabel)}</div>
              <div>LTV TB / HV trả phí: <strong style="color:#38bdf8;">${fmtVnd(r.avgLtv)}</strong></div>
              <div>LTV TB / tổng HV đăng ký: <strong>${fmtVnd(r.avgLtvAll)}</strong></div>
              <div>Tổng doanh thu kênh: <strong style="color:#4ade80;">${fmtVnd(r.totalRevenue)}</strong></div>
              <div>Học viên trả phí / Đăng ký: <strong>${r.payingStudents} / ${r.students}</strong> (${r.payingRate}%)</div>
              <div>Tỷ lệ gia hạn kênh: <strong style="color:#fb923c;">${r.renewalRate}%</strong></div>
              <div>Số đơn TB / HV trả phí: <strong>${r.avgOrdersPerPayingUser}</strong> đơn</div>
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">
                Nhấp để Cross-filter toàn Dashboard theo kênh này
              </div>
            </div>`;
        }
      },
      legend: { top: 0, textStyle: { color: '#334155', fontWeight: 600 } },
      grid: { left: 66, right: 54, top: 44, bottom: 42 },
      xAxis: {
        type: 'category',
        data: rows.map(r => r.sourceLabel),
        axisLabel: { color: '#334155', fontWeight: 700, interval: 0, rotate: 12 }
      },
      yAxis: [
        {
          type: 'value',
          name: 'LTV TB (VNĐ)',
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } },
          axisLabel: { formatter: v => fmtVndShort(v) }
        },
        {
          type: 'value',
          name: 'Chuyển đổi (%)',
          min: 0,
          max: 100,
          splitLine: { show: false },
          axisLabel: { formatter: '{value}%' }
        }
      ],
      series: [
        {
          name: 'LTV TB / HV trả phí',
          type: 'bar',
          barMaxWidth: 44,
          label: {
            show: true,
            position: 'insideTop',
            distance: 8,
            formatter: p => fmtVndShort(p.value),
            color: '#ffffff',
            fontWeight: 800,
            fontSize: 10.5
          },
          labelLayout: { hideOverlap: true },
          data: rows.map((r, i) => ({
            value: r.avgLtv,
            itemStyle: {
              borderRadius: [8, 8, 0, 0],
              color:
                state.filters.source === r.source
                  ? '#f97316'
                  : i === 0
                  ? '#0b5ed7'
                  : i === 1
                  ? '#0284c7'
                  : i === 2
                  ? '#14b8a6'
                  : '#64748b'
            }
          }))
        },
        {
          name: 'Tỷ lệ chuyển đổi trả phí (%)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 8,
          z: 5,
          lineStyle: { width: 3, color: '#16a34a' },
          itemStyle: { color: '#16a34a', borderColor: '#fff', borderWidth: 2 },
          data: rows.map(r => r.payingRate)
        }
      ]
    };

    chart.setOption(option, true);
    chart.off('click');
    chart.on('click', params => {
      const r = rows[params.dataIndex];
      if (!r) return;
      if (state.filters.source === r.source) {
        state.filters.source = 'all';
        showToast(`Đã gỡ lọc chéo nguồn ${r.sourceLabel}.`, 'info');
      } else {
        state.filters.source = r.source;
        showToast(`Cross-filter: Đang lọc toàn Dashboard theo kênh ${r.sourceLabel}`, 'success');
      }
      fetchAndRender(true);
    });
  }

  // ---------- BIỂU ĐỒ 5: GIÁM SÁT AN TOÀN VẬN HÀNH ----------
  function renderChart5Security(data) {
    const chart = getOrInitChart('security', 'chartSecurityOps');
    if (!chart) return;

    const sec = data.securityMonitoring || { categories: [], monthlyTrend: [] };
    const cats = sec.categories || [];
    const trend = sec.monthlyTrend || [];

    const secColors = {
      payment_error: '#dc2626',
      auth_anomaly: '#f97316',
      device_conflict_409: '#0b5ed7',
      signed_url_403: '#9333ea',
      abnormal_cancel: '#eab308'
    };

    if (state.secMode === 'trend') {
      const option = {
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          borderColor: '#f87171',
          borderWidth: 1,
          textStyle: { color: '#f8fafc', fontSize: 12 }
        },
        legend: {
          top: 0,
          type: 'scroll',
          textStyle: { color: '#334155', fontSize: 11, fontWeight: 600 }
        },
        grid: { left: 42, right: 18, top: 38, bottom: 28 },
        xAxis: {
          type: 'category',
          data: trend.map(t => t.label),
          axisLabel: { color: '#334155', fontWeight: 700 }
        },
        yAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
        },
        series: cats.map(c => ({
          name: c.shortLabel,
          type: 'bar',
          stack: 'security',
          barMaxWidth: 36,
          itemStyle: { color: secColors[c.key] || '#64748b' },
          data: trend.map(t => t[c.key] || 0)
        }))
      };

      chart.setOption(option, true);
      chart.off('click');
      chart.on('click', () => {
        openDrilldown('security', '');
      });
      return;
    }

    // Chế độ mặc định: Horizontal Bar theo 5 nhóm sự cố (tách mức High vs Medium/Low)
    const option = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#f87171',
        borderWidth: 1,
        textStyle: { color: '#f8fafc', fontSize: 12 },
        formatter(params) {
          const c = cats[params[0]?.dataIndex ?? 0];
          if (!c) return '';
          return `
            <div style="min-width:220px;">
              <div style="font-weight:800;color:#fca5a5;margin-bottom:5px;">${escapeHtml(c.label)}</div>
              <div>Tổng số sự cố: <strong>${c.count}</strong> vụ</div>
              <div>Mức nghiêm trọng cao (High): <strong style="color:#f87171;">${c.high}</strong></div>
              <div>Mức trung bình (Medium): <strong style="color:#fbbf24;">${c.medium}</strong></div>
              <div>Mức thấp (Low): <strong style="color:#94a3b8;">${c.low}</strong></div>
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;border-top:1px solid rgba(255,255,255,0.12);padding-top:4px;">
                Nhấp để xem nhật ký securityLogs của nhóm này
              </div>
            </div>`;
        }
      },
      legend: { top: 0, textStyle: { color: '#334155', fontWeight: 600, fontSize: 11 } },
      grid: { left: 145, right: 28, top: 34, bottom: 22 },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#e2e8f0', type: 'dashed' } }
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: cats.map(c => c.shortLabel),
        axisLabel: { color: '#0f172a', fontWeight: 700, fontSize: 11.5 }
      },
      series: [
        {
          name: 'Nghiêm trọng (High)',
          type: 'bar',
          stack: 'sev',
          barMaxWidth: 24,
          itemStyle: { color: '#dc2626', borderRadius: [0, 0, 0, 0] },
          data: cats.map(c => c.high)
        },
        {
          name: 'Trung bình (Medium)',
          type: 'bar',
          stack: 'sev',
          barMaxWidth: 24,
          itemStyle: { color: '#f59e0b' },
          data: cats.map(c => c.medium)
        },
        {
          name: 'Thấp (Low)',
          type: 'bar',
          stack: 'sev',
          barMaxWidth: 24,
          itemStyle: { color: '#94a3b8', borderRadius: [0, 6, 6, 0] },
          data: cats.map(c => c.low)
        }
      ]
    };

    chart.setOption(option, true);
    chart.off('click');
    chart.on('click', params => {
      const c = cats[params.dataIndex];
      if (c) openDrilldown('security', c.key);
    });
  }

  // ==================== INSIGHTS & TABLES ====================

  function renderInsights(insights) {
    const el = document.getElementById('insightsContainer');
    if (!insights.length) {
      el.innerHTML = '<p class="text-muted">Chưa đủ dữ liệu trong bộ lọc hiện tại để tổng hợp nhận định.</p>';
      return;
    }
    el.innerHTML = insights
      .map(
        ins => `
        <div class="insight-item tone-${escapeHtml(ins.tone || 'info')}">
          <div class="insight-tag">${escapeHtml(ins.tag)}</div>
          <div>${escapeHtml(ins.text)}</div>
        </div>`
      )
      .join('');
  }

  function renderTopProducts(products) {
    const tbody = document.getElementById('topProductsBody');
    if (!products.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-muted">Không có đơn hàng trả phí nào trong kỳ lọc.</td></tr>';
      return;
    }
    tbody.innerHTML = products
      .map(
        (p, idx) => `
        <tr class="clickable-row" data-product-id="${escapeHtml(p.itemId)}" title="Nhấp để xem danh sách đơn hàng">
          <td><strong>#${idx + 1}</strong></td>
          <td><strong>${escapeHtml(p.itemName)}</strong></td>
          <td><span class="badge badge-blue">${escapeHtml(p.category)}</span></td>
          <td><strong>${p.orders}</strong></td>
          <td class="text-orange"><strong>${fmtVnd(p.revenue)}</strong></td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-product-id]').forEach(tr => {
      tr.addEventListener('click', () => {
        openDrilldown('product', tr.getAttribute('data-product-id'));
      });
    });
  }

  function renderRecentSecurity(logs) {
    const tbody = document.getElementById('recentSecurityBody');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-muted">Không ghi nhận sự cố an ninh nào trong kỳ lọc.</td></tr>';
      return;
    }

    const sevBadge = sev => {
      if (sev === 'high') return '<span class="badge badge-red">HIGH</span>';
      if (sev === 'medium') return '<span class="badge badge-amber">MEDIUM</span>';
      return '<span class="badge badge-slate">LOW</span>';
    };

    tbody.innerHTML = logs
      .slice(0, 10)
      .map(
        l => `
        <tr class="clickable-row" data-sec-group="${escapeHtml(l.group)}" title="${escapeHtml(l.detail)}">
          <td><code>${escapeHtml(l.id)}</code></td>
          <td><strong>${escapeHtml(l.type)}</strong></td>
          <td>${sevBadge(l.severity)}</td>
          <td>
            <div style="font-size:0.83rem;">${escapeHtml(l.email || l.userName || '—')}</div>
            <div style="font-size:0.75rem;color:var(--muted);">${escapeHtml(l.ip)}</div>
          </td>
          <td style="font-size:0.8rem;white-space:nowrap;">${fmtDateTime(l.createdAt)}</td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-sec-group]').forEach(tr => {
      tr.addEventListener('click', () => {
        openDrilldown('security', tr.getAttribute('data-sec-group'));
      });
    });
  }

  // ==================== DRILL-DOWN MODAL ====================

  async function openDrilldown(drillType, value = '') {
    const modal = document.getElementById('drilldownModal');
    document.getElementById('drillModalTitle').textContent = 'Đang tải chi tiết Drill-down...';
    document.getElementById('drillModalSubtitle').textContent = '';
    document.getElementById('drillTableHead').innerHTML = '';
    document.getElementById('drillTableBody').innerHTML = '<tr><td class="text-muted">Đang truy vấn /api/analytics/drilldown...</td></tr>';
    document.getElementById('drillSearchInput').value = '';
    modal.classList.add('open');

    try {
      const qs = buildQueryString({ drillType, value, limit: 120 });
      const token = sessionStorage.getItem('eduprep_jwt') || '';
      const res = await fetch(`/api/analytics/drilldown?${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();

      state.drilldown = {
        columns: payload.columns || [],
        rows: payload.rows || [],
        title: payload.title || 'Chi tiết Drill-down'
      };

      document.getElementById('drillModalTitle').textContent = payload.title || 'Chi tiết Drill-down';
      document.getElementById('drillModalSubtitle').textContent = payload.subtitle || '';
      document.getElementById('drillCountBadge').textContent = `${payload.total || 0} bản ghi`;

      renderDrilldownTable('');
    } catch (err) {
      document.getElementById('drillTableBody').innerHTML =
        `<tr><td style="color:var(--danger);">Lỗi tải Drill-down: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function renderDrilldownTable(keyword) {
    const { columns, rows } = state.drilldown;
    const thead = document.getElementById('drillTableHead');
    const tbody = document.getElementById('drillTableBody');

    thead.innerHTML = `<tr>${columns.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr>`;

    const q = String(keyword || '').trim().toLowerCase();
    const filteredRows = q
      ? rows.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)))
      : rows;

    document.getElementById('drillCountBadge').textContent = `${filteredRows.length} / ${rows.length} bản ghi hiển thị`;

    if (!filteredRows.length) {
      tbody.innerHTML = `<tr><td colspan="${Math.max(1, columns.length)}" class="text-muted">Không có dữ liệu phù hợp.</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredRows
      .map(row => {
        const cells = Object.entries(row).map(([k, v]) => {
          if (k === 'amount' || k === 'totalSpent') {
            return `<td class="text-orange"><strong>${fmtVnd(v)}</strong></td>`;
          }
          if (k === 'createdAt') {
            return `<td style="white-space:nowrap;font-size:0.82rem;">${fmtDateTime(v)}</td>`;
          }
          if (k === 'status') {
            const cls = v === 'paid' ? 'badge-green' : v === 'cancelled' ? 'badge-red' : 'badge-amber';
            return `<td><span class="badge ${cls}">${escapeHtml(v)}</span></td>`;
          }
          if (k === 'severity') {
            const cls = v === 'high' ? 'badge-red' : v === 'medium' ? 'badge-amber' : 'badge-slate';
            return `<td><span class="badge ${cls}">${escapeHtml(String(v).toUpperCase())}</span></td>`;
          }
          if (k === 'id') {
            return `<td><code>${escapeHtml(v)}</code></td>`;
          }
          return `<td>${escapeHtml(v)}</td>`;
        });
        return `<tr>${cells.join('')}</tr>`;
      })
      .join('');
  }

  function exportDrilldownCsv() {
    const { columns, rows, title } = state.drilldown;
    if (!rows.length) return;
    const esc = val => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [columns.map(esc).join(',')];
    for (const r of rows) {
      lines.push(Object.values(r).map(esc).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduprep-drilldown-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất CSV: ${title}`, 'success');
  }

  // ==================== EVENT LISTENERS ====================

  function bindEvents() {
    document.getElementById('btnApplyFilters').addEventListener('click', () => {
      state.filters.from = document.getElementById('filterFrom').value;
      state.filters.to = document.getElementById('filterTo').value;
      state.filters.month = document.getElementById('filterMonth').value;
      state.filters.category = document.getElementById('filterCategory').value;
      state.filters.source = document.getElementById('filterSource').value;
      state.filters.deviceType = document.getElementById('filterDevice').value;
      fetchAndRender(true);
    });

    // Tự động áp dụng ngay khi đổi các select dropdown để trải nghiệm mượt mà
    ['filterMonth', 'filterCategory', 'filterSource', 'filterDevice'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => {
        state.filters.from = document.getElementById('filterFrom').value;
        state.filters.to = document.getElementById('filterTo').value;
        state.filters.month = document.getElementById('filterMonth').value;
        state.filters.category = document.getElementById('filterCategory').value;
        state.filters.source = document.getElementById('filterSource').value;
        state.filters.deviceType = document.getElementById('filterDevice').value;
        fetchAndRender(true);
      });
    });

    document.getElementById('btnResetFilters').addEventListener('click', () => {
      state.filters = { from: '', to: '', month: '', category: 'all', source: 'all', deviceType: 'all' };
      fetchAndRender(true);
      showToast('Đã đặt lại toàn bộ bộ lọc.', 'info');
    });

    document.getElementById('btnRefreshData').addEventListener('click', () => {
      fetchAndRender(false);
    });

    document.getElementById('btnExportJson').addEventListener('click', () => {
      if (!state.data) return;
      const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `eduprep-bi-analytics-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã xuất file JSON báo cáo BI!', 'success');
    });

    // Toggle chế độ biểu đồ 2, 3, 5
    document.querySelectorAll('[data-funnel-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.funnelMode = btn.getAttribute('data-funnel-mode');
        document.querySelectorAll('[data-funnel-mode]').forEach(b => b.classList.toggle('active', b === btn));
        if (state.data) renderChart2Funnel(state.data);
      });
    });

    document.querySelectorAll('[data-corr-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.corrMode = btn.getAttribute('data-corr-mode');
        document.querySelectorAll('[data-corr-mode]').forEach(b => b.classList.toggle('active', b === btn));
        if (state.data) renderChart3ProgressRenewal(state.data);
      });
    });

    document.querySelectorAll('[data-sec-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.secMode = btn.getAttribute('data-sec-mode');
        document.querySelectorAll('[data-sec-mode]').forEach(b => b.classList.toggle('active', b === btn));
        if (state.data) renderChart5Security(state.data);
      });
    });

    // Nút Drill-down nhanh
    document.getElementById('btnDrillAllOrders').addEventListener('click', () => {
      openDrilldown('month', state.filters.month || '');
    });
    document.getElementById('btnDrillSourceOrders').addEventListener('click', () => {
      openDrilldown('source', state.filters.source !== 'all' ? state.filters.source : 'seo');
    });
    document.getElementById('btnDrillAllSecurity').addEventListener('click', () => {
      openDrilldown('security', '');
    });

    // Modal controls
    const modal = document.getElementById('drilldownModal');
    document.getElementById('btnCloseDrillModal').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.remove('open');
    });
    document.getElementById('drillSearchInput').addEventListener('input', e => {
      renderDrilldownTable(e.target.value);
    });
    document.getElementById('btnExportDrillCsv').addEventListener('click', exportDrilldownCsv);

    // Responsive resize cho tất cả biểu đồ ECharts
    window.addEventListener('resize', () => {
      Object.values(state.charts).forEach(ch => {
        if (ch) ch.resize();
      });
    });
  }

  // ==================== BOOTSTRAP ====================

  document.addEventListener('DOMContentLoaded', async () => {
    bindEvents();
    try {
      await ensureEChartsLoaded();
      await fetchAndRender(true);
    } catch (err) {
      showError(err.message);
    }
  });
})();
