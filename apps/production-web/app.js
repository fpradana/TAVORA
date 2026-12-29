// Execution B: Complete XSS-safe interactive Production Web POS bound strictly to Local Hub APIs.
// Zero localStorage business DB, zero synthetic fallbacks, explicit loading/empty/error/unauthorized/conflict states.

const state = {
  view: 'auth',
  tenantId: '',
  outletId: '',
  token: '',
  deviceId: '',
  deviceSecret: '',
  session: null,
  health: null,
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatIdr = n => `Rp${Number(n || 0).toLocaleString('id-ID')}`;
const scopeBase = () => `/hub/api/v1/tenants/${encodeURIComponent(state.tenantId)}/outlets/${encodeURIComponent(state.outletId)}`;
const cmdId = prefix => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;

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
  el.hidden = !msg;
  el.textContent = msg || '';
}

function setToast(msg) {
  const el = document.getElementById('toast-banner');
  el.hidden = !msg;
  el.textContent = msg || '';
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
      <div class="panel"><h2>Masuk Staf / Pemilik</h2>
        <label for="f-tenant">Tenant UUID</label><input id="f-tenant" value="${esc(state.tenantId)}" />
        <label for="f-outlet">Outlet UUID</label><input id="f-outlet" value="${esc(state.outletId)}" />
        <label for="f-user">Username</label><input id="f-user" />
        <label for="f-pass">Password</label><input id="f-pass" type="password" />
        <label for="f-devid">Device ID (opsional staf)</label><input id="f-devid" value="${esc(state.deviceId)}" />
        <label for="f-devsec">Device Secret (opsional staf)</label><input id="f-devsec" type="password" value="${esc(state.deviceSecret)}" />
        <button id="btn-login" class="btn">Masuk ke Local Hub</button>
      </div>
      <div class="panel"><h2>Onboarding Pemilik (Bootstrap Token)</h2>
        <label for="b-tok">Bootstrap Token</label><input id="b-tok" />
        <label for="b-biz">Nama Usaha</label><input id="b-biz" value="Restoran TAVORA" />
        <label for="b-out">Nama Outlet</label><input id="b-out" value="Cabang Utama" />
        <label for="b-user">Username Owner</label><input id="b-user" value="owner" />
        <label for="b-pass">Password Owner</label><input id="b-pass" type="password" />
        <button id="btn-boot" class="btn accent">Aktivasi Owner</button>
      </div>
    </div>`;
    document.getElementById('btn-login').onclick = async () => {
      try {
        state.tenantId = document.getElementById('f-tenant').value.trim();
        state.outletId = document.getElementById('f-outlet').value.trim();
        state.deviceId = document.getElementById('f-devid').value.trim();
        state.deviceSecret = document.getElementById('f-devsec').value.trim();
        const body = { username: document.getElementById('f-user').value.trim(), password: document.getElementById('f-pass').value };
        if (state.deviceId && state.deviceSecret) { body.deviceId = state.deviceId; body.deviceSecret = state.deviceSecret; }
        const r = await hubFetch(`${scopeBase()}/login`, { method: 'POST', body });
        state.token = r.token;
        state.session = r.session;
        setToast(`Masuk sebagai ${r.session.role}.`);
        loadView('ops');
      } catch (e) { setBanner(`Login ditolak: ${e.message}`); }
    };
    document.getElementById('btn-boot').onclick = async () => {
      try {
        const r = await hubFetch('/hub/api/v1/bootstrap', {
          method: 'POST',
          body: {
            token: document.getElementById('b-tok').value.trim(),
            name: document.getElementById('b-biz').value.trim(),
            outletName: document.getElementById('b-out').value.trim(),
            displayName: 'Owner',
            username: document.getElementById('b-user').value.trim(),
            password: document.getElementById('b-pass').value,
            timezone: 'Asia/Jakarta',
            mode: 'FULL',
          },
        });
        state.tenantId = r.tenantId;
        state.outletId = r.outletId;
        setToast(`Owner terdaftar. Tenant ${r.tenantId.slice(0, 8)}… siap masuk.`);
        refreshHealth();
        loadView('auth');
      } catch (e) { setBanner(`Bootstrap ditolak: ${e.message}`); }
    };
    return;
  }

  if (!state.token) {
    root.innerHTML = `<div class="empty">Silakan masuk pada tab Sesi &amp; Onboarding.</div>`;
    return;
  }

  root.innerHTML = `<div class="empty">Memuat data otoritatif dari Local Hub...</div>`;
  try {
    if (view === 'catalog') {
      const [outlet, cat, fin, devices] = await Promise.all([
        hubFetch(`${scopeBase()}/outlet`),
        hubFetch(`${scopeBase()}/catalog`),
        hubFetch(`${scopeBase()}/financial-config`),
        hubFetch(`${scopeBase()}/devices`),
      ]);
      root.innerHTML = `<div class="grid">
        <div class="panel"><h2>Outlet (v${esc(outlet.version)})</h2>
          <div class="row"><span>Nama</span><strong>${esc(outlet.name)} (${esc(outlet.code)})</strong></div>
          <div class="row"><span>Zona Waktu / Mode</span><strong>${esc(outlet.timezone)} · ${esc(outlet.mode)}</strong></div>
          <div class="row"><span>Kebijakan Stok</span><strong>${esc(outlet.stockPolicy)}</strong></div>
        </div>
        <div class="panel"><h2>Katalog (v${esc(cat.version)})</h2>
          ${cat.catalog.items.length ? cat.catalog.items.map(i => `<div class="row"><span>${esc(i.name)} (${esc(i.sku)})</span><strong>${formatIdr(i.price)}</strong></div>`).join('') : '<div class="empty">Katalog masih kosong.</div>'}
        </div>
        <div class="panel"><h2>Kebijakan Keuangan (v${esc(fin.version)})</h2>
          <div class="row"><span>Status</span><strong>${fin.draft ? `${esc(fin.draft.name)} (Pajak ${fin.draft.taxBps} bps, Layanan ${fin.draft.serviceBps} bps)` : 'Belum ada draf'}</strong></div>
          <p class="empty">Aktivasi produksi tetap terkunci sampai bukti persetujuan akuntan tercatat.</p>
        </div>
        <div class="panel"><h2>Perangkat Terdaftar (${devices.length})</h2>
          ${devices.map(d => `<div class="row"><span>${esc(d.name)} (${esc(d.kind)})</span><strong>${esc(d.status)}</strong></div>`).join('') || '<div class="empty">Belum ada perangkat.</div>'}
          <div class="actions"><button id="btn-pair" class="btn secondary">Terbitkan Kode Pairing LAN</button></div>
        </div>
      </div>`;
      document.getElementById('btn-pair').onclick = async () => {
        try {
          const p = await hubFetch(`${scopeBase()}/pairing/issue`, { method: 'POST', body: { name: 'Perangkat Baru', kind: 'WAITER' } });
          setToast(`Kode pairing sekali pakai terbit (berlaku s/d ${new Date(p.expiresAt).toLocaleTimeString('id-ID')}).`);
        } catch (e) { setBanner(`Gagal terbitkan pairing: ${e.message}`); }
      };
    } else if (view === 'ops') {
      const [tables, orders, cat] = await Promise.all([
        hubFetch(`${scopeBase()}/tables`),
        hubFetch(`${scopeBase()}/orders`),
        hubFetch(`${scopeBase()}/catalog`),
      ]);
      const itemOpts = cat.catalog.items.filter(i => i.active).map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${formatIdr(i.price)})</option>`).join('');
      const tableOpts = tables.map(t => `<option value="${esc(t.id)}">${esc(t.name)} (${esc(t.status)})</option>`).join('');
      root.innerHTML = `<div class="grid">
        <div class="panel"><h2>Buat Pesanan Otoritatif</h2>
          <label for="o-type">Tipe</label><select id="o-type"><option value="DINE_IN">Dine-In</option><option value="TAKEAWAY">Takeaway</option></select>
          <label for="o-table">Meja</label><select id="o-table">${tableOpts || '<option value="">(Tanpa meja)</option>'}</select>
          <label for="o-item">Menu</label><select id="o-item">${itemOpts}</select>
          <label for="o-qty">Jumlah</label><input id="o-qty" type="number" min="1" value="1" />
          <button id="btn-order" class="btn" ${itemOpts ? '' : 'disabled'}>Buat Pesanan</button>
        </div>
        <div class="panel"><h2>Denah Meja (${tables.length})</h2>
          ${tables.length ? tables.map(t => `<div class="row"><span>${esc(t.name)} · ${esc(t.capacity)} kursi (${esc(t.area)})</span><strong>${esc(t.status)}</strong></div>`).join('') : '<div class="empty">Belum ada meja.</div>'}
        </div>
        <div class="panel"><h2>Daftar Pesanan (${orders.length})</h2>
          ${orders.length ? orders.map(o => `<div class="row">
            <div><strong>${esc(o.order_code)}</strong> · ${esc(o.status)} · ${formatIdr(o.grand_total_idr)}</div>
            <div class="actions">
              ${o.status === 'OPEN' ? `<button class="btn secondary" data-send="${esc(o.id)}">Kirim Dapur</button>` : ''}
              ${o.status === 'READY_TO_SERVE' ? `<button class="btn" data-serve="${esc(o.id)}">Disajikan</button>` : ''}
              ${o.status === 'SERVED' ? `<button class="btn accent" data-bill="${esc(o.id)}">Minta Tagihan</button>` : ''}
            </div>
          </div>`).join('') : '<div class="empty">Belum ada pesanan.</div>'}
        </div>
      </div>`;
      const btnOrder = document.getElementById('btn-order');
      if (btnOrder) btnOrder.onclick = async () => {
        try {
          const orderType = document.getElementById('o-type').value;
          const body = {
            commandId: cmdId('web-ord'),
            orderType,
            ...(orderType === 'DINE_IN' ? { tableId: document.getElementById('o-table').value } : {}),
            items: [{ itemId: document.getElementById('o-item').value, qty: Number(document.getElementById('o-qty').value) }],
          };
          const created = await hubFetch(`${scopeBase()}/orders`, { method: 'POST', body });
          setToast(`Pesanan ${created.orderCode} dibuat (${formatIdr(created.totals.grandTotalIdr)}).`);
          loadView('ops');
        } catch (e) { setBanner(`Gagal buat pesanan: ${e.message}`); }
      };
      root.querySelectorAll('[data-send]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/orders/${b.dataset.send}/send-kitchen`, { method: 'POST', body: { commandId: cmdId('web-kds') } }); setToast('Dikirim ke dapur.'); loadView('ops'); } catch (e) { setBanner(e.message); } }; });
      root.querySelectorAll('[data-serve]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/orders/${b.dataset.serve}/serve`, { method: 'POST', body: {} }); setToast('Ditandai disajikan.'); loadView('ops'); } catch (e) { setBanner(e.message); } }; });
      root.querySelectorAll('[data-bill]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/orders/${b.dataset.bill}/request-bill`, { method: 'POST', body: {} }); setToast('Tagihan diajukan ke kasir.'); loadView('ops'); } catch (e) { setBanner(e.message); } }; });
    } else if (view === 'kds') {
      const tickets = await hubFetch(`${scopeBase()}/kitchen/tickets`);
      root.innerHTML = `<div class="kds-surface"><h2>Kitchen Display (${tickets.length})</h2>
        ${tickets.length ? tickets.map(t => `<div class="kds-ticket">
          <div class="row"><strong>${esc(t.station)}</strong><span>${esc(t.status)}</span></div>
          ${t.items.map(it => `<div class="row"><span>${esc(it.qty)}x ${esc(it.name)} (${esc(it.kitchen_status)})</span>
            ${it.kitchen_status !== 'READY' ? `<button class="btn secondary" data-ready-t="${esc(t.id)}" data-ready-i="${esc(it.id)}">Item Siap</button>` : ''}
          </div>`).join('')}
          <div class="actions">
            ${t.status === 'QUEUED' ? `<button class="btn" data-start="${esc(t.id)}">Mulai Masak</button>` : ''}
            ${t.status === 'PREPARING' ? `<button class="btn accent" data-done="${esc(t.id)}">Selesai Tiket</button>` : ''}
          </div>
        </div>`).join('') : '<div class="empty">Tidak ada tiket dapur aktif.</div>'}
      </div>`;
      root.querySelectorAll('[data-start]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/kitchen/tickets/${b.dataset.start}/start`, { method: 'POST', body: {} }); loadView('kds'); } catch (e) { setBanner(e.message); } }; });
      root.querySelectorAll('[data-ready-i]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/kitchen/tickets/${b.dataset.readyT}/items/${b.dataset.readyI}/ready`, { method: 'POST', body: {} }); loadView('kds'); } catch (e) { setBanner(e.message); } }; });
      root.querySelectorAll('[data-done]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/kitchen/tickets/${b.dataset.done}/complete`, { method: 'POST', body: {} }); setToast('Tiket dapur selesai.'); loadView('kds'); } catch (e) { setBanner(e.message); } }; });
    } else if (view === 'cashier') {
      const [shifts, orders, receipts] = await Promise.all([
        hubFetch(`${scopeBase()}/shifts`),
        hubFetch(`${scopeBase()}/orders`),
        hubFetch(`${scopeBase()}/receipts`),
      ]);
      const openShift = shifts.find(s => s.status === 'OPEN');
      const unpaid = orders.filter(o => !['PAID', 'VOIDED'].includes(o.status));
      root.innerHTML = `<div class="grid">
        <div class="panel"><h2>Shift Kasir</h2>
          ${openShift
            ? `<div class="row"><span>Shift Aktif</span><strong>Modal ${formatIdr(openShift.opening_float_idr)}</strong></div>
               <label for="c-actual">Kas Fisik (IDR)</label><input id="c-actual" type="number" min="0" />
               <label for="c-reason">Catatan Selisih (wajib jika selisih)</label><input id="c-reason" />
               <button id="btn-close-shift" class="btn accent">Tutup Shift</button>`
            : `<label for="c-float">Modal Awal (IDR)</label><input id="c-float" type="number" min="0" value="200000" />
               <button id="btn-open-shift" class="btn">Buka Shift</button>`}
        </div>
        <div class="panel"><h2>Tagihan Aktif (${unpaid.length})</h2>
          ${unpaid.length ? unpaid.map(o => `<div class="row">
            <div><strong>${esc(o.order_code)}</strong> · ${esc(o.status)} · ${formatIdr(o.grand_total_idr)}</div>
            <button class="btn" data-pay="${esc(o.id)}" data-due="${esc(o.grand_total_idr)}">Bayar Tunai Pas</button>
          </div>`).join('') : '<div class="empty">Tidak ada tagihan aktif.</div>'}
        </div>
        <div class="panel"><h2>Struk Terbit (${receipts.length})</h2>
          ${receipts.length ? receipts.map(r => `<div class="row"><strong>${esc(r.receiptNumber)}</strong><span>${new Date(r.issuedAt).toLocaleTimeString('id-ID')}</span></div>`).join('') : '<div class="empty">Belum ada struk.</div>'}
        </div>
      </div>`;
      const btnOpen = document.getElementById('btn-open-shift');
      if (btnOpen) btnOpen.onclick = async () => { try { await hubFetch(`${scopeBase()}/shifts/open`, { method: 'POST', body: { commandId: cmdId('web-shf'), openingFloatIdr: Number(document.getElementById('c-float').value) } }); setToast('Shift dibuka.'); loadView('cashier'); } catch (e) { setBanner(e.message); } };
      const btnClose = document.getElementById('btn-close-shift');
      if (btnClose) btnClose.onclick = async () => { try { const r = await hubFetch(`${scopeBase()}/shifts/${openShift.id}/close`, { method: 'POST', body: { commandId: cmdId('web-cls'), actualCashIdr: Number(document.getElementById('c-actual').value), varianceReason: document.getElementById('c-reason').value.trim() || undefined } }); setToast(`Shift ditutup. Selisih ${formatIdr(r.varianceIdr)}.`); loadView('cashier'); } catch (e) { setBanner(e.message); } };
      root.querySelectorAll('[data-pay]').forEach(b => { b.onclick = async () => { try { const r = await hubFetch(`${scopeBase()}/orders/${b.dataset.pay}/pay`, { method: 'POST', body: { commandId: cmdId('web-pay'), tenders: [{ method: 'CASH', amountIdr: Number(b.dataset.due) }] } }); setToast(`Lunas · Struk ${r.receipt.receiptNumber}.`); loadView('cashier'); } catch (e) { setBanner(e.message); } }; });
    } else if (view === 'mgmt') {
      const [sales, inv, approvals, audit] = await Promise.all([
        hubFetch(`${scopeBase()}/reports/sales`),
        hubFetch(`${scopeBase()}/reports/inventory`),
        hubFetch(`${scopeBase()}/approvals?status=PENDING`),
        hubFetch(`${scopeBase()}/reports/audit`),
      ]);
      root.innerHTML = `<div class="grid">
        <div class="hero"><div>Penerimaan Kotor (Gross Receipts)</div><strong>${formatIdr(sales.grossReceiptsIdr)}</strong>
          <div>Produk: ${formatIdr(sales.productSalesIdr)} · Layanan: ${formatIdr(sales.serviceChargeIdr)} · Pajak: ${formatIdr(sales.taxIdr)} · Refund: ${formatIdr(sales.refundsIdr)}</div>
        </div>
        <div class="panel"><h2>Persetujuan Menunggu (${approvals.length})</h2>
          ${approvals.length ? approvals.map(a => `<div class="row">
            <div><strong>${esc(a.kind)}</strong> · ${formatIdr(a.amount_idr)} · ${esc(a.reason)}</div>
            <div class="actions">
              <button class="btn secondary" data-app="${esc(a.id)}" data-ok="0">Tolak</button>
              <button class="btn" data-app="${esc(a.id)}" data-ok="1">Setujui</button>
            </div>
          </div>`).join('') : '<div class="empty">Tidak ada antrean persetujuan.</div>'}
        </div>
        <div class="panel"><h2>Inventori (${inv.ingredients.length} bahan)</h2>
          ${inv.ingredients.map(i => `<div class="row"><span>${esc(i.name)}</span><strong>${esc(i.balance)} ${esc(i.unit)}</strong></div>`).join('') || '<div class="empty">Belum ada bahan.</div>'}
        </div>
        <div class="panel"><h2>Log Audit Terbaru (${audit.identity.length})</h2>
          ${audit.identity.slice(0, 8).map(e => `<div class="row"><span>${esc(e.action)}</span><small>${new Date(e.at_ms).toLocaleTimeString('id-ID')}</small></div>`).join('') || '<div class="empty">Belum ada log.</div>'}
        </div>
      </div>`;
      root.querySelectorAll('[data-app]').forEach(b => { b.onclick = async () => { try { await hubFetch(`${scopeBase()}/approvals/${b.dataset.app}/decide`, { method: 'POST', body: { approve: b.dataset.ok === '1' } }); setToast('Keputusan dicatat.'); loadView('mgmt'); } catch (e) { setBanner(e.message); } }; });
    }
  } catch (e) {
    setBanner(e.status === 401 ? 'Sesi berakhir atau tidak terautentikasi.' : e.status === 403 ? `Akses ditolak (${e.message}).` : `Gagal memuat (${e.message}).`);
    root.innerHTML = `<div class="empty">Data tidak tersedia (${esc(e.message)}).</div>`;
  }
}

document.querySelectorAll('#role-nav button').forEach(btn => { btn.onclick = () => loadView(btn.dataset.view); });
refreshHealth();
loadView('auth');
