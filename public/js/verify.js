(() => {
  try {
    const u = JSON.parse(sessionStorage.getItem('eduprep_user') || 'null');
    const isAdmin = Boolean(u && u.role === 'admin');
    document.querySelectorAll('a[href="/dashboard.html"], a[href="/bang-dieu-khien"]').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
  } catch {}

  const input = document.getElementById('certCodeInput');
  const btnVerify = document.getElementById('btnVerifyCert');
  const resultBox = document.getElementById('verifyResult');

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInvalid(code, message) {
    resultBox.innerHTML = `
      <div class="alert alert-danger">
        <div style="margin-bottom: 6px;">
          <span class="badge badge-red">✕ KHÔNG HỢP LỆ</span>
        </div>
        <strong>Mã tra cứu:</strong> <code>${escapeHtml(code)}</code><br>
        <span>${escapeHtml(message || 'Không tìm thấy chứng chỉ hợp lệ trong hệ thống.')}</span>
      </div>
    `;
  }

  function renderCertificate(cert) {
    const fullVerifyUrl = `${window.location.origin}/verify.html?code=${encodeURIComponent(cert.certCode)}`;
    const issuedDate = new Date(cert.issuedAt).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });

    resultBox.innerHTML = `
      <div class="cert-paper">
        <div style="margin-bottom: 12px;">
          <span class="badge badge-green">✓ CHỨNG CHỈ HỢP LỆ &amp; ĐÃ XÁC THỰC</span>
        </div>
        <div class="cert-org">HỆ THỐNG ĐÀO TẠO TRỰC TUYẾN EDUPREP VN</div>
        <h2 class="cert-title">CHỨNG NHẬN HOÀN THÀNH KHÓA HỌC</h2>
        <p style="color: var(--muted);">Chứng nhận học viên</p>

        <div class="cert-student">${escapeHtml(cert.userName)}</div>
        <p style="color: var(--muted); margin-top: 6px;">Đã hoàn thành 100% nội dung chương trình đào tạo:</p>
        <div class="cert-course">${escapeHtml(cert.courseTitle)}</div>

        <div class="cert-footer">
          <div class="cert-meta">
            <div><strong>Mã chứng chỉ:</strong> <code>${escapeHtml(cert.certCode)}</code></div>
            <div><strong>Ngày cấp:</strong> ${escapeHtml(issuedDate)}</div>
            <div><strong>Trạng thái:</strong> <span style="color: var(--success); font-weight: 600;">Hợp lệ vĩnh viễn</span></div>
            <div style="font-size: 0.8rem; color: var(--muted); word-break: break-all;">
              Link xác thực: ${escapeHtml(fullVerifyUrl)}
            </div>
          </div>

          <div class="qr-box">
            <div id="qrcodeContainer" style="display: inline-block;"></div>
            <div style="font-size: 0.76rem; color: var(--muted); margin-top: 6px;">Quét mã QR để xác thực</div>
          </div>
        </div>
      </div>

      <div class="cert-actions no-print">
        <button id="btnCopyVerifyLink" class="btn btn-outline">Sao chép link xác thực</button>
        <button id="btnPrintCert" class="btn btn-primary">In / Lưu PDF chứng chỉ</button>
      </div>
    `;

    // Tạo mã QR thực tế trỏ về đúng đường dẫn xác thực của chứng chỉ
    const qrEl = document.getElementById('qrcodeContainer');
    if (typeof QRCode !== 'undefined') {
      new QRCode(qrEl, {
        text: fullVerifyUrl,
        width: 116,
        height: 116,
        colorDark: '#0f172a',
        colorLight: '#ffffff'
      });
    } else {
      qrEl.innerHTML = `<div style="padding: 16px; font-family: Consolas, monospace; font-size: 0.78rem;">QR: ${escapeHtml(cert.certCode)}</div>`;
    }

    document.getElementById('btnCopyVerifyLink').addEventListener('click', async e => {
      try {
        await navigator.clipboard.writeText(fullVerifyUrl);
        e.target.textContent = 'Đã sao chép link!';
        setTimeout(() => {
          e.target.textContent = 'Sao chép link xác thực';
        }, 2000);
      } catch {
        window.prompt('Sao chép đường dẫn xác thực bên dưới:', fullVerifyUrl);
      }
    });

    document.getElementById('btnPrintCert').addEventListener('click', () => {
      window.print();
    });
  }

  async function verifyCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      return renderInvalid('(Trống)', 'Vui lòng nhập mã chứng chỉ cần tra cứu.');
    }

    input.value = code;
    resultBox.innerHTML = `<div class="card" style="text-align:center; color:var(--muted);">Đang kiểm tra mã <code>${escapeHtml(code)}</code>...</div>`;

    // Đồng bộ query string ?code=... trên thanh địa chỉ
    const nextUrl = `${window.location.pathname}?code=${encodeURIComponent(code)}`;
    window.history.replaceState(null, '', nextUrl);

    try {
      const res = await fetch(`/api/certificates/verify?code=${encodeURIComponent(code)}`);
      const data = await res.json();

      if (!res.ok || !data.valid) {
        return renderInvalid(code, data.message);
      }

      renderCertificate(data.certificate);
    } catch {
      renderInvalid(code, 'Không thể kết nối đến máy chủ xác thực.');
    }
  }

  btnVerify.addEventListener('click', () => verifyCode(input.value));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') verifyCode(input.value);
  });

  document.querySelectorAll('[data-sample-code]').forEach(btn => {
    btn.addEventListener('click', () => verifyCode(btn.dataset.sampleCode));
  });

  // Tự động tra cứu nếu có ?code=... (hoặc hiển thị mã mẫu CERT-2026-8801 khi mở trực tiếp)
  const params = new URLSearchParams(window.location.search);
  const initialCode = params.get('code') || 'CERT-2026-8801';
  verifyCode(initialCode);
})();
