// Mega-Sprint 4: Full RC114/CP50 product parity wired 100% live to Production Local Hub.
// Includes: Image Studio (framing + local flat background remover + durable SQLite BLOBs),
// full Catalog CRUD (categories, items, descriptions, variants, modifier groups/options, CSV import),
// full Back Office (approvals, inventory/recipes/waste/stock-count, staff/pairing, outlet/branding/printers),
// and complete Customer/Waiter/KDS/Cashier/Owner operational workflows. Zero inline styles (strict CSP).

import { processImageLocally } from '/image-studio-client.js';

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
  catalogTab: 'items',
  backofficeTab: 'approvals',
  cart: [],
  activeCat: 'all',
  pickingItemId: null,
  editingItemId: null,
  editingCategoryId: null,
  studioDraft: null,
  lastPairing: null,
  selectedReceipt: null,
};

const blobCache = new Map();

function placeholderForItem(item) {
  return item.categoryId === 'drinks' ? '/assets/menu/drink-placeholder.svg' : '/assets/menu/food-placeholder.svg';
}

async function resolveMediaUrl(key) {
  if (!key) return null;
  if (blobCache.has(key)) return blobCache.get(key);
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (state.deviceId && state.deviceSecret) {
    headers['X-Tavora-Device-Id'] = state.deviceId;
    headers['X-Tavora-Device-Secret'] = state.deviceSecret;
  }
  const res = await fetch(`/hub/scoped/media/${encodeURIComponent(key)}`, { headers });
  if (!res.ok) return null;
  const url = URL.createObjectURL(await res.blob());
  blobCache.set(key, url);
  return url;
}

async function hydrateMediaImages(root) {
  const imgs = root.querySelectorAll('img[data-media-key]');
  await Promise.all([...imgs].map(async img => {
    const key = img.dataset.mediaKey;
    if (!key) return;
    const url = await resolveMediaUrl(key).catch(() => null);
    if (url) img.src = url;
  }));
}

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
  ARCHIVE_REQUIRED: 'Item yang sudah dipublikasikan tidak boleh dihapus permanen; gunakan status Nonaktif/Arsip.',
  INVALID_IMAGE: 'Format gambar tidak valid. Gunakan PNG, JPEG, atau WebP minimal 32x32 piksel.',
  AI_MODEL_NOT_READY: 'Model AI lokal belum terpasang di perangkat ini. Gunakan mode Hapus Latar Otomatis (Flat).',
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

async function renderCatalogView(root) {
  const [cat, meta, mediaInfo] = await Promise.all([
    api('/hub/scoped/catalog'),
    api('/hub/scoped/catalog/meta'),
    api('/hub/scoped/media'),
  ]);
  const c = cat.catalog;
  const tab = state.catalogTab;
  const subtabs = [
    ['items', `Menu & Studio Foto (${c.items.length})`],
    ['categories', `Kategori (${c.categories.length})`],
    ['variants', `Varian (${c.variants.length})`],
    ['modifiers', `Modifier & Opsi (${c.groups.length}/${c.options.length})`],
    ['csv', 'Import CSV'],
  ];

  let bodyHtml = '';
  if (tab === 'items') {
    const editing = state.editingItemId ? c.items.find(i => i.id === state.editingItemId) : null;
    const editMeta = editing ? (meta[editing.id] || {}) : {};
    const activePreviewKey = state.studioDraft?.uploadedKey || editMeta.imageKey || '';
    const activePreviewUrl = state.studioDraft?.previewUrl || '';

    bodyHtml = `<div class="split-2">
      <div class="panel"><h2>Daftar Menu (${c.items.length})</h2>
        ${c.items.length ? `<div class="menu-grid">${c.items.map(i => {
          const im = meta[i.id] || {};
          const vCount = c.variants.filter(v => v.itemId === i.id && v.active).length;
          return `<article class="food-card">
            <div class="food-stage ${i.categoryId === 'drinks' ? 'drink' : ''}">
              <img src="${placeholderForItem(i)}" ${im.imageKey ? `data-media-key="${esc(im.imageKey)}"` : ''} alt="${esc(i.name)}" />
            </div>
            <h3>${esc(i.name)} ${i.active ? '' : '<span class="pill-tag warn">Arsip</span>'}</h3>
            ${im.description ? `<p class="desc-txt">${esc(im.description)}</p>` : ''}
            <small>${esc(i.sku)} · ${vCount} varian · ${i.groupIds.length} grup modifier</small>
            <div class="food-foot"><span class="food-price">${formatIdr(i.price)}</span><button class="btn secondary btn-xs" data-edit-item="${esc(i.id)}">Edit</button></div>
          </article>`;
        }).join('')}</div>` : '<div class="empty">Belum ada menu. Buat hidangan pertama beserta foto, varian, dan modifier di sebelah kanan.</div>'}
      </div>
      <div class="panel">
        <div class="row row-plain"><h2>${editing ? `Edit Menu: ${esc(editing.name)}` : 'Tambah Hidangan Baru'}</h2>${editing ? '<button id="btn-cancel-edit" class="btn secondary btn-xs">Baru</button>' : ''}</div>
        <label for="m-name">Nama Hidangan</label><input id="m-name" value="${esc(editing?.name || '')}" placeholder="Contoh: Nasi Goreng Spesial" />
        <div class="grid">
          <div><label for="m-sku">Kode SKU</label><input id="m-sku" value="${esc(editing?.sku || '')}" placeholder="Contoh: NG01" /></div>
          <div><label for="m-price">Harga Dasar (IDR)</label><input id="m-price" type="number" min="0" value="${editing ? editing.price : 35000}" /></div>
        </div>
        <div class="grid">
          <div><label for="m-cat">Kategori</label><select id="m-cat">
            ${c.categories.length ? c.categories.map(x => `<option value="${esc(x.id)}" ${editing?.categoryId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('') : '<option value="food">Makanan</option><option value="drinks">Minuman</option>'}
          </select></div>
          <div><label for="m-active">Status Ketersediaan</label><select id="m-active"><option value="1" ${editing?.active !== false ? 'selected' : ''}>Aktif (Dijual)</option><option value="0" ${editing?.active === false ? 'selected' : ''}>Arsip / Nonaktif</option></select></div>
        </div>
        <label for="m-desc">Deskripsi Menu</label><input id="m-desc" value="${esc(editMeta.description || '')}" placeholder="Deskripsi singkat hidangan untuk pelanggan" />
        <label>Grup Modifier / Add-on Terpasang</label>
        <div class="check-grid">
          ${c.groups.length ? c.groups.map(g => `<label class="check-chip"><input type="checkbox" class="m-grp" value="${esc(g.id)}" ${editing?.groupIds.includes(g.id) ? 'checked' : ''} /> ${esc(g.name)} (${g.min}–${g.max})</label>`).join('') : '<small>Belum ada grup modifier. Buat di tab Modifier &amp; Opsi.</small>'}
        </div>

        <div class="studio-box">
          <strong>Studio Foto Produk (${mediaInfo.usage.count}/${mediaInfo.usage.maxCount} aset)</strong>
          <small>Proses lokal tanpa layanan berbayar · Foto tersimpan aman di SQLite Local Hub.</small>
          <input id="img-file" type="file" accept="image/png,image/jpeg,image/webp" />
          <div class="grid">
            <div><label for="img-mode">Mode Pemrosesan</label><select id="img-mode">
              <option value="flat">Hapus Latar Otomatis (Flat Cutout)</option>
              <option value="original">Foto Asli Terbingkai (768px WebP)</option>
              <option value="ai" ${mediaInfo.engine?.ai === 'READY' ? '' : 'disabled'}>AI Cutout Lokal (${mediaInfo.engine?.ai === 'READY' ? 'Siap' : 'Model Belum Terpasang'})</option>
            </select></div>
            <div><label for="img-scale">Skala (50–90%)</label><input id="img-scale" type="number" min="50" max="90" value="86" /></div>
          </div>
          <div class="grid">
            <div><label for="img-x">Geser X (-30..30)</label><input id="img-x" type="number" min="-30" max="30" value="0" /></div>
            <div><label for="img-y">Geser Y (-30..30)</label><input id="img-y" type="number" min="-30" max="30" value="0" /></div>
          </div>
          <label class="check-chip"><input id="img-shadow" type="checkbox" checked /> Tambahkan bayangan halus pada cutout</label>
          <div class="actions">
            <button id="btn-process-img" class="btn secondary" type="button">Proses &amp; Unggah Foto</button>
            ${activePreviewKey ? `<button id="btn-clear-img" class="btn secondary" type="button">Lepas Foto</button>` : ''}
          </div>
          ${(activePreviewUrl || activePreviewKey) ? `<img id="studio-preview-img" class="studio-preview" src="${activePreviewUrl || '/assets/menu/food-placeholder.svg'}" ${(!activePreviewUrl && activePreviewKey) ? `data-media-key="${esc(activePreviewKey)}"` : ''} alt="Pratinjau Studio Foto" />` : ''}
        </div>

        <button id="btn-save-item" class="btn w-full">${editing ? 'Simpan Perubahan Menu' : 'Terbitkan Menu ke Katalog'}</button>
      </div>
    </div>`;
  } else if (tab === 'categories') {
    const editing = c.categories.find(x => x.id === state.editingCategoryId);
    bodyHtml = `<div class="split-2">
      <div class="panel"><h2>Daftar Kategori (${c.categories.length})</h2>
        ${c.categories.map(x => `<div class="row"><div><strong>${esc(x.name)}</strong> <small>(${esc(x.id)} · Urutan ${x.sortOrder})</small></div><span class="pill-tag ${x.active ? '' : 'warn'}">${x.active ? 'Aktif' : 'Arsip'}</span><button class="btn secondary btn-xs" data-edit-cat="${esc(x.id)}">Edit</button></div>`).join('') || '<div class="empty">Belum ada kategori.</div>'}
      </div>
      <div class="panel"><h2>${editing ? 'Edit Kategori' : 'Tambah Kategori'}</h2>${editing ? '<button id="btn-cancel-cat" class="btn secondary">Baru</button>' : ''}
        <label for="cat-id">Kode Kategori</label><input id="cat-id" value="${esc(editing?.id || '')}" ${editing ? 'readonly' : ''} placeholder="Contoh: snacks" />
        <label for="cat-name">Nama Kategori</label><input id="cat-name" value="${esc(editing?.name || '')}" placeholder="Contoh: Camilan" />
        <label for="cat-sort">Urutan Tampil</label><input id="cat-sort" type="number" min="0" value="${editing?.sortOrder ?? c.categories.length + 1}" />
        <label for="cat-active">Status</label><select id="cat-active"><option value="1" ${editing?.active !== false ? 'selected' : ''}>Aktif</option><option value="0" ${editing?.active === false ? 'selected' : ''}>Arsip</option></select>
        <button id="btn-save-cat" class="btn w-full">Simpan Kategori</button>
      </div>
    </div>`;
  } else if (tab === 'variants') {
    bodyHtml = `<div class="split-2">
      <div class="panel"><h2>Daftar Varian Produk (${c.variants.length})</h2>
        ${c.variants.map(v => {
          const item = c.items.find(i => i.id === v.itemId);
          return `<div class="row"><div><strong>${esc(v.name)}</strong> · ${esc(item?.name || v.itemId)}<br><small>${formatIdr(v.price)}</small></div><span class="pill-tag ${v.active ? '' : 'warn'}">${v.active ? 'Aktif' : 'Arsip'}</span></div>`;
        }).join('') || '<div class="empty">Belum ada varian produk.</div>'}
      </div>
      <div class="panel"><h2>Tambah Varian Produk</h2>
        <label for="v-item">Pilih Menu</label><select id="v-item">${c.items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
        <label for="v-name">Nama Varian</label><input id="v-name" placeholder="Contoh: Porsi Jumbo / Dingin" />
        <label for="v-price">Harga Varian (IDR)</label><input id="v-price" type="number" min="0" value="42000" />
        <button id="btn-save-var" class="btn w-full" ${c.items.length ? '' : 'disabled'}>Simpan Varian</button>
      </div>
    </div>`;
  } else if (tab === 'modifiers') {
    bodyHtml = `<div class="grid">
      <div class="panel"><h2>Grup Modifier (${c.groups.length})</h2>
        ${c.groups.map(g => {
          const opts = c.options.filter(o => o.groupId === g.id);
          return `<div class="row"><div><strong>${esc(g.name)}</strong> <small>(Min ${g.min} · Maks ${g.max} · ${opts.length} opsi)</small><br><small>${opts.map(o => `${esc(o.name)} (+${formatIdr(o.price)})`).join(', ') || 'Belum ada opsi'}</small></div></div>`;
        }).join('') || '<div class="empty">Belum ada grup modifier.</div>'}
        <h3 class="mt-12">Tambah Grup Modifier</h3>
        <label for="g-name">Nama Grup</label><input id="g-name" placeholder="Contoh: Level Pedas / Topping" />
        <div class="grid">
          <div><label for="g-min">Minimal Pilih (0=Opsional)</label><input id="g-min" type="number" min="0" max="20" value="0" /></div>
          <div><label for="g-max">Maksimal Pilih</label><input id="g-max" type="number" min="1" max="20" value="2" /></div>
        </div>
        <button id="btn-save-grp" class="btn w-full">Simpan Grup Modifier</button>
      </div>
      <div class="panel"><h2>Tambah Opsi Modifier</h2>
        <label for="o-grp">Grup Modifier</label><select id="o-grp">${c.groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select>
        <label for="o-name">Nama Opsi</label><input id="o-name" placeholder="Contoh: Extra Telur Mata Sapi" />
        <label for="o-price">Tambahan Harga (IDR)</label><input id="o-price" type="number" min="0" value="6000" />
        <label class="check-chip"><input id="o-def" type="checkbox" /> Jadikan pilihan bawaan (default)</label>
        <button id="btn-save-opt" class="btn w-full" ${c.groups.length ? '' : 'disabled'}>Simpan Opsi Modifier</button>
      </div>
    </div>`;
  } else if (tab === 'csv') {
    bodyHtml = `<div class="panel"><h2>Import Massal Menu CSV</h2>
      <p class="desc-txt">Format kolom wajib: <code>id,sku,name,categoryId,price,active</code>. Seluruh batch divalidasi secara atomik.</p>
      <label for="csv-text">Isi CSV</label>
      <textarea id="csv-text" rows="7" placeholder="id,sku,name,categoryId,price,active&#10;mie-goreng,MG01,Mie Goreng Jawa,food,32000,true"></textarea>
      <button id="btn-import-csv" class="btn mt-10">Validasi &amp; Import CSV</button>
    </div>`;
  }

  root.innerHTML = `
    <div class="page-head"><div><h1>Katalog, Varian, Modifier &amp; Studio Foto (v${cat.version})</h1><p>Kelola seluruh struktur menu, harga integer IDR, dan foto produk secara terpusat.</p></div></div>
    <div class="subtabs">${subtabs.map(([k, l]) => `<button class="subtab" data-ctab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
    ${bodyHtml}`;

  root.querySelectorAll('[data-ctab]').forEach(b => { b.onclick = () => { state.catalogTab = b.dataset.ctab; state.studioDraft = null; loadView('catalog'); }; });
  await hydrateMediaImages(root);

  if (tab === 'items') {
    root.querySelectorAll('[data-edit-item]').forEach(b => { b.onclick = () => { state.editingItemId = b.dataset.editItem; state.studioDraft = null; loadView('catalog'); }; });
    const cancelEdit = document.getElementById('btn-cancel-edit');
    if (cancelEdit) cancelEdit.onclick = () => { state.editingItemId = null; state.studioDraft = null; loadView('catalog'); };

    const clearImg = document.getElementById('btn-clear-img');
    if (clearImg) clearImg.onclick = () => { state.studioDraft = { cleared: true, uploadedKey: null, originalKey: null, previewUrl: '' }; loadView('catalog'); };

    document.getElementById('btn-process-img').onclick = async () => {
      setBanner('');
      const file = document.getElementById('img-file').files?.[0];
      if (!file) { setBanner('Pilih file gambar PNG, JPEG, atau WebP terlebih dahulu.'); return; }
      try {
        const mode = document.getElementById('img-mode').value;
        const framing = {
          scale: Number(document.getElementById('img-scale').value) || 86,
          x: Number(document.getElementById('img-x').value) || 0,
          y: Number(document.getElementById('img-y').value) || 0,
          shadow: document.getElementById('img-shadow').checked,
        };
        const processed = await processImageLocally(file, { mode, framing });
        const up = await api('/hub/scoped/media/upload', {
          method: 'POST',
          body: {
            mode,
            framing,
            base64: processed.originalBase64,
            photoBase64: processed.photoBase64,
            ...(processed.cutoutBase64 ? { cutoutBase64: processed.cutoutBase64 } : {}),
          },
        });
        state.studioDraft = {
          uploadedKey: up.cutoutKey || up.originalKey,
          originalKey: up.originalKey,
          previewUrl: processed.previewUrl,
          cleared: false,
        };
        setToast(processed.bgWarning || `Foto berhasil diproses (${up.method}) dan disimpan ke Local Hub.`);
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };

    document.getElementById('btn-save-item').onclick = async () => {
      setBanner('');
      try {
        const next = structuredClone(c);
        const catId = document.getElementById('m-cat').value;
        if (!next.categories.some(x => x.id === catId)) {
          next.categories.push({ id: catId, name: catId === 'drinks' ? 'Minuman' : 'Makanan', active: true, parentId: null, sortOrder: next.categories.length + 1 });
        }
        const name = document.getElementById('m-name').value.trim();
        const sku = document.getElementById('m-sku').value.trim().toUpperCase();
        const price = Number(document.getElementById('m-price').value);
        const active = document.getElementById('m-active').value === '1';
        const groupIds = [...root.querySelectorAll('.m-grp:checked')].map(el => el.value);
        const itemId = state.editingItemId || `${catId}-${Date.now()}`;
        const record = { id: itemId, name, active, sku, categoryId: catId, price, groupIds, taxClass: 'standard' };
        const idx = next.items.findIndex(x => x.id === itemId);
        if (idx >= 0) next.items[idx] = record; else next.items.push(record);

        await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
        const desc = document.getElementById('m-desc').value.trim();
        const existingMeta = meta[itemId] || {};
        const imageKey = state.studioDraft?.cleared ? null : (state.studioDraft?.uploadedKey || existingMeta.imageKey || null);
        const originalImageKey = state.studioDraft?.cleared ? null : (state.studioDraft?.originalKey || existingMeta.originalImageKey || null);
        await api('/hub/scoped/catalog/meta', {
          method: 'POST',
          body: { itemId, description: desc, imageKey, originalImageKey },
        });
        state.editingItemId = null;
        state.studioDraft = null;
        setToast(`Menu ${name} berhasil disimpan ke katalog.`);
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  } else if (tab === 'categories') {
    root.querySelectorAll('[data-edit-cat]').forEach(b => { b.onclick = () => { state.editingCategoryId = b.dataset.editCat; loadView('catalog'); }; });
    const cancelCategory = document.getElementById('btn-cancel-cat');
    if (cancelCategory) cancelCategory.onclick = () => { state.editingCategoryId = null; loadView('catalog'); };
    document.getElementById('btn-save-cat').onclick = async () => {
      try {
        const next = structuredClone(c);
        const id = document.getElementById('cat-id').value.trim().toLowerCase();
        const index = next.categories.findIndex(x => x.id === state.editingCategoryId);
        const record = { id, name: document.getElementById('cat-name').value.trim(), active: document.getElementById('cat-active').value === '1', parentId: index < 0 ? null : next.categories[index].parentId, sortOrder: Number(document.getElementById('cat-sort').value) || 0 };
        if (index < 0) next.categories.push(record);
        else next.categories[index] = record;
        await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
        state.editingCategoryId = null;
        setToast('Kategori disimpan.');
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  } else if (tab === 'variants') {
    document.getElementById('btn-save-var').onclick = async () => {
      try {
        const next = structuredClone(c);
        const itemId = document.getElementById('v-item').value;
        next.variants.push({ id: `var-${Date.now()}`, itemId, name: document.getElementById('v-name').value.trim(), price: Number(document.getElementById('v-price').value), active: true });
        await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
        setToast('Varian produk disimpan.');
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  } else if (tab === 'modifiers') {
    document.getElementById('btn-save-grp').onclick = async () => {
      try {
        const next = structuredClone(c);
        next.groups.push({ id: `grp-${Date.now()}`, name: document.getElementById('g-name').value.trim(), active: true, min: Number(document.getElementById('g-min').value), max: Number(document.getElementById('g-max').value), defaultOptionIds: [] });
        await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
        setToast('Grup modifier disimpan.');
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
    document.getElementById('btn-save-opt').onclick = async () => {
      try {
        const next = structuredClone(c);
        const groupId = document.getElementById('o-grp').value;
        const optId = `opt-${Date.now()}`;
        next.options.push({ id: optId, groupId, name: document.getElementById('o-name').value.trim(), price: Number(document.getElementById('o-price').value), active: true });
        if (document.getElementById('o-def').checked) {
          const g = next.groups.find(x => x.id === groupId);
          if (g && g.defaultOptionIds.length < g.max) g.defaultOptionIds.push(optId);
        }
        await api('/hub/scoped/catalog', { method: 'POST', body: { expectedVersion: cat.version, catalog: next } });
        setToast('Opsi modifier disimpan.');
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  } else if (tab === 'csv') {
    document.getElementById('btn-import-csv').onclick = async () => {
      try {
        const r = await api('/hub/scoped/catalog/import-csv', { method: 'POST', body: { expectedVersion: cat.version, csv: document.getElementById('csv-text').value } });
        setToast(`Berhasil import ${r.importedCount} menu ke katalog v${r.version}.`);
        state.catalogTab = 'items';
        loadView('catalog');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  }
}

async function renderBackOfficeView(root) {
  const tab = state.backofficeTab;
  const subtabs = [
    ['approvals', 'Persetujuan'],
    ['inventory', 'Inventori & Resep'],
    ['staff', 'Staf & Pairing Perangkat'],
    ['settings', 'Outlet, Branding & Printer'],
  ];

  let html = '';
  if (tab === 'approvals') {
    const approvals = await api('/hub/scoped/approvals?status=PENDING');
    html = `<div class="panel"><h2>Antrean Persetujuan (${approvals.length})</h2>
      ${approvals.length ? approvals.map(a => `<div class="row"><div><strong>${esc(a.kind)}</strong> · ${formatIdr(a.amount_idr)}<br><small>${esc(a.reason)}</small></div><div class="actions"><button class="btn secondary" data-app="${esc(a.id)}" data-ok="0">Tolak</button><button class="btn" data-app="${esc(a.id)}" data-ok="1">Setujui</button></div></div>`).join('') : '<div class="empty">Tidak ada permintaan persetujuan menunggu.</div>'}
    </div>`;
  } else if (tab === 'inventory') {
    const [inv, cat] = await Promise.all([api('/hub/scoped/reports/inventory'), api('/hub/scoped/catalog')]);
    html = `<div class="grid">
      <div class="panel"><h2>Bahan Baku (${inv.ingredients.length})</h2>
        ${inv.ingredients.map(i => `<div class="row"><span>${esc(i.name)} (${esc(i.id)})</span><strong>${i.balance} ${esc(i.unit)}</strong></div>`).join('') || '<div class="empty">Belum ada bahan baku.</div>'}
        <div class="mt-10"><input id="i-id" placeholder="Kode bahan (mis: beras)" /><input id="i-name" placeholder="Nama bahan" /><div class="grid"><input id="i-unit" value="g" /><input id="i-qty" type="number" min="0" value="1000" placeholder="Stok awal" /></div><button id="btn-add-ing" class="btn secondary w-full">Tambah Bahan Baku</button></div>
      </div>
      <div class="panel"><h2>Resep Menu (Pemotongan Stok)</h2>
        <label for="r-item">Menu</label><select id="r-item">${cat.catalog.items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
        <label for="r-ing">Bahan Baku</label><select id="r-ing">${inv.ingredients.map(i => `<option value="${esc(i.id)}">${esc(i.name)} (${esc(i.unit)})</option>`).join('')}</select>
        <label for="r-qty">Takaran per Porsi</label><input id="r-qty" type="number" min="1" value="150" />
        <button id="btn-save-recipe" class="btn w-full" ${(cat.catalog.items.length && inv.ingredients.length) ? '' : 'disabled'}>Simpan Resep</button>
        <h3 class="mt-12">Catat Waste / Stok Opname</h3>
        <label for="w-ing">Bahan</label><select id="w-ing">${inv.ingredients.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
        <div class="grid"><input id="w-qty" type="number" min="1" value="50" placeholder="Jumlah waste" /><input id="w-reason" placeholder="Alasan waste" /></div>
        <button id="btn-save-waste" class="btn secondary w-full" ${inv.ingredients.length ? '' : 'disabled'}>Catat Waste</button>
      </div>
    </div>`;
  } else if (tab === 'staff') {
    const devices = await api('/hub/scoped/devices');
    html = `<div class="grid">
      <div class="panel"><h2>Tambah Akun Staf</h2>
        <label for="s-user">Username Staf</label><input id="s-user" placeholder="Username staf baru" />
        <label for="s-name">Nama Lengkap</label><input id="s-name" placeholder="Nama staf" />
        <label for="s-pass">Kata Sandi (min 12 karakter, huruf besar/kecil/angka/simbol)</label><input id="s-pass" type="password" placeholder="Kata sandi staf" />
        <label for="s-role">Peran</label><select id="s-role"><option value="CASH">Kasir</option><option value="WAIT">Pelayan</option><option value="KIT">Dapur</option><option value="MGR">Manajer</option></select>
        <button id="btn-add-staff" class="btn w-full">Tambah Staf</button>
      </div>
      <div class="panel"><h2>Perangkat &amp; Pairing Android (${devices.length})</h2>
        ${devices.map(d => `<div class="row"><span>${esc(d.name)} (${esc(d.kind)})</span><span class="pill-tag">${esc(d.status)}</span></div>`).join('') || '<div class="empty">Belum ada perangkat terdaftar.</div>'}
        <div class="mt-10"><label for="p-name">Nama Perangkat</label><input id="p-name" placeholder="Contoh: Tablet Kasir 1" />
        <label for="p-kind">Jenis Perangkat</label><select id="p-kind"><option value="TERMINAL">Terminal Kasir</option><option value="WAITER">Tablet Pelayan</option><option value="KDS">Layar Dapur (KDS)</option></select>
        <button id="btn-issue-pair" class="btn secondary w-full">Terbitkan Kode Pairing Sekali Pakai</button></div>
        ${state.lastPairing ? `<div class="mono-box mt-10"><strong>Kode Pairing:</strong> ${esc(state.lastPairing.code)}<br><strong>Tautan Android:</strong> tavora-pair://127.0.0.1:4320?t=${esc(state.session.tenantId)}&amp;o=${esc(state.session.outletId)}&amp;c=${esc(state.lastPairing.code)}</div>` : ''}
      </div>
    </div>`;
  } else if (tab === 'settings') {
    const [outlet, branding, printers] = await Promise.all([
      api('/hub/scoped/outlet'),
      api('/hub/scoped/branding'),
      api('/hub/scoped/printers'),
    ]);
    html = `<div class="grid">
      <div class="panel"><h2>Pengaturan Outlet (v${outlet.version})</h2>
        <label for="o-name">Nama Outlet</label><input id="o-name" value="${esc(outlet.name)}" />
        <div class="grid">
          <div><label for="o-code">Kode Outlet</label><input id="o-code" value="${esc(outlet.code)}" /></div>
          <div><label for="o-tz">Zona Waktu</label><select id="o-tz">${['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'].map(z => `<option value="${z}" ${outlet.timezone === z ? 'selected' : ''}>${z}</option>`).join('')}</select></div>
        </div>
        <label for="o-mode">Mode Layanan</label><select id="o-mode"><option value="FULL" ${outlet.mode === 'FULL' ? 'selected' : ''}>FULL (Meja + Dapur)</option><option value="QUICK" ${outlet.mode === 'QUICK' ? 'selected' : ''}>QUICK (Konter Cepat)</option></select>
        <label for="o-addr">Alamat Outlet</label><input id="o-addr" value="${esc(outlet.address || '')}" placeholder="Jl. Kemang Raya No. 12" />
        <label for="o-hours">Jam Operasional</label><input id="o-hours" value="${esc(outlet.businessHours || '08:00-22:00')}" />
        <button id="btn-save-outlet" class="btn w-full">Simpan Pengaturan Outlet</button>
      </div>
      <div class="panel"><h2>Branding Restoran &amp; Struk</h2>
        ${branding.logoKey ? `<img class="logo-thumb" src="/assets/menu/food-placeholder.svg" data-media-key="${esc(branding.logoKey)}" alt="Logo restoran" />` : ''}
        <label for="br-logo">Unggah Logo Restoran (PNG/WebP)</label><input id="br-logo" type="file" accept="image/png,image/jpeg,image/webp" />
        <label for="br-tag">Tagline</label><input id="br-tag" value="${esc(branding.tagline || '')}" placeholder="Masakan Nusantara Segar" />
        <label for="br-head">Header Struk</label><input id="br-head" value="${esc(branding.receiptHeader || '')}" placeholder="Nama Usaha & Alamat Struk" />
        <label for="br-foot">Footer Struk</label><input id="br-foot" value="${esc(branding.receiptFooter || '')}" placeholder="Terima kasih telah berkunjung." />
        <button id="btn-save-branding" class="btn secondary w-full">Simpan Branding &amp; Struk</button>
      </div>
      <div class="panel"><h2>Printer Struk &amp; Dapur (${printers.length})</h2>
        ${printers.map(p => `<div class="row"><span>${esc(p.name)} (${esc(p.station)})</span><span class="pill-tag">${esc(p.driver)}</span></div>`).join('') || '<div class="empty">Belum ada printer dikonfigurasi.</div>'}
        <div class="mt-10"><input id="pr-id" placeholder="ID printer (mis: kasir-1)" /><input id="pr-name" placeholder="Nama printer" /><div class="grid"><select id="pr-station"><option value="RECEIPT">Struk Kasir</option><option value="KITCHEN">Dapur</option><option value="BAR">Bar</option></select><select id="pr-driver"><option value="SIMULATED">Simulasi QA</option><option value="ESC_POS_TCP">ESC/POS LAN TCP</option></select></div><button id="btn-save-printer" class="btn secondary w-full">Simpan Printer</button></div>
      </div>
    </div>`;
  }

  root.innerHTML = `
    <div class="page-head"><div><h1>Back Office · Staf, Inventori, Persetujuan &amp; Pengaturan</h1><p>Kelola operasional restoran, resep stok, perangkat, branding, dan printer.</p></div></div>
    <div class="subtabs">${subtabs.map(([k, l]) => `<button class="subtab" data-btab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
    ${html}`;

  root.querySelectorAll('[data-btab]').forEach(b => { b.onclick = () => { state.backofficeTab = b.dataset.btab; loadView('backoffice'); }; });
  await hydrateMediaImages(root);

  if (tab === 'approvals') {
    root.querySelectorAll('[data-app]').forEach(b => { b.onclick = async () => { try { await api(`/hub/scoped/approvals/${b.dataset.app}/decide`, { method: 'POST', body: { approve: b.dataset.ok === '1' } }); setToast('Keputusan persetujuan dicatat.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
  } else if (tab === 'inventory') {
    document.getElementById('btn-add-ing').onclick = async () => { try { await api('/hub/scoped/inventory/ingredients', { method: 'POST', body: { id: document.getElementById('i-id').value.trim(), name: document.getElementById('i-name').value.trim(), unit: document.getElementById('i-unit').value.trim(), openingQty: Number(document.getElementById('i-qty').value) } }); setToast('Bahan baku disimpan.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
    const bRec = document.getElementById('btn-save-recipe');
    if (bRec) bRec.onclick = async () => { try { await api('/hub/scoped/inventory/recipes', { method: 'POST', body: { itemId: document.getElementById('r-item').value, lines: [{ ingredientId: document.getElementById('r-ing').value, qty: Number(document.getElementById('r-qty').value) }] } }); setToast('Resep menu disimpan.'); } catch (e) { setBanner(friendlyError(e.message)); } };
    const bWaste = document.getElementById('btn-save-waste');
    if (bWaste) bWaste.onclick = async () => { try { await api('/hub/scoped/inventory/waste', { method: 'POST', body: { commandId: cmdId('wst'), ingredientId: document.getElementById('w-ing').value, qty: Number(document.getElementById('w-qty').value), reason: document.getElementById('w-reason').value.trim() || 'Waste operasional' } }); setToast('Waste dicatat ke buku besar stok.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
  } else if (tab === 'staff') {
    document.getElementById('btn-add-staff').onclick = async () => { try { await api('/hub/scoped/users', { method: 'POST', body: { username: document.getElementById('s-user').value.trim(), name: document.getElementById('s-name').value.trim(), password: document.getElementById('s-pass').value, role: document.getElementById('s-role').value } }); setToast('Staf baru berhasil ditambahkan.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
    document.getElementById('btn-issue-pair').onclick = async () => { try { const r = await api('/hub/scoped/pairing/issue', { method: 'POST', body: { name: document.getElementById('p-name').value.trim() || 'Perangkat Baru', kind: document.getElementById('p-kind').value } }); state.lastPairing = r; setToast('Kode pairing sekali pakai diterbitkan.'); loadView('backoffice'); } catch (e) { setBanner(friendlyError(e.message)); } };
  } else if (tab === 'settings') {
    const [outlet, branding] = await Promise.all([api('/hub/scoped/outlet'), api('/hub/scoped/branding')]);
    document.getElementById('btn-save-outlet').onclick = async () => {
      try {
        await api('/hub/scoped/outlet', {
          method: 'POST',
          body: {
            expectedVersion: outlet.version,
            name: document.getElementById('o-name').value.trim(),
            code: document.getElementById('o-code').value.trim().toUpperCase(),
            timezone: document.getElementById('o-tz').value,
            mode: document.getElementById('o-mode').value,
            address: document.getElementById('o-addr').value.trim(),
            businessHours: document.getElementById('o-hours').value.trim(),
          },
        });
        setToast('Pengaturan outlet disimpan.');
        loadView('backoffice');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
    document.getElementById('btn-save-branding').onclick = async () => {
      try {
        let logoKey = branding.logoKey || null;
        const logoFile = document.getElementById('br-logo').files?.[0];
        if (logoFile) {
          const proc = await processImageLocally(logoFile, { mode: 'logo' });
          const up = await api('/hub/scoped/media/upload', { method: 'POST', body: { mode: 'logo', base64: proc.originalBase64, photoBase64: proc.photoBase64 } });
          logoKey = up.originalKey;
        }
        await api('/hub/scoped/branding', {
          method: 'POST',
          body: {
            logoKey,
            tagline: document.getElementById('br-tag').value.trim(),
            receiptHeader: document.getElementById('br-head').value.trim(),
            receiptFooter: document.getElementById('br-foot').value.trim(),
          },
        });
        setToast('Branding restoran & format struk disimpan.');
        loadView('backoffice');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
    document.getElementById('btn-save-printer').onclick = async () => {
      try {
        await api('/hub/scoped/printers', { method: 'POST', body: { id: document.getElementById('pr-id').value.trim(), name: document.getElementById('pr-name').value.trim(), station: document.getElementById('pr-station').value, driver: document.getElementById('pr-driver').value, address: '127.0.0.1:9100' } });
        setToast('Printer berhasil disimpan.');
        loadView('backoffice');
      } catch (e) { setBanner(friendlyError(e.message)); }
    };
  }
}

async function loadView(view) {
  state.view = view;
  updateChrome();
  setBanner('');
  const root = document.getElementById('view-root');
  root.innerHTML = `<div class="empty">Memuat data aktual dari Local Hub…</div>`;

  try {
    if (view === 'catalog') return await renderCatalogView(root);
    if (view === 'backoffice') return await renderBackOfficeView(root);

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
            <div class="grid"><div><label for="f-tax">Pajak (basis poin)</label><input id="f-tax" type="number" min="0" max="10000" required value="${fin.draft?.taxBps ?? ''}" /></div><div><label for="f-svc">Layanan (basis poin)</label><input id="f-svc" type="number" min="0" max="10000" required value="${fin.draft?.serviceBps ?? ''}" /></div></div>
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
          const tax = document.getElementById('f-tax');
          const service = document.getElementById('f-svc');
          if (!tax.reportValidity() || !service.reportValidity()) return;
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
      const [cat, meta, tables] = await Promise.all([
        api('/hub/scoped/catalog'),
        api('/hub/scoped/catalog/meta'),
        api('/hub/scoped/tables'),
      ]);
      const c = cat.catalog;
      const items = c.items.filter(i => i.active && (state.activeCat === 'all' || i.categoryId === state.activeCat));
      const cartTotal = state.cart.reduce((s, l) => s + l.unitTotal * l.qty, 0);
      const picking = state.pickingItemId ? c.items.find(i => i.id === state.pickingItemId) : null;
      const pickVars = picking ? c.variants.filter(v => v.itemId === picking.id && v.active) : [];
      const pickGroups = picking ? c.groups.filter(g => picking.groupIds.includes(g.id) && g.active) : [];

      root.innerHTML = `
        <div class="dapur-hero">
          <div><p class="eyebrow">DAPUR BY TAVORA</p><h1>Makan enak,<br>pilih sesukamu<span>.</span></h1><p class="hero-copy">Katalog menu aktual dengan foto, varian, dan modifier langsung dari Local Hub.</p></div>
          <img src="/assets/menu/rice.webp" alt="Hidangan unggulan" />
        </div>
        <div class="cat-tabs">
          <button class="cat-pill" data-cat="all" aria-pressed="${state.activeCat === 'all'}">Semua (${c.items.filter(i => i.active).length})</button>
          ${c.categories.filter(x => x.active).map(x => `<button class="cat-pill" data-cat="${esc(x.id)}" aria-pressed="${state.activeCat === x.id}">${esc(x.name)}</button>`).join('')}
        </div>
        ${picking ? `<div class="picker-card">
          <div class="row row-plain"><strong>Atur Varian &amp; Modifier: ${esc(picking.name)}</strong><button id="btn-close-pick" class="btn secondary btn-xs">Tutup</button></div>
          ${pickVars.length ? `<div><label for="pick-var">Pilih Varian</label><select id="pick-var"><option value="">Standar (${formatIdr(picking.price)})</option>${pickVars.map(v => `<option value="${esc(v.id)}">${esc(v.name)} (${formatIdr(v.price)})</option>`).join('')}</select></div>` : ''}
          ${pickGroups.map(g => {
            const opts = c.options.filter(o => o.groupId === g.id && o.active);
            return `<div><strong>${esc(g.name)}</strong> <small>(${g.min > 0 ? `Wajib min ${g.min}` : 'Opsional'}, maks ${g.max})</small>
              <div class="check-grid">${opts.map(o => `<label class="check-chip"><input type="checkbox" class="pick-opt" data-grp="${esc(g.id)}" value="${esc(o.id)}" ${g.defaultOptionIds.includes(o.id) ? 'checked' : ''} /> ${esc(o.name)} (+${formatIdr(o.price)})</label>`).join('')}</div>
            </div>`;
          }).join('')}
          <button id="btn-confirm-pick" class="btn">Tambahkan ke Keranjang</button>
        </div>` : ''}
        <div class="split-2">
          <div>
            ${items.length ? `<div class="menu-grid">${items.map(i => {
              const im = meta[i.id] || {};
              const hasOpts = c.variants.some(v => v.itemId === i.id && v.active) || i.groupIds.length > 0;
              return `<article class="food-card">
                <div class="food-stage ${i.categoryId === 'drinks' ? 'drink' : ''}"><img src="${placeholderForItem(i)}" ${im.imageKey ? `data-media-key="${esc(im.imageKey)}"` : ''} alt="${esc(i.name)}" /></div>
                <h3>${esc(i.name)}</h3>
                ${im.description ? `<p class="desc-txt">${esc(im.description)}</p>` : ''}
                ${hasOpts ? '<small>Tersedia pilihan varian / modifier</small>' : ''}
                <div class="food-foot"><span class="food-price">${formatIdr(i.price)}</span><button class="btn-plus" data-add="${esc(i.id)}" aria-label="Tambah ${esc(i.name)}">+</button></div>
              </article>`;
            }).join('')}</div>` : `<div class="empty">Katalog menu masih kosong. Tambahkan menu di halaman <strong>Menu &amp; Harga</strong>.</div>`}
          </div>
          <aside class="panel"><h2>Keranjang Pesanan (${state.cart.reduce((s, l) => s + l.qty, 0)} item)</h2>
            ${state.cart.length ? state.cart.map((l, idx) => `<div class="row"><div><span>${esc(l.qty)}× ${esc(l.label)}</span></div><strong>${formatIdr(l.unitTotal * l.qty)} <button class="btn secondary btn-xs" data-rm="${idx}">×</button></strong></div>`).join('') : '<div class="empty">Pilih hidangan di sebelah kiri.</div>'}
            <label for="c-table" class="mt-10">Pilih Meja</label>
            <select id="c-table"><option value="">Bawa Pulang (Takeaway)</option>${tables.map(t => `<option value="${esc(t.id)}">${esc(t.name)} (${t.capacity} kursi · ${esc(t.status)})</option>`).join('')}</select>
            <div class="row"><span>Subtotal Estimasi</span><strong>${formatIdr(cartTotal)}</strong></div>
            <button id="btn-submit-cart" class="btn w-full" ${state.cart.length ? '' : 'disabled'}>Buat Pesanan Sekarang</button>
          </aside>
        </div>`;

      await hydrateMediaImages(root);
      root.querySelectorAll('[data-cat]').forEach(b => { b.onclick = () => { state.activeCat = b.dataset.cat; loadView('customer'); }; });
      root.querySelectorAll('[data-add]').forEach(b => {
        b.onclick = () => {
          const item = c.items.find(x => x.id === b.dataset.add);
          if (!item) return;
          const hasOpts = c.variants.some(v => v.itemId === item.id && v.active) || item.groupIds.length > 0;
          if (hasOpts) { state.pickingItemId = item.id; loadView('customer'); return; }
          const ex = state.cart.find(x => x.itemId === item.id && !x.variantId && x.optionIds.length === 0);
          if (ex) ex.qty += 1;
          else state.cart.push({ itemId: item.id, label: item.name, variantId: undefined, optionIds: [], unitTotal: item.price, qty: 1 });
          loadView('customer');
        };
      });
      const closePick = document.getElementById('btn-close-pick');
      if (closePick) closePick.onclick = () => { state.pickingItemId = null; loadView('customer'); };
      const confPick = document.getElementById('btn-confirm-pick');
      if (confPick && picking) confPick.onclick = () => {
        const varId = document.getElementById('pick-var')?.value || undefined;
        const chosenVar = varId ? pickVars.find(v => v.id === varId) : null;
        const optionIds = [...root.querySelectorAll('.pick-opt:checked')].map(el => el.value);
        const chosenOpts = c.options.filter(o => optionIds.includes(o.id));
        const unitTotal = (chosenVar ? chosenVar.price : picking.price) + chosenOpts.reduce((s, o) => s + o.price, 0);
        const suffix = [chosenVar?.name, ...chosenOpts.map(o => o.name)].filter(Boolean).join(', ');
        state.cart.push({ itemId: picking.id, label: suffix ? `${picking.name} (${suffix})` : picking.name, variantId: varId, optionIds, unitTotal, qty: 1 });
        state.pickingItemId = null;
        loadView('customer');
      };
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
              items: state.cart.map(l => ({
                itemId: l.itemId,
                qty: l.qty,
                ...(l.variantId ? { variantId: l.variantId } : {}),
                ...(l.optionIds.length ? { optionIds: l.optionIds } : {}),
              })),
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
                <div class="actions">
                  <input class="cash-in" type="number" min="0" data-cash-for="${esc(o.id)}" value="${o.grand_total_idr}" aria-label="Kas diterima untuk ${esc(o.order_code)}" />
                  <button class="btn" data-pay="${esc(o.id)}" data-due="${o.grand_total_idr}">Bayar Tunai</button>
                </div>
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
      root.querySelectorAll('[data-pay]').forEach(b => {
        b.onclick = async () => {
          try {
            const cashInput = root.querySelector(`input[data-cash-for="${b.dataset.pay}"]`);
            const amountIdr = cashInput ? Number(cashInput.value) : Number(b.dataset.due);
            const r = await api(`/hub/scoped/orders/${b.dataset.pay}/pay`, { method: 'POST', body: { commandId: cmdId('pay'), tenders: [{ method: 'CASH', amountIdr }] } });
            state.selectedReceipt = r.receipt;
            setToast(`Pembayaran lunas · Struk ${r.receipt.receiptNumber} · Kembali ${formatIdr(r.receipt.snapshot.changeIdr)}.`);
            loadView('cashier');
          } catch (e) { setBanner(friendlyError(e.message)); }
        };
      });
      root.querySelectorAll('[data-rcp]').forEach(b => { b.onclick = async () => { try { state.selectedReceipt = await api(`/hub/scoped/receipts/${b.dataset.rcp}`); loadView('cashier'); } catch (e) { setBanner(friendlyError(e.message)); } }; });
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
