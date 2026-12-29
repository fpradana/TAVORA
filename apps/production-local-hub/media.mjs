// Phase B/C: Durable SQLite BLOB Image Studio, catalog item metadata, and outlet branding.
// Reuses rc114/app/scripts/image-studio.py when Pillow/rembg is available, and accepts validated
// local browser-canvas WebP cutouts when Python/Pillow is not installed on Windows hosts.
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { AuthError } from './auth.mjs';

const exec = promisify(execFile);
const rc114Root = fileURLToPath(new URL('../../rc114/app/', import.meta.url));
const maxBytes = 8 * 1024 * 1024;
const maxQuotaBytes = 128 * 1024 * 1024;
const maxAssets = 100;

export const mediaKeyPattern = /^(original|upload)-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const mediaSchema = `
CREATE TABLE IF NOT EXISTS hub_product_images (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, id TEXT NOT NULL,
 original BLOB NOT NULL, photo BLOB NOT NULL, cutout BLOB,
 method TEXT NOT NULL, content_type TEXT NOT NULL DEFAULT 'image/webp',
 created_by TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS hub_catalog_item_meta (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, item_id TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '', image_key TEXT, original_image_key TEXT,
 updated_at_ms INTEGER NOT NULL CHECK(updated_at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,item_id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE IF NOT EXISTS hub_outlet_branding (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 logo_key TEXT, tagline TEXT NOT NULL DEFAULT '',
 receipt_header TEXT NOT NULL DEFAULT '', receipt_footer TEXT NOT NULL DEFAULT '',
 updated_at_ms INTEGER NOT NULL CHECK(updated_at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
`;

const require = (cond, code, status = 400) => { if (!cond) throw new AuthError(code, status); };
const manager = s => require(!s.deviceId && ['OWN', 'MGR'].includes(s.role), 'FORBIDDEN', 403);
const reader = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('pos') || s.capabilities.includes('waiter') || s.capabilities.includes('kds'), 'FORBIDDEN', 403);

export function detectImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16 || buf.length > maxBytes) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

function decodeBase64Image(raw) {
  require(typeof raw === 'string' && raw.length > 0 && raw.length <= Math.ceil(maxBytes * 4 / 3) + 16, 'INVALID_IMAGE');
  const clean = raw.replace(/^data:image\/[a-z+]+;base64,/i, '');
  require(/^[A-Za-z0-9+/]+={0,2}$/.test(clean) && clean.length % 4 === 0, 'INVALID_IMAGE');
  const buf = Buffer.from(clean, 'base64');
  const type = detectImageType(buf);
  require(Boolean(type), 'INVALID_IMAGE');
  return { buf, type };
}

function pythonBin() {
  return process.env.TAVORA_IMAGE_PYTHON
    || [join(rc114Root, '.image-studio', 'Scripts', 'python.exe'), join(rc114Root, '.image-studio', 'bin', 'python')].find(existsSync)
    || (process.platform === 'win32' ? 'python' : 'python3');
}

function workerEnv() {
  const modelDir = join(rc114Root, '.image-studio', 'models');
  const env = { ...process.env, U2NET_HOME: modelDir, REMBG_HOME: modelDir, OMP_NUM_THREADS: '2' };
  delete env.MODEL_CHECKSUM_DISABLED;
  return env;
}

async function probePythonEngine() {
  try {
    const res = await exec(pythonBin(), [join(rc114Root, 'scripts', 'image-studio.py'), '--probe'], {
      env: workerEnv(), timeout: 6000, maxBuffer: 8192, windowsHide: true,
    });
    return JSON.parse(res.stdout);
  } catch {
    return { raster: false, ai: 'UNAVAILABLE', browserCanvasSupported: true };
  }
}

async function runPythonStudio(mode, originalBuf, framing) {
  const dir = mkdtempSync(join(tmpdir(), 'tavora-hub-img-'));
  try {
    const input = join(dir, 'input');
    writeFileSync(input, originalBuf, { mode: 0o600 });
    const res = await exec(pythonBin(), [join(rc114Root, 'scripts', 'image-studio.py'), mode, input, dir, JSON.stringify(framing)], {
      env: workerEnv(), timeout: 90000, maxBuffer: 65536, windowsHide: true,
    });
    const info = JSON.parse(res.stdout);
    const photo = readFileSync(join(dir, 'original.webp'));
    const cutout = info.cutout ? readFileSync(join(dir, 'cutout.webp')) : null;
    require(detectImageType(photo) === 'image/webp', 'IMAGE_PROCESSING_FAILED', 422);
    if (cutout) require(detectImageType(cutout) === 'image/webp', 'IMAGE_PROCESSING_FAILED', 422);
    return { photo, cutout, method: info.method, contentType: 'image/webp' };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function createMedia(now, audit) {
  async function usage(q, s) {
    const row = await q.get(
      'SELECT COUNT(*) AS n, COALESCE(SUM(length(original)+length(photo)+COALESCE(length(cutout),0)),0) AS bytes FROM hub_product_images WHERE tenant_id=? AND outlet_id=?',
      s.tenantId, s.outletId,
    );
    return { count: Number(row.n), bytes: Number(row.bytes), maxCount: maxAssets, maxBytes: maxQuotaBytes };
  }

  return {
    async listMedia(q, s) {
      manager(s);
      const rows = await q.all(
        'SELECT id, method, content_type, cutout IS NOT NULL AS has_cutout, at_ms FROM hub_product_images WHERE tenant_id=? AND outlet_id=? ORDER BY at_ms DESC LIMIT 100',
        s.tenantId, s.outletId,
      );
      const engine = await probePythonEngine();
      return {
        engine: { ...engine, browserCanvasSupported: true },
        usage: await usage(q, s),
        assets: rows.map(r => ({
          id: r.id,
          originalKey: `original-${r.id}`,
          cutoutKey: r.has_cutout ? `upload-${r.id}` : null,
          method: r.method,
          contentType: r.content_type,
          createdAt: r.at_ms,
        })),
      };
    },

    async uploadImage(q, s, body) {
      manager(s);
      require(body && typeof body === 'object' && !Array.isArray(body), 'INVALID_IMAGE');
      const mode = body.mode || 'original';
      require(['original', 'flat', 'ai', 'logo'].includes(mode), 'INVALID_IMAGE');
      const framing = body.framing ?? { scale: 90, x: 0, y: 0, shadow: false };
      require(
        framing && typeof framing === 'object'
        && Number.isInteger(framing.scale) && framing.scale >= 50 && framing.scale <= 90
        && Number.isInteger(framing.x) && Math.abs(framing.x) <= 30
        && Number.isInteger(framing.y) && Math.abs(framing.y) <= 30
        && typeof framing.shadow === 'boolean',
        'INVALID_FRAMING',
      );

      let originalBuf;
      let originalType;
      if (body.sourceKey !== undefined) {
        require(typeof body.sourceKey === 'string' && mediaKeyPattern.test(body.sourceKey) && body.sourceKey.startsWith('original-'), 'INVALID_IMAGE');
        const row = await q.get('SELECT original, content_type FROM hub_product_images WHERE tenant_id=? AND outlet_id=? AND id=?', s.tenantId, s.outletId, body.sourceKey.slice(9));
        require(row, 'IMAGE_NOT_FOUND', 404);
        originalBuf = Buffer.from(row.original);
        originalType = detectImageType(originalBuf) || row.content_type;
      } else {
        const decoded = decodeBase64Image(body.base64);
        originalBuf = decoded.buf;
        originalType = decoded.type;
      }

      const before = await usage(q, s);
      require(before.count < maxAssets && before.bytes + originalBuf.length <= maxQuotaBytes, 'IMAGE_STORAGE_LIMIT', 409);

      let photoBuf;
      let cutoutBuf = null;
      let method = mode;
      let contentType = 'image/webp';

      // Prefer local Python/Pillow (+ optional local rembg) when installed; otherwise accept validated local browser-canvas WebP or validated original.
      let pyDone = false;
      if (!body.photoBase64 && !body.cutoutBase64) {
        try {
          const out = await runPythonStudio(mode, originalBuf, framing);
          photoBuf = out.photo;
          cutoutBuf = out.cutout;
          method = out.method;
          contentType = out.contentType;
          pyDone = true;
        } catch (err) {
          if (mode === 'ai') {
            const code = String(err.stderr ?? err.message ?? '').trim().split('\n').at(-1);
            throw new AuthError(code || 'AI_MODEL_NOT_READY', 422);
          }
          // Fall back gracefully when Python/Pillow is unavailable on clean Windows hosts.
        }
      }

      if (!pyDone) {
        if (body.photoBase64) {
          const p = decodeBase64Image(body.photoBase64);
          photoBuf = p.buf;
          contentType = p.type;
        } else {
          photoBuf = originalBuf;
          contentType = originalType;
        }
        if (body.cutoutBase64) {
          const c = decodeBase64Image(body.cutoutBase64);
          cutoutBuf = c.buf;
          method = mode === 'flat' ? 'flat-canvas' : mode;
        } else if (mode === 'original' || mode === 'logo') {
          method = mode;
        }
      }

      const afterBytes = before.bytes + originalBuf.length + photoBuf.length + (cutoutBuf?.length ?? 0);
      require(afterBytes <= maxQuotaBytes, 'IMAGE_STORAGE_LIMIT', 409);

      const id = randomUUID();
      const at = now();
      await q.run(
        'INSERT INTO hub_product_images(tenant_id,outlet_id,id,original,photo,cutout,method,content_type,created_by,at_ms) VALUES(?,?,?,?,?,?,?,?,?,?)',
        s.tenantId, s.outletId, id, originalBuf, photoBuf, cutoutBuf, method, contentType, s.userId, at,
      );
      await audit(q, s, 'MEDIA_ASSET_UPLOADED', `${id}:${method}`);
      return {
        id,
        originalKey: `original-${id}`,
        cutoutKey: cutoutBuf ? `upload-${id}` : null,
        method,
        contentType,
        usage: await usage(q, s),
      };
    },

    async readImage(q, s, key) {
      reader(s);
      require(typeof key === 'string' && mediaKeyPattern.test(key), 'INVALID_IMAGE_KEY');
      const [kind, ...rest] = key.split('-');
      const id = rest.join('-');
      const row = await q.get(
        'SELECT photo, cutout, content_type FROM hub_product_images WHERE tenant_id=? AND outlet_id=? AND id=?',
        s.tenantId, s.outletId, id,
      );
      require(row, 'IMAGE_NOT_FOUND', 404);
      const raw = kind === 'original' ? row.photo : row.cutout;
      require(raw, 'IMAGE_NOT_FOUND', 404);
      const bytes = Buffer.from(raw);
      const type = detectImageType(bytes) || row.content_type || 'image/webp';
      return { bytes, contentType: type };
    },

    async deleteImage(q, s, id) {
      manager(s);
      require(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id), 'INVALID_IMAGE_KEY');
      const r = await q.run('DELETE FROM hub_product_images WHERE tenant_id=? AND outlet_id=? AND id=?', s.tenantId, s.outletId, id);
      require(r.changes === 1, 'IMAGE_NOT_FOUND', 404);
      await q.run(
        'UPDATE hub_catalog_item_meta SET image_key=NULL WHERE tenant_id=? AND outlet_id=? AND (image_key=? OR image_key=?)',
        s.tenantId, s.outletId, `original-${id}`, `upload-${id}`,
      );
      await audit(q, s, 'MEDIA_ASSET_DELETED', id);
      return { deleted: id, usage: await usage(q, s) };
    },

    async listItemMeta(q, s) {
      reader(s);
      const rows = await q.all(
        'SELECT item_id, description, image_key, original_image_key, updated_at_ms FROM hub_catalog_item_meta WHERE tenant_id=? AND outlet_id=?',
        s.tenantId, s.outletId,
      );
      return Object.fromEntries(rows.map(r => [r.item_id, {
        description: r.description,
        imageKey: r.image_key,
        originalImageKey: r.original_image_key,
        updatedAt: r.updated_at_ms,
      }]));
    },

    async saveItemMeta(q, s, body) {
      manager(s);
      require(body && typeof body === 'object' && typeof body.itemId === 'string' && body.itemId.trim().length > 0 && body.itemId.length <= 100, 'INVALID_FIELDS');
      const description = typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';
      const imageKey = body.imageKey ? String(body.imageKey) : null;
      const originalImageKey = body.originalImageKey ? String(body.originalImageKey) : null;
      if (imageKey) require(mediaKeyPattern.test(imageKey), 'INVALID_IMAGE_KEY');
      if (originalImageKey) require(mediaKeyPattern.test(originalImageKey), 'INVALID_IMAGE_KEY');
      const at = now();
      await q.run(
        `INSERT INTO hub_catalog_item_meta(tenant_id,outlet_id,item_id,description,image_key,original_image_key,updated_at_ms)
         VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(tenant_id,outlet_id,item_id) DO UPDATE SET
           description=excluded.description, image_key=excluded.image_key, original_image_key=excluded.original_image_key, updated_at_ms=excluded.updated_at_ms`,
        s.tenantId, s.outletId, body.itemId.trim(), description, imageKey, originalImageKey, at,
      );
      await audit(q, s, 'CATALOG_ITEM_META_UPDATED', body.itemId.trim());
      return { itemId: body.itemId.trim(), description, imageKey, originalImageKey, updatedAt: at };
    },

    async readBranding(q, s) {
      reader(s);
      const row = await q.get(
        'SELECT logo_key, tagline, receipt_header, receipt_footer, updated_at_ms FROM hub_outlet_branding WHERE tenant_id=? AND outlet_id=?',
        s.tenantId, s.outletId,
      );
      return row ? {
        logoKey: row.logo_key,
        tagline: row.tagline,
        receiptHeader: row.receipt_header,
        receiptFooter: row.receipt_footer,
        updatedAt: row.updated_at_ms,
      } : { logoKey: null, tagline: '', receiptHeader: '', receiptFooter: 'Terima kasih telah berkunjung.', updatedAt: null };
    },

    async saveBranding(q, s, body) {
      manager(s);
      require(body && typeof body === 'object', 'INVALID_FIELDS');
      const logoKey = body.logoKey ? String(body.logoKey) : null;
      if (logoKey) require(mediaKeyPattern.test(logoKey), 'INVALID_IMAGE_KEY');
      const tagline = typeof body.tagline === 'string' ? body.tagline.trim().slice(0, 140) : '';
      const receiptHeader = typeof body.receiptHeader === 'string' ? body.receiptHeader.trim().slice(0, 240) : '';
      const receiptFooter = typeof body.receiptFooter === 'string' ? body.receiptFooter.trim().slice(0, 240) : '';
      const at = now();
      await q.run(
        `INSERT INTO hub_outlet_branding(tenant_id,outlet_id,logo_key,tagline,receipt_header,receipt_footer,updated_at_ms)
         VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(tenant_id,outlet_id) DO UPDATE SET
           logo_key=excluded.logo_key, tagline=excluded.tagline, receipt_header=excluded.receipt_header, receipt_footer=excluded.receipt_footer, updated_at_ms=excluded.updated_at_ms`,
        s.tenantId, s.outletId, logoKey, tagline, receiptHeader, receiptFooter, at,
      );
      await audit(q, s, 'OUTLET_BRANDING_UPDATED', s.outletId);
      return { logoKey, tagline, receiptHeader, receiptFooter, updatedAt: at };
    },
  };
}
