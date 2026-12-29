// Phase B: Pure local browser Image Studio processor (zero network, zero paid API).
// Implements exact framing (768x768, scale 50..90, x/y -30..30, soft shadow) and
// conservative border flood-fill background removal matching rc114/app/scripts/image-studio.py.

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

function loadImageBitmap(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('INVALID_IMAGE')); };
    img.src = url;
  });
}

function removeFlatBackground(imageData) {
  const { width: w, height: h, data } = imageData;
  const px = (x, y) => {
    const i = (y * w + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };
  const corners = [px(0, 0), px(w - 1, 0), px(0, h - 1), px(w - 1, h - 1)];
  const bg = [0, 1, 2].map(c => corners.map(p => p[c]).sort((a, b) => a - b)[1]);
  const maxCornerDiff = Math.max(...corners.map(p => Math.max(Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2]))));
  if (maxCornerDiff > 36) return { ok: false, reason: 'FLAT_BACKGROUND_UNSUITABLE' };

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (x, y) => {
    const idx = y * w + x;
    if (!visited[idx]) { visited[idx] = 1; queue[tail++] = idx; }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }

  let cleared = 0;
  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    const diff = Math.max(Math.abs(data[p] - bg[0]), Math.abs(data[p + 1] - bg[1]), Math.abs(data[p + 2] - bg[2]));
    if (diff > 30) continue;
    data[p + 3] = 0;
    cleared++;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }
  if (cleared === 0 || cleared > w * h * 0.98) return { ok: false, reason: 'EMPTY_SUBJECT' };
  return { ok: true };
}

function renderFramedCanvas(srcCanvas, { scale = 90, x = 0, y = 0, shadow = false }, isCutout) {
  const size = 768;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d');
  const target = isCutout ? Math.round(size * (scale / 100)) : size;
  const ratio = Math.min(target / srcCanvas.width, target / srcCanvas.height);
  const dw = Math.max(1, Math.round(srcCanvas.width * ratio));
  const dh = Math.max(1, Math.round(srcCanvas.height * ratio));
  let dx = Math.round((size - dw) / 2);
  let dy = Math.round((size - dh) / 2);
  if (isCutout) {
    dx += Math.round(((size - dw) * x) / 60);
    dy += Math.round(((size - dh) * y) / 60);
  }
  if (isCutout && shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(srcCanvas, dx, dy, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(srcCanvas, dx, dy, dw, dh);
  }
  return out;
}

export async function processImageLocally(file, { mode = 'original', framing = { scale: 90, x: 0, y: 0, shadow: false } } = {}) {
  const img = await loadImageBitmap(file);
  if (img.naturalWidth < 32 || img.naturalHeight < 32) throw new Error('INVALID_IMAGE');

  // Step 1: Normalize to <=768px working canvas
  const maxDim = mode === 'logo' ? 512 : 768;
  const scale0 = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale0));
  const h = Math.max(1, Math.round(img.naturalHeight * scale0));
  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d');
  wctx.drawImage(img, 0, 0, w, h);

  const photoCanvas = mode === 'logo' ? work : renderFramedCanvas(work, framing, false);
  const photoDataUrl = photoCanvas.toDataURL('image/webp', 0.88);
  const photoBase64 = photoDataUrl.slice(photoDataUrl.indexOf(',') + 1);

  let cutoutBase64 = null;
  let previewUrl = photoDataUrl;
  let bgWarning = '';

  if (mode === 'flat') {
    const idata = wctx.getImageData(0, 0, w, h);
    const res = removeFlatBackground(idata);
    if (res.ok) {
      wctx.putImageData(idata, 0, 0);
      const cutCanvas = renderFramedCanvas(work, framing, true);
      const cutDataUrl = cutCanvas.toDataURL('image/webp', 0.88);
      cutoutBase64 = cutDataUrl.slice(cutDataUrl.indexOf(',') + 1);
      previewUrl = cutDataUrl;
    } else {
      bgWarning = res.reason === 'FLAT_BACKGROUND_UNSUITABLE'
        ? 'Latar belakang foto terlalu bervariasi untuk hapus latar flat; menggunakan foto terbingkai.'
        : 'Subjek tidak terdeteksi jelas; menggunakan foto terbingkai.';
    }
  }

  const originalBase64 = await fileToBase64(file);
  return { originalBase64, photoBase64, cutoutBase64, previewUrl, bgWarning };
}
