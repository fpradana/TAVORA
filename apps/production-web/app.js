// Execution A/D/E: Restored original RC114 TAVORA visual experience wired 100% live to Production Local Hub.
// Zero localStorage business DB, zero UUIDs in primary UI, zero internal labels, XSS-safe rendering.

const MENU_PHOTOS = [
  { key: 'rice.webp', label: 'Nasi Goreng / Nasi' },
  { key: 'geprek.webp', label: 'Ayam Geprek' },
  { key: 'satay.webp', label: 'Sate Ayam' },
  { key: 'noodles.webp', label: 'Mie Goreng' },
  { key: 'tea.webp', label: 'Es Teh' },
  { key: 'orange.webp', label: 'Es Jeruk' },
  { key: 'coffee.webp', label: 'Kopi Susu' },
  { key: 'banana.webp', label: 'Pisang Goreng' },
];

function photoForItem(item) {
  const n = `${item.id || ''} ${item.name || ''}`.toLowerCase();
  if (n.includes('sate') || n.includes('satay')) return '/assets/menu/satay.webp';
  if (n.includes('nasi') || n.includes('rice')) return '/assets/menu/rice.webp';
  if (n.includes('geprek') || n.includes('ayam') || n.includes('soto')) return '/assets/menu/geprek.webp';
  if (n.includes('mie') || n.includes('noodle')) return '/assets/menu/noodles.webp';
  if (n.includes('teh') || n.includes('tea')) return '/assets/menu/tea.webp';
  if (n.includes('jeruk') || n.includes('orange')) return '/assets/menu/orange.webp';
  if (n.includes('kopi') || n.includes('coffee')) return '/assets/menu/coffee.webp';
  if (n.includes('pisang') || n.includes('banana')) return '/assets/menu/banana.webp';
  return item.categoryId === 'drinks' ? '/assets/menu/drink-placeholder.svg' : '/assets/menu/food-placeholder.svg';
}

const ROLE_LABELS = { OWN: 'Pemilik', MGR: 'Manajer', CASH: 'Kasir', WAIT: 'Pelayan', KIT: 'Dapur' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatIdr = n => `Rp${Number(n || 0).toLocaleString('id-ID')}`;
const cmdId = p => `${p}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;

const state = {
  ctx: { online: false, bootstrapped: false, hasGuidedBootstrap: false, hasScope: false },
  token: '',
  session: null,
  deviceId: '',
  deviceSecret: '',
  view: 'owner',
  cart: [],
  activeCat: 'all',
  selectedReceipt: null,
};

async function api(path, { method = 'GET', body } = {}) {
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

const friendlyError = code => ({
  INVALID_PASSWORD: 'Kata sandi belum memenuhi syarat: minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol.',
  INVALID_CREDENTIALS: 'Username atau kata sandi tidak cocok.',
  FINANCIAL_POLICY_NOT_ACTIVE: 'Kebijakan pajak/layanan belum diaktifkan. Pesanan produksi terkunci sampai kebijakan disetujui.',
  OPEN_SHIFT_REQUIRED: 'Buka shift kasir terlebih dahulu sebelum menerima pembayaran.',
  KITCHEN_ITEMS_INCOMPLETE: 'Tandai semua item pada tiket sebagai siap sebelum menyelesaikan tiket.',
  UNDERPAYMENT: 'Nominal pembayaran kurang dari total tagihan.',
  FORBIDDEN: 'Peran Anda tidak memiliki izin untuk tindakan ini.',
}[code] || `Terjadi kendala (${code}).`);

function setBanner(msg) { const el = document.getElementById('status-banner'); el.hidden = !msg; el.textContent = msg || ''; }
function setToast(msg) { const el = document.getElementById('toast-banner'); el.hidden = !msg; el.textContent = msg || ''; }

function updateChrome() {
  const app = document.getElementById('app');
  const sidebar = document.getElementById('sidebar');
  const loggedIn = Boolean(state.token);
  sidebar.hidden = !loggedIn;
  app.classList.toggle('auth-only', !loggedIn);
  const badge = document.getElementById('conn-badge');
  badge.textContent = state.ctx.online ? `Aktif · ${ROLE_LABELS[state.session?.role] || 'Staf'}` : 'Hub Terputus';
  badge.dataset.state = state.ctx.online ? 'ok' : 'error';
  document.querySelectorAll('#role-nav button').forEach(b => {
    if (b.dataset.view === state.view) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

async function initApp() {
  try {
    state.ctx = await api('/app/context');
  } catch {
    state.ctx = { online: false, bootstrapped: false, hasGuidedBootstrap: false, hasScope: false };
  }
  updateChrome();
  if (!state.token) renderAuth();
  else loadView(state.view);
}

function renderAuth() {
  updateChrome();
  const root = document.getElementById('view-root');
  if (!state.ctx.bootstrapped) {
    root.innerHTML = `<div class="auth-split">
      <div class="auth-hero">
        <div class="brand-row"><span class="brand-dot"></span><strong class="brand-lg">tavora</strong></div>
        <h1>Satu meja.<br>Banyak cerita.</h1>
        <p>Siapkan identitas usaha, outlet, dan akun pemilik restoran Anda. Semua data transaksi tersimpan aman secara lokal.</p>
      </div>
      <div class="auth-card">
        <h2>Selamat Datang di TAVORA</h2>
        <p class="hint">Langkah pertama: daftarkan usaha dan akun pemilik restoran.</p>
        ${state.ctx.hasGuidedBootstrap ? '' : `<label for="b-tok">Kode Aktivasi Awal</label><input id="b-tok" type="password" placeholder="Tempel kode aktivasi dari instalasi" />`}
        <label for="b-biz">Nama Restoran / Usaha</label><input id="b-biz" placeholder="Contoh: Dapur Nusantara" />
        <label for="b-out">Nama Cabang / Outlet</label><input id="b-out" placeholder="Contoh: Cabang Utama" />
        <label for="b-user">Username Pemilik</label><input id="b-user" value="owner" />
        <label for="b-pass">Kata Sandi Pemilik</label><input id="b-pass" type="password" placeholder="Buat kata sandi kuat" />
        <div class="pw-guide">Syarat kata sandi: minimal 12 karakter, mengandung huruf besar, huruf kecil, angka, dan simbol.</div>
        <button id="btn-onboard" class="btn w-full">Aktifkan &amp; Masuk ke Dashboard</button>
      </div>
    </div>`;
    document.getElementById('btn-onboard').onclick = async () => {
      setBanner('');
      try {
        const res = await api('/app/onboard', {
          method: 'POST',
          body: {
            token: document.getElementById('b-tok')?.value.trim(),
            name: document.getElementById('b-biz').value.trim(),
            outletName: document.getElementById('b-out').value.trim(),
            username: document.getElementById('b-user').value.trim(),
            password: document.getElementById('b-pass').value,
          },
        });
        state.ctx.bootstrapped = true;
        state.ctx.hasScope = true;
        if (res.autoLogin && res.token) {
          state.token = res.token;
          state.session = res.session;
          setToast('Restoran berhasil diaktifkan. Selamat datang di Dashboard Pemilik.');
          loadView('owner');
        } else {
          setToast('Restoran berhasil diaktifkan. Silakan masuk.');
          renderAuth();
        }
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
    return;
  }

  root.innerHTML = `<div class="auth-split">
    <div class="auth-hero">
      <div class="brand-row"><span class="brand-dot"></span><strong class="brand-lg">tavora</strong></div>
      <h1>Operasional rapi,<br>kasir lebih cepat.</h1>
      <p>Masuk dengan akun pemilik, manajer, kasir, pelayan, atau dapur Anda.</p>
    </div>
    <div class="auth-card">
      <h2>Masuk ke TAVORA</h2>
      <p class="hint">Gunakan kredensial staf yang terdaftar di outlet ini.</p>
      <label for="l-user">Username</label><input id="l-user" autocomplete="username" />
      <label for="l-pass">Kata Sandi</label><input id="l-pass" type="password" autocomplete="current-password" />
      <details class="dev-details"><summary class="dev-summary">Masuk dari perangkat kasir / pelayan terdaftar (opsional)</summary>
        <div class="mt-8">
          <label for="l-devid">ID Perangkat</label><input id="l-devid" value="${esc(state.deviceId)}" />
          <label for="l-devsec">Kunci Perangkat</label><input id="l-devsec" type="password" value="${esc(state.deviceSecret)}" />
        </div>
      </details>
      <button id="btn-login" class="btn w-full">Masuk</button>
    </div>
  </div>`;
  document.getElementById('btn-login').onclick = async () => {
    setBanner('');
    try {
      state.deviceId = document.getElementById('l-devid')?.value.trim() || '';
      state.deviceSecret = document.getElementById('l-devsec')?.value.trim() || '';
      const res = await api('/app/login', {
        method: 'POST',
        body: {
          username: document.getElementById('l-user').value.trim(),
          password: document.getElementById('l-pass').value,
          ...(state.deviceId && state.deviceSecret ? { deviceId: state.deviceId, deviceSecret: state.deviceSecret } : {}),
        },
      });
      state.token = res.token;
      state.session = res.session;
      const landing = ['OWN', 'MGR'].includes(res.session.role) ? 'owner' : res.session.role === 'KIT' ? 'kds' : res.session.role === 'WAIT' ? 'waiter' : 'cashier';
      setToast(`Selamat datang, ${ROLE_LABELS[res.session.role] || 'Staf'}.`);
      loadView(landing);
    } catch (e) { setBanner(friendlyError(e.message)); }
  };
}

async function loadView(view) {
  state.view = view;
  updateChrome();
  setBanner('');
  const root = document.getElementById('view-root');
  root.innerHTML = `<div class="empty">Memuat data aktual dari Local Hub…</div>`;

  try {
    if (view === 'owner') {
      const [outlet, sales, shifts, fin, audit] = await Promise.all([
        api('/hub/scoped/outlet'),
        api('/hub/scoped/reports/sales'),
        api('/hub/scoped/reports/cash-reconciliation'),
        api('/hub/scoped/financial-config'),
        api('/hub/scoped/reports/audit'),
      ]);
      document.getElementById('sidebar-outlet').textContent = outlet.name;
      const gross = Math.max(1, sales.grossReceiptsIdr);
      const pct = v => (v > 0 ? Math.max(4, Math.round((v / gross) * 100)) : 0);
      root.innerHTML = `
        <div class="page-head"><div><h1>Dashboard Pemilik · ${esc(outlet.name)}</h1><p>Ringkasan keuangan aktual dan rekonsiliasi shift kasir.</p></div>
          <div class="actions"><button class="btn secondary" id="go-catalog">Kelola Menu</button><button class="btn" id="go-cashier">Buka Kasir</button></div>
        </div>
        <div class="kpi-strip">
          <div class="kpi hero"><small>Penerimaan Kotor</small><strong>${formatIdr(sales.grossReceiptsIdr)}</strong><small>${sales.paidOrderCount} transaksi lunas</small></div>
          <div class="kpi"><small>Penjualan Produk</small><strong>${formatIdr(sales.productSalesIdr)}</strong></div>
          <div class="kpi"><small>Layanan &amp; Pajak</small><strong>${formatIdr(sales.serviceChargeIdr + sales.taxIdr)}</strong></div>
          <div class="kpi"><small>Total Refund</small><strong>${formatIdr(sales.refundsIdr)}</strong></div>
        </div>
        <div class="grid">
          <div class="panel"><h2>Komposisi Penerimaan</h2>
            ${[
              ['Penjualan Produk', sales.productSalesIdr],
              ['Biaya Layanan', sales.serviceChargeIdr],
              ['Pajak Dipungut', sales.taxIdr],
              ['Diskon Disetujui', sales.discountsIdr],
            ].map(([l, v]) => `<div class="bar-item"><div class="row row-tight"><span>${l}</span><strong>${formatIdr(v)}</strong></div><progress class="bar-progress" max="100" value="${pct(v)}"></progress></div>`).join('')}
          </div>
          <div class="panel"><h2>Rekonsiliasi Shift (${shifts.shifts.length})</h2>
            ${shifts.shifts.length ? shifts.shifts.map(sh => `<div class="row"><div><strong>${esc(sh.status === 'OPEN' ? 'Shift Aktif' : 'Shift Ditutup')}</strong><br><small>Modal ${formatIdr(sh.openingFloatIdr)} · Tunai ${formatIdr(sh.cashSalesNetIdr)}</small></div><strong>Selisih ${formatIdr(sh.varianceIdr ?? 0)}</strong></div>`).join('') : '<div class="empty">Belum ada shift tercatat. Buka shift melalui menu Kasir &amp; Shift.</div>'}
          </div>
          <div class="panel"><h2>Status Kebijakan Pajak &amp; Layanan</h2>
            <div class="row"><span>Draf Saat Ini</span><strong>${fin.draft ? `${esc(fin.draft.name)} (Pajak ${fin.draft.taxBps / 100}%, Layanan ${fin.draft.serviceBps / 100}%)` : 'Belum dikonfigurasi'}</strong></div>
            <label for="f-name">Nama Kebijakan</label><input id="f-name" value="Kebijakan Pajak Outlet" />
            <div class="grid"><input id="f-tax" type="number" min="0" max="10000" value="1000" placeholder="Pajak (bps, 1000=10%)" /><input id="f-svc" type="number" min="0" max="10000" value="500" placeholder="Layanan (bps, 500=5%)" /></div>
            <button id="btn-fin-draft" class="btn secondary">Simpan Draf Kebijakan (v${fin.version + 1})</button>
          </div>
          <div class="panel"><h2>Aktivitas Audit Terbaru (${audit.identity.length})</h2>
            ${audit.identity.slice(0, 6).map(a => `<div class="row"><span>${esc(a.action)}</span><small>${new Date(a.at_ms).toLocaleTimeString('id-ID')}</small></div>`).join('') || '<div class="empty">Belum ada aktivitas.</div>'}
          </div>
        </div>`;
      document.getElementById('go-catalog').onclick = () => loadView('catalog');
      document.getElementById('go-cashier').onclick = () => loadView('cashier');
      document.getElementById('btn-fin-draft').onclick = async () => {
        try {
          await api('/hub/scoped/financial-config', {
            method: 'POST',
            body: {
              expectedVersion: fin.version, name: document.getElementById('f-name').value.trim(),
              taxBps: Number(document.getElementById('f-tax').value), serviceBps: Number(document.getElementById('f-svc').value),
              inclusive: false, basePolicy: 'TAX_AFTER_SERVICE', roundingPolicy: 'HALF_UP', effectiveAt: Date.now() + 60_000,
            },
          });
          setToast('Draf kebijakan keuangan disimpan (menunggu persetujuan sebelum aktif).');
          loadView('owner');
        } catch (e) { setBanner(friendlyError(e.message)); }
      };
    } else if (view === 'customer') {
      const [cat, tables] = await Promise.all([api('/hub/scoped/catalog'), api('/hub/scoped/tables')]);
      const items = cat.catalog.items.filter(i => i.active && (state.activeCat === 'all' || i.categoryId === state.activeCat));
      const cartTotal = state.cart.reduce((s, l) => s + l.price * l.qty, 0);
      root.innerHTML = `
        <div class="dapur-hero">
          <div><p class="eyebrow">DAPUR BY TAVORA</p><h1>Makan enak,<br>pilih sesukamu<span>.</span></h1><p class="hero-copy">Katalog foto menu langsung dari data katalog outlet Anda.</p></div>
          <img src="/assets/menu/rice.webp" alt="Hidangan unggulan" />
        </div>
        <div class="cat-tabs">
          <button class="cat-pill" data-cat="all" aria-pressed="${state.activeCat === 'all'}">Semua (${cat.catalog.items.filter(i => i.active).length})</button>
          ${cat.catalog.categories.filter(c => c.active).map(c => `<button class="cat-pill" data-cat="${esc(c.id)}" aria-pressed="${state.activeCat === c.id}"><img src="${c.id === 'drinks' ? '/assets/menu/tea.webp' : '/assets/menu/rice.webp'}" alt="" />${esc(c.name)}</button>`).join('')}
        </div>
        <div class="split-2">
          <div>
            ${items.length ? `<div class="menu-grid">${items.map(i => `<article class="food-card">
              <div class="food-stage ${i.categoryId === 'drinks' ? 'drink' : ''}"><img src="${photoForItem(i)}" alt="${esc(i.name)}" /></div>
              <h3>${esc(i.name)}</h3>
              <div class="food-foot"><span class="food-price">${formatIdr(i.price)}</span><button class="btn-plus" data-add="${esc(i.id)}" aria-label="Tambah ${esc(i.name)}">+</button></div>
            </article>`).join('')}</div>` : `<div class="empty">Katalog menu masih kosong. Tambahkan menu terlebih dahulu di halaman <strong>Menu &amp; Harga</strong>.</div>`}
          </div>
          <aside class="panel"><h2>Keranjang Pesanan (${state.cart.reduce((s, l) => s + l.qty, 0)} item)</h2>
            ${state.cart.length ? state.cart.map((l, idx) => `<div class="row"><span>${esc(l.qty)}× ${esc(l.name)}</span><strong>${formatIdr(l.price * l.qty)} <button class="btn secondary btn-xs" data-rm="${idx}">×</button></strong></div>`).join('') : '<div class="empty">Pilih hidangan di sebelah kiri.</div>'}
            <label for="c-table" class="mt-10">Pilih Meja</label>
            <select id="c-table"><option value="">Bawa Pulang (Takeaway)</option>${tables.map(t => `<option value="${esc(t.id)}">${esc(t.name)} (${t.capacity} kursi · ${esc(t.status)})</option>`).join('')}</select>
            <div class="row"><span>Subtotal Estimasi</span><strong>${formatIdr(cartTotal)}</strong></div>
            <button id="btn-submit-cart" class="btn w-full" ${state.cart.length ? '' : 'disabled'}>Buat Pesanan Sekarang</button>
          </aside>
        </div>`;
      root.querySelectorAll('[data-cat]').forEach(b => { b.onclick = () => { state.activeCat = b.dataset.cat; loadView('customer'); }; });
      root.querySelectorAll('[data-add]').forEach(b => {
        b.onclick = () => {
          const item = cat.catalog.items.find(x => x.id === b.dataset.add);
          if (!item) return;
          const ex = state.cart.find(c => c.itemId === item.id);
          if (ex) ex.qty += 1; else state.cart.push({ itemId: item.id, name: item.name, price: item.price, qty: 1 });
          loadView('customer');
        };
      });
      root.querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { state.cart.splice(Number(b.dataset.rm), 1); loadView('customer'); }; });
      const subBtn = document.getElementById('btn-submit-cart');
      if (subBtn) subBtn.onclick = async () => {
        try {
          const tId = document.getElementById('c-table').value;
          const ord = await api('/hub/scoped/orders', {
            method: 'POST',
            body: {
              commandId: cmdId('ord'),
              orderType: tId ? 'DINE_IN' : 'TAKEAWAY',
              ...(tId ? { tableId: tId } : {}),
              items: state.cart.map(c => ({ itemId: c.itemId, qty: c.qty })),
            },
          });
          state.cart = [];
          setToast(`Pesanan ${ord.orderCode} dibuat (${formatIdr(ord.totals.grandTotalIdr)}).`);
          loadView('waiter');
        } catch (e) { setBanner(friendlyError(e.message)); }
      };
    } else if (view === 'waiter') {
      const [tables, orders] = await Promise.all([api('/hub/scoped/tables'), api('/hub/scoped/orders')]);
      const activeOrders = orders.filter(o => !['PAID', 'VOIDED'].includes(o.status));
      root.innerHTML = `
        <div class="page-head"><div><h1>Denah Meja &amp; Antrean Pelayan</h1><p>Pantau okupansi meja, kirim pesanan ke dapur, dan sajikan hidangan.</p></div>
          <button class="btn" id="go-new-ord">+ Pesanan Baru</button>
        </div>
        <div class="split-2">
          <div class="floor-area">
            <div class="row row-plain"><strong>Denah Meja (${tables.length})</strong><span class="pill-tag">${tables.filter(t => t.status === 'AVAILABLE').length} tersedia</span></div>
            ${tables.length ? `<div class="floor-grid">${tables.map(t => {
              const perSide = t.capacity >= 6 ? 3 : t.capacity >= 4 ? 2 : 1;
              const chairs = Array.from({ length: perSide }).map(() => '<span class="chair"></span>').join('');
              return `<div class="floor-table" data-state="${esc(t.status)}">
                <div class="floor-top"><span>${esc(t.name)}</span><span class="dot"></span></div>
                <div class="table-graphic"><div class="chairs">${chairs}</div><div class="table-top"></div><div class="chairs">${chairs}</div></div>
                <small>${t.capacity} kursi · ${esc(t.area)}</small>
                <span class="pill-tag ${t.status === 'AVAILABLE' ? '' : 'warn'}">${t.status === 'AVAILABLE' ? 'Tersedia' : t.status === 'BILL_REQUESTED' ? 'Minta Tagihan' : 'Terisi'}</span>
              </div>`;
            }).join('')}</div>` : '<div class="empty mt-10">Belum ada meja. Tambahkan meja di panel sebelah kanan.</div>'}
          </div>
          <div class="stack-14">
            <div class="panel"><h2>Pesanan Aktif (${activeOrders.length})</h2>
              ${activeOrders.length ? activeOrders.map(o => `<div class="row">
                <div><strong>${esc(o.order_code)}</strong> · ${esc(o.status)}<br><small>${formatIdr(o.grand_total_idr)}</small></div>
                <div class="actions">
                  ${o.status === 'OPEN' ? `<button class="btn secondary" data-send="${esc(o.id)}">Kirim Dapur</button>` : ''}
                  ${o.status === 'READY_TO_SERVE' ? `<button class="btn" data-serve="${esc(o.id)}">Sajikan</button>` : ''}
                  ${o.status === 'SERVED' ? `<button class="btn accent" data-bill="${esc(o.id)}">Minta Tagihan</button>` : ''}
                </div>
              </div>`).join('') : '<div class="empty">Belum ada pesanan aktif.</div>'}
            </div>
            <div class="panel"><h2>Tambah Meja Baru</h2>
              <div class="grid"><input id="t-id" placeholder="Kode (mis: T1)" /><input id="t-name" placeholder="Nama (mis: Meja 1)" /></div>
              <div class="grid"><input id="t-area" value="Indoor" placeholder="Area" /><input id="t-cap" type="number" min="1" value="4" placeholder="Kursi" /></div>
              <button id="btn-add-table" class="btn secondary w-full">Simpan Meja</button>
            </div>
          </div>
        </div>`;
      document.getElementById('go-new-ord').onclick = () => loadView('customer');
      document.getElementById('btn-add-table').onclick = async () => {
        try {
          await api('/hub/scoped/tables', { method: 'POST', body: { id: document.getElementById('t-id').value.trim(), name: document.getElementById('t-name').value.trim(), area: document.getElementById('t-area').value.trim(), capacity: Number(document.getElementById('t-cap').value) } });
          setToast('Meja berhasil ditambahkan.');
          loadView('waiter');
        } catch (e) { setBanner(friendlyError(e.message)); }
      };
      root.querySelectorAll('[data-send]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/orders/${b.dataset.send}/send-kitchen`, { method: 'POST', body: { commandId: cmdId('kds') } }); setToast('Pesanan dikirim ke dapur.'); loadView('waiter'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      root.querySelectorAll('[data-serve]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/orders/${b.dataset.serve}/serve`, { method: 'POST', body: {} }); setToast('Pesanan disajikan.'); loadView('waiter'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      root.querySelectorAll('[data-bill]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/orders/${b.dataset.bill}/request-bill`, { method: 'POST', body: {} }); setToast('Tagihan diteruskan ke kasir.'); loadView('waiter'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
    } else if (view === 'kds') {
      const tickets = await api('/hub/scoped/kitchen/tickets');
      const queued = tickets.filter(t => t.status === 'QUEUED');
      const prep = tickets.filter(t => t.status === 'PREPARING');
      const renderTicket = t => `<div class="kds-ticket">
        <div class="row row-plain"><strong>Stasiun ${esc(t.station)}</strong><span class="pill-tag ${t.status === 'PREPARING' ? 'warn' : ''}">${t.status === 'QUEUED' ? 'Antrean' : 'Dimasak'}</span></div>
        <div class="kds-items">${t.items.map(it => `<div class="row"><span>${it.qty}× ${esc(it.name)}</span>${it.kitchen_status === 'READY' ? '<span class="pill-tag">Siap</span>' : `<button class="btn secondary btn-sm" data-rt="${esc(t.id)}" data-ri="${esc(it.id)}">Tandai Siap</button>`}</div>`).join('')}</div>
        ${t.status === 'QUEUED' ? `<button class="btn w-full" data-start="${esc(t.id)}">Mulai Memasak</button>` : `<button class="btn kds-done w-full" data-done="${esc(t.id)}">Siap Disajikan</button>`}
      </div>`;
      root.innerHTML = `<div class="kds-wrap">
        <div class="page-head kds-head"><div><h1 class="kds-title">Layar Dapur (Kitchen Display)</h1><p class="kds-sub">Antrean baru dan tiket sedang dimasak secara real-time.</p></div></div>
        <div class="kds-lanes">
          <div class="kds-lane"><div class="row kds-lane-head"><strong>Antrean Baru</strong><span>${queued.length}</span></div>${queued.length ? queued.map(renderTicket).join('') : '<div class="empty">Tidak ada tiket di antrean baru.</div>'}</div>
          <div class="kds-lane prep"><div class="row kds-lane-head-prep"><strong>Sedang Dimasak</strong><span>${prep.length}</span></div>${prep.length ? prep.map(renderTicket).join('') : '<div class="empty">Belum ada tiket sedang dimasak.</div>'}</div>
        </div>
      </div>`;
      root.querySelectorAll('[data-start]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/kitchen/tickets/${b.dataset.start}/start`, { method: 'POST', body: {} }); loadView('kds'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      root.querySelectorAll('[data-ri]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/kitchen/tickets/${b.dataset.rt}/items/${b.dataset.ri}/ready`, { method: 'POST', body: {} }); loadView('kds'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      root.querySelectorAll('[data-done]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/kitchen/tickets/${b.dataset.done}/complete`, { method: 'POST', body: {} }); setToast('Tiket selesai & siap disajikan.'); loadView('kds'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
    } else if (view === 'cashier') {
      const [shifts, orders, receipts] = await Promise.all([api('/hub/scoped/shifts'), api('/hub/scoped/orders'), api('/hub/scoped/receipts')]);
      const openShift = shifts.find(s => s.status === 'OPEN');
      const unpaid = orders.filter(o => !['PAID', 'VOIDED'].includes(o.status));
      root.innerHTML = `
        <div class="page-head"><div><h1>Kasir, Pembayaran &amp; Shift</h1><p>Kelola shift kasir, terima pembayaran, dan cetak struk resmi.</p></div></div>
        <div class="split-2">
          <div class="stack-14">
            <div class="panel panel-green"><h2>Tagihan Menunggu Pembayaran (${unpaid.length})</h2>
              ${unpaid.length ? unpaid.map(o => `<div class="row">
                <div><strong>${esc(o.order_code)}</strong> · ${esc(o.status)}<div class="dark-total dark-total-sm"><strong>${formatIdr(o.grand_total_idr)}</strong></div></div>
                <div class="actions"><button class="btn" data-pay="${esc(o.id)}" data-due="${o.grand_total_idr}">Terima Tunai Pas</button></div>
              </div>`).join('') : '<div class="empty">Tidak ada tagihan menunggu pembayaran.</div>'}
            </div>
            <div class="panel"><h2>Struk Terbit (${receipts.length})</h2>
              ${receipts.length ? receipts.map(r => `<div class="row"><strong>${esc(r.receiptNumber)}</strong><button class="btn secondary" data-rcp="${esc(r.orderId)}">Lihat Struk</button></div>`).join('') : '<div class="empty">Belum ada struk diterbitkan.</div>'}
              ${state.selectedReceipt ? `<div class="receipt-paper mt-12"><strong>${esc(state.selectedReceipt.receiptNumber)}</strong><br>Total: ${formatIdr(state.selectedReceipt.snapshot.totals.grandTotalIdr)}<br>Bayar: ${formatIdr(state.selectedReceipt.snapshot.totalTenderedIdr)} · Kembali: ${formatIdr(state.selectedReceipt.snapshot.changeIdr)}</div>` : ''}
            </div>
          </div>
          <div class="panel panel-terra"><h2>Kontrol Shift Kasir</h2>
            ${openShift
              ? `<div class="row"><span>Status Shift</span><span class="pill-tag">Aktif</span></div>
                 <div class="row"><span>Modal Awal</span><strong>${formatIdr(openShift.opening_float_idr)}</strong></div>
                 <label for="c-actual" class="mt-10">Kas Fisik Dihitung (IDR)</label><input id="c-actual" type="number" min="0" placeholder="Masukkan kas fisik di laci" />
                 <label for="c-reason">Catatan Selisih (wajib jika selisih)</label><input id="c-reason" placeholder="Alasan selisih kas" />
                 <button id="btn-close-shift" class="btn accent w-full">Tutup Shift &amp; Rekonsiliasi</button>`
              : `<label for="c-float">Modal Awal Laci Kasir (IDR)</label><input id="c-float" type="number" min="0" value="200000" />
                 <button id="btn-open-shift" class="btn w-full">Buka Shift Kasir</button>`}
          </div>
        </div>`;
      const bOpen = document.getElementById('btn-open-shift');
      if (bOpen) bOpen.onclick = async () => { try { await api('/hub/scoped/shifts/open', { method: 'POST', body: { commandId: cmdId('shf'), openingFloatIdr: Number(document.getElementById('c-float').value) } }); setToast('Shift kasir dibuka.'); loadView('cashier'); } catch (e) { setBanner(friendlyError(e.message)); } };
      const bClose = document.getElementById('btn-close-shift');
      if (bClose) bClose.onclick = async () => { try { const r = await api(`/hub/scoped/shifts/${openShift.id}/close`, { method: 'POST', body: { commandId: cmdId('cls'), actualCashIdr: Number(document.getElementById('c-actual').value), varianceReason: document.getElementById('c-reason').value.trim() || undefined } }); setToast(`Shift ditutup. Selisih ${formatIdr(r.varianceIdr)}.`); loadView('cashier'); } catch (e) { setBanner(friendlyError(e.message)); } };
      root.querySelectorAll('[data-pay]').forEach(b => { b.onclick = async () => { try { const r = await api(`/hub/scoped/orders/${b.dataset.pay}/pay`, { method: 'POST', body: { commandId: cmdId('pay'), tenders: [{ method: 'CASH', amountIdr: Number(b.dataset.due) }] } }); state.selectedReceipt = r.receipt; setToast(`Pembayaran lunas · Struk ${r.receipt.receiptNumber}.`); loadView('cashier'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      root.querySelectorAll('[data-rcp]').forEach(b => { b.onclick = async () => { try { state.selectedReceipt = await api(`/hub/scoped/receipts/${b.dataset.rcp}`); loadView('cashier'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
    } else if (view === 'catalog') {
      const cat = await api('/hub/scoped/catalog');
      root.innerHTML = `
        <div class="page-head"><div><h1>Kelola Menu &amp; Harga (Revisi v${cat.version})</h1><p>Tambahkan kategori dan hidangan dengan harga integer IDR yang tervalidasi.</p></div></div>
        <div class="split-2">
          <div class="panel"><h2>Daftar Menu Aktif (${cat.catalog.items.length})</h2>
            ${cat.catalog.items.length ? `<div class="menu-grid">${cat.catalog.items.map(i => `<article class="food-card">
              <div class="food-stage ${i.categoryId === 'drinks' ? 'drink' : ''}"><img src="${photoForItem(i)}" alt="${esc(i.name)}" /></div>
              <h3>${esc(i.name)}</h3>
              <div class="food-foot"><span class="food-price">${formatIdr(i.price)}</span><small>${esc(i.sku)}</small></div>
            </article>`).join('')}</div>` : '<div class="empty">Belum ada menu. Gunakan formulir di kanan untuk menambahkan hidangan pertama.</div>'}
          </div>
          <div class="panel"><h2>Tambah Hidangan Baru</h2>
            <label for="m-name">Nama Hidangan</label><input id="m-name" placeholder="Contoh: Nasi Goreng Spesial" />
            <label for="m-sku">Kode SKU</label><input id="m-sku" placeholder="Contoh: NG01" />
            <label for="m-cat">Kategori</label><select id="m-cat"><option value="food">Makanan</option><option value="drinks">Minuman</option></select>
            <label for="m-price">Harga Jual (IDR)</label><input id="m-price" type="number" min="0" value="35000" />
            <button id="btn-save-item" class="btn w-full">Terbitkan Menu ke Katalog</button>
          </div>
        </div>`;
      document.getElementById('btn-save-item').onclick = async () => {
        try {
          const next = structuredClone(cat.catalog);
          const catId = document.getElementById('m-cat').value;
          if (!next.categories.some(c => c.id === catId)) {
            next.categories.push({ id: catId, name: catId === 'drinks' ? 'Minuman' : 'Makanan', active: true, parentId: null, sortOrder: next.categories.length + 1 });
          }
          const name = document.getElementById('m-name').value.trim();
          const sku = document.getElementById('m-sku').value.trim().toUpperCase();
          next.items.push({ id: `${catId}-${Date.now()}`, name, active: true, sku, categoryId: catId, price: Number(document.getElementById('m-price').value), groupIds: [], taxClass: 'standard' });
          await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
          setToast(`Menu ${name} berhasil diterbitkan.`);
          loadView('catalog');
        } catch (e) { setBanner(friendlyError(e.message)); }
      };
    } else if (view === 'backoffice') {
      const [approvals, inv, devices] = await Promise.all([
        api('/hub/scoped/approvals?status=PENDING'),
        api('/hub/scoped/reports/inventory'),
        api('/hub/scoped/devices'),
      ]);
      root.innerHTML = `
        <div class="page-head"><div><h1>Staf, Inventori &amp; Persetujuan</h1><p>Kontrol manajer untuk antrean persetujuan, bahan baku, dan perangkat terdaftar.</p></div></div>
        <div class="grid">
          <div class="panel"><h2>Antrean Persetujuan (${approvals.length})</h2>
            ${approvals.length ? approvals.map(a => `<div class="row"><div><strong>${esc(a.kind)}</strong> · ${formatIdr(a.amount_idr)}<br><small>${esc(a.reason)}</small></div><div class="actions"><button class="btn secondary" data-app="${esc(a.id)}" data-ok="0">Tolak</button><button class="btn" data-app="${esc(a.id)}" data-ok="1">Setujui</button></div></div>`).join('') : '<div class="empty">Tidak ada permintaan persetujuan menunggu.</div>'}
          </div>
          <div class="panel"><h2>Stok Bahan Baku (${inv.ingredients.length})</h2>
            ${inv.ingredients.map(i => `<div class="row"><span>${esc(i.name)}</span><strong>${i.balance} ${esc(i.unit)}</strong></div>`).join('') || '<div class="empty">Belum ada bahan baku.</div>'}
            <div class="mt-10"><input id="i-id" placeholder="Kode bahan (mis: beras)" /><input id="i-name" placeholder="Nama bahan" /><div class="grid"><input id="i-unit" value="g" /><input id="i-qty" type="number" min="0" value="1000" placeholder="Stok awal" /></div><button id="btn-add-ing" class="btn secondary w-full">Tambah Bahan Baku</button></div>
          </div>
          <div class="panel"><h2>Staf &amp; Perangkat (${devices.length})</h2>
            ${devices.map(d => `<div class="row"><span>${esc(d.name)} (${esc(d.kind)})</span><span class="pill-tag">${esc(d.status)}</span></div>`).join('') || '<div class="empty">Belum ada perangkat terdaftar.</div>'}
            <div class="mt-10"><input id="s-user" placeholder="Username staf baru" /><input id="s-name" placeholder="Nama staf" /><input id="s-pass" type="password" placeholder="Kata sandi staf (min 12 karakter)" /><select id="s-role"><option value="CASH">Kasir</option><option value="WAIT">Pelayan</option><option value="KIT">Dapur</option><option value="MGR">Manajer</option></select><button id="btn-add-staff" class="btn w-full">Tambah Staf</button></div>
          </div>
        </div>`;
      root.querySelectorAll('[data-app]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/approvals/${b.dataset.app}/decide`, { method: 'POST', body: { approve: b.dataset.ok === '1' } }); setToast('Keputusan persetujuan dicatat.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
      document.getElementById('btn-add-ing').onclick = async () => { try { await api('/hub/scoped/inventory/ingredients', { method: 'POST', body: { id: document.getElementById('i-id').value.trim(), name: document.getElementById('i-name').value.trim(), unit: document.getElementById('i-unit').value.trim(), openingQty: Number(document.getElementById('i-qty').value) } }); setToast('Bahan baku disimpan.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
      document.getElementById('btn-add-staff').onclick = async () => { try { await api('/hub/scoped/users', { method: 'POST', body: { username: document.getElementById('s-user').value.trim(), name: document.getElementById('s-name').value.trim(), password: document.getElementById('s-pass').value, role: document.getElementById('s-role').value } }); setToast('Staf baru berhasil ditambahkan.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
    }
  } catch (e) {
    if (e.status === 401) { state.token = ''; state.session = null; renderAuth(); setBanner('Sesi berakhir. Silakan masuk kembali.'); return; }
    setBanner(friendlyError(e.message));
    root.innerHTML = `<div class="empty">${esc(friendlyError(e.message))}</div>`;
  }
}

document.querySelectorAll('#role-nav button').forEach(btn => { btn.onclick = () => loadView(btn.dataset.view); });
document.getElementById('btn-logout').onclick = async () => {
  try { await api('/hub/scoped/logout', { method: 'POST', body: {} }); } catch {}
  state.token = ''; state.session = null; renderAuth();
};
initApp();
