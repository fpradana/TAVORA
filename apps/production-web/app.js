// Execution B: Zero-mock production web client bound strictly to Production Local Hub APIs.
// Never stores business records in localStorage; surfaces loading, empty, error, conflict & disconnected states.

const state = {
  view: 'auth',
  tenantId: '',
  outletId: '',
  token: '',
  deviceId: '',
  deviceSecret: '',
  health: null,
  error: '',
  loading: false,
  data: null,
};

const formatIdr = n => `Rp${Number(n || 0).toLocaleString('id-ID')}`;
const scopeBase = () => `/hub/api/v1/tenants/${state.tenantId}/outlets/${state.outletId}`;

async function hubFetch(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (state.deviceId && state.deviceSecret) {
    headers['X-Tavora-Device-Id'] = state.deviceId;
    headers['X-Tavora-Device-Secret'] = state.deviceSecret;
  }
  const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({ code: 'INVALID_RESPONSE' }));
  if (!res.ok) {
    const err = new Error(data.code || `HTTP_${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function setBanner(msg) {
  const el = document.getElementById('status-banner');
  state.error = msg;
  if (!msg) { el.hidden = true; el.textContent = ''; }
  else { el.hidden = false; el.textContent = msg; }
}

async function refreshHealth() {
  const badge = document.getElementById('conn-badge');
  try {
    state.health = await hubFetch('/hub/api/v1/health');
    badge.textContent = `${state.health.transport} · ${state.health.identityReady ? 'Identity Ready' : 'Unbootstrapped'}`;
    badge.dataset.state = 'ok';
  } catch (err) {
    badge.textContent = `Terputus (${err.message})`;
    badge.dataset.state = 'error';
  }
}

async function loadView(view) {
  state.view = view;
  document.querySelectorAll('#role-nav button').forEach(b => {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const root = document.getElementById('view-root');
  setBanner('');
  if (view === 'auth') {
    root.innerHTML = `<div class="grid">
      <div class="panel"><h2>Masuk Staf / Pemilik (Authoritative Hub)</h2>
        <input id="f-tenant" placeholder="Tenant UUID" value="${state.tenantId}" />
        <input id="f-outlet" placeholder="Outlet UUID" value="${state.outletId}" />
        <input id="f-user" placeholder="Username" />
        <input id="f-pass" type="password" placeholder="Password" />
        <button id="btn-login" class="btn">Masuk</button>
      </div>
      <div class="panel"><h2>Status Kebijakan & Kesiapan</h2>
        <p>Commercial: <strong>HOLD</strong> · Production: <strong>NO_GO</strong></p>
        <p>Data bisnis tidak pernah disimpan di localStorage browser.</p>
      </div></div>`;
    document.getElementById('btn-login').onclick = async () => {
      try {
        state.tenantId = document.getElementById('f-tenant').value.trim();
        state.outletId = document.getElementById('f-outlet').value.trim();
        const r = await hubFetch(`${scopeBase()}/login`, {
          method: 'POST',
          body: { username: document.getElementById('f-user').value.trim(), password: document.getElementById('f-pass').value },
        });
        state.token = r.token;
        loadView('ops');
      } catch (e) { setBanner(`Login ditolak: ${e.message}`); }
    };
    return;
  }
  if (!state.token) {
    root.innerHTML = `<div class="empty">Silakan masuk terlebih dahulu pada tab Sesi & Setup.</div>`;
    return;
  }
  root.innerHTML = `<div class="empty">Memuat data otoritatif dari Local Hub...</div>`;
  try {
    if (view === 'ops') {
      const [tables, orders] = await Promise.all([hubFetch(`${scopeBase()}/tables`), hubFetch(`${scopeBase()}/orders`)]);
      root.innerHTML = `<div class="grid">
        <div class="panel"><h2>Denah Meja (${tables.length})</h2>${tables.length ? tables.map(t => `<div>${t.name} (${t.capacity}) — <strong>${t.status}</strong></div>`).join('') : '<div class="empty">Belum ada meja.</div>'}</div>
        <div class="panel"><h2>Pesanan (${orders.length})</h2>${orders.length ? orders.map(o => `<div>${o.order_code} · ${o.status} · <strong>${formatIdr(o.grand_total_idr)}</strong></div>`).join('') : '<div class="empty">Belum ada pesanan.</div>'}</div>
      </div>`;
    } else if (view === 'kds') {
      const tickets = await hubFetch(`${scopeBase()}/kitchen/tickets`);
      root.innerHTML = `<div class="kds-surface"><h2>Kitchen Display (${tickets.length})</h2>${tickets.length ? tickets.map(t => `<div class="panel" style="color:#1C2C2B;margin-top:8px"><strong>${t.station}</strong> · ${t.status} · ${t.items.length} item</div>`).join('') : '<div class="empty" style="color:#B4C5C3">Tidak ada tiket dapur.</div>'}</div>`;
    } else if (view === 'cashier') {
      const [shifts, receipts] = await Promise.all([hubFetch(`${scopeBase()}/shifts`), hubFetch(`${scopeBase()}/receipts`)]);
      root.innerHTML = `<div class="grid">
        <div class="panel"><h2>Shift Kasir (${shifts.length})</h2>${shifts.length ? shifts.map(s => `<div>${s.status} · Modal ${formatIdr(s.opening_float_idr)}</div>`).join('') : '<div class="empty">Belum ada shift.</div>'}</div>
        <div class="panel"><h2>Struk Terbit (${receipts.length})</h2>${receipts.length ? receipts.map(r => `<div>${r.receiptNumber}</div>`).join('') : '<div class="empty">Belum ada struk.</div>'}</div>
      </div>`;
    } else if (view === 'mgmt') {
      const [sales, inv] = await Promise.all([hubFetch(`${scopeBase()}/reports/sales`), hubFetch(`${scopeBase()}/reports/inventory`)]);
      root.innerHTML = `<div class="grid">
        <div class="hero"><div>Penerimaan Kotor (Gross Receipts)</div><div style="font-size:28px;font-weight:800">${formatIdr(sales.grossReceiptsIdr)}</div><div>Lunas: ${sales.paidOrderCount} · Refund: ${formatIdr(sales.refundsIdr)}</div></div>
        <div class="panel"><h2>Inventori (${inv.ingredients.length} bahan)</h2>${inv.ingredients.map(i => `<div>${i.name}: <strong>${i.balance} ${i.unit}</strong></div>`).join('') || '<div class="empty">Belum ada bahan.</div>'}</div>
      </div>`;
    }
  } catch (e) {
    setBanner(e.status === 401 ? 'Sesi berakhir atau tidak terautentikasi.' : e.status === 403 ? `Akses ditolak (${e.message}).` : `Gagal memuat (${e.message}).`);
    root.innerHTML = `<div class="empty">Data tidak tersedia (${e.message}).</div>`;
  }
}

document.querySelectorAll('#role-nav button').forEach(btn => { btn.onclick = () => loadView(btn.dataset.view); });
refreshHealth();
loadView('auth');
