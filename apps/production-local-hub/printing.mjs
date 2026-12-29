// Execution E: Durable receipt & kitchen print queues, hardware abstraction, cash drawer authorization.
import { randomUUID } from 'node:crypto';
import { AuthError, digest } from './auth.mjs';

const require = (ok, code, status = 400) => { if (!ok) throw new AuthError(code, status); };
const scope = s => [s.tenantId, s.outletId];
const canManage = s => require(!s.deviceId && ['OWN', 'MGR'].includes(s.role), 'FORBIDDEN', 403);
const canPrint = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('pos') || s.capabilities.includes('kitchen') || s.capabilities.includes('waiter'), 'FORBIDDEN', 403);
const canDrawer = s => require(['OWN', 'MGR'].includes(s.role) || s.capabilities.includes('pos'), 'FORBIDDEN', 403);
const text = (v, max) => {
  require(typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\x00-\x1f\x7f]/.test(v), 'INVALID_TEXT');
  return v.trim();
};

export const printingSchema = `
CREATE TABLE hub_printers (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, id TEXT NOT NULL,
 name TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('RECEIPT','KITCHEN')),
 station TEXT, adapter TEXT NOT NULL CHECK(adapter IN ('SIMULATED','ESC_POS_TCP','ESC_POS_USB')),
 endpoint TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE hub_print_jobs (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, printer_id TEXT NOT NULL,
 command_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('RECEIPT','KITCHEN_TICKET','REPRINT','CASH_DRAWER')),
 ref_id TEXT NOT NULL, payload_hash TEXT NOT NULL, payload_json TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('QUEUED','DELIVERED','UNCERTAIN','FAILED')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
 max_attempts INTEGER NOT NULL DEFAULT 3 CHECK(max_attempts>0),
 last_error TEXT, created_by TEXT NOT NULL,
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 updated_at_ms INTEGER NOT NULL CHECK(updated_at_ms>=0),
 UNIQUE(tenant_id,outlet_id,command_id),
 FOREIGN KEY(tenant_id,outlet_id,printer_id) REFERENCES hub_printers(tenant_id,outlet_id,id)
);
`;

export function createSimulatedPrinterAdapter(behavior = () => ({ outcome: 'DELIVERED' })) {
  const delivered = [];
  return {
    delivered,
    async send(printer, job) {
      const res = await behavior(printer, job);
      if (res.outcome === 'DELIVERED') delivered.push({ printerId: printer.id, jobId: job.id, kind: job.kind });
      return res;
    },
    async diagnose(printer) {
      return { printerId: printer.id, adapter: printer.adapter, hardwareVerified: false, simulatedStatus: 'READY' };
    },
  };
}

export function createPrinting(now, audit, adapter = createSimulatedPrinterAdapter()) {
  return {
    async savePrinter(q, s, input) {
      canManage(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const id = text(input.id, 64);
      const name = text(input.name, 100);
      require(['RECEIPT', 'KITCHEN'].includes(input.kind), 'INVALID_PRINTER_KIND');
      require(['SIMULATED', 'ESC_POS_TCP', 'ESC_POS_USB'].includes(input.adapter), 'INVALID_PRINTER_ADAPTER');
      const station = input.kind === 'KITCHEN' ? text(input.station ?? 'KITCHEN', 32) : null;
      const endpoint = text(input.endpoint, 200);
      await q.run(
        `INSERT INTO hub_printers VALUES(?,?,?,?,?,?,?,?,1,?)
         ON CONFLICT(tenant_id,outlet_id,id) DO UPDATE SET name=excluded.name,kind=excluded.kind,station=excluded.station,adapter=excluded.adapter,endpoint=excluded.endpoint`,
        ...scope(s), id, name, input.kind, station, input.adapter, endpoint, now(),
      );
      await audit(q, s, 'PRINTER_CONFIGURED', `${s.outletId}:${id}`);
      return { id, name, kind: input.kind, station, adapter: input.adapter, endpoint, active: true };
    },

    async listPrinters(q, s) {
      canPrint(s);
      return q.all('SELECT id,name,kind,station,adapter,endpoint,active FROM hub_printers WHERE tenant_id=? AND outlet_id=? ORDER BY id', ...scope(s));
    },

    async diagnosePrinter(q, s, printerId) {
      canManage(s);
      const printer = await q.get('SELECT * FROM hub_printers WHERE tenant_id=? AND outlet_id=? AND id=?', ...scope(s), printerId);
      require(printer, 'NOT_FOUND', 404);
      const diag = await adapter.diagnose(printer);
      await audit(q, s, 'PRINTER_DIAGNOSED', printerId);
      return diag;
    },

    async queueJob(q, s, input) {
      canPrint(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const commandId = text(input.commandId, 128);
      const existing = await q.get(
        'SELECT * FROM hub_print_jobs WHERE tenant_id=? AND outlet_id=? AND command_id=?',
        ...scope(s), commandId,
      );
      if (existing) {
        return { jobId: existing.id, status: existing.status, deduplicated: true, attempts: existing.attempts };
      }

      const printerId = text(input.printerId, 64);
      const printer = await q.get('SELECT * FROM hub_printers WHERE tenant_id=? AND outlet_id=? AND id=? AND active=1', ...scope(s), printerId);
      require(printer, 'PRINTER_NOT_FOUND', 404);
      require(['RECEIPT', 'KITCHEN_TICKET'].includes(input.kind), 'INVALID_PRINT_KIND');
      const refId = text(input.refId, 64);

      let payload;
      if (input.kind === 'RECEIPT') {
        require(printer.kind === 'RECEIPT', 'PRINTER_KIND_MISMATCH', 400);
        const rec = await q.get('SELECT * FROM hub_receipts WHERE tenant_id=? AND outlet_id=? AND order_id=?', ...scope(s), refId);
        require(rec, 'RECEIPT_NOT_FOUND', 404);
        payload = JSON.parse(rec.snapshot_json);
      } else {
        require(printer.kind === 'KITCHEN', 'PRINTER_KIND_MISMATCH', 400);
        const ticket = await q.get('SELECT * FROM hub_kitchen_tickets WHERE tenant_id=? AND outlet_id=? AND id=?', ...scope(s), refId);
        require(ticket, 'TICKET_NOT_FOUND', 404);
        if (printer.station) require(printer.station === ticket.station, 'PRINTER_STATION_MISMATCH', 400);
        const items = await q.all('SELECT item_id,name,qty FROM hub_order_items WHERE ticket_id=?', ticket.id);
        payload = { ticketId: ticket.id, orderId: ticket.order_id, station: ticket.station, items };
      }

      const id = randomUUID();
      const at = now();
      const payloadJson = JSON.stringify(payload);
      await q.run(
        "INSERT INTO hub_print_jobs VALUES(?,?,?,?,?,?,?,?,?,'QUEUED',0,3,NULL,?,?,?)",
        id, ...scope(s), printerId, commandId, input.kind, refId, digest(payloadJson), payloadJson, s.userId, at, at,
      );
      await audit(q, s, 'PRINT_JOB_QUEUED', `${input.kind}:${id}`);
      return { jobId: id, printerId, kind: input.kind, refId, status: 'QUEUED', deduplicated: false };
    },

    async listJobs(q, s, { status = null, printerId = null } = {}) {
      canPrint(s);
      let sql = 'SELECT id,printer_id,command_id,kind,ref_id,status,attempts,max_attempts,last_error,created_at_ms,updated_at_ms FROM hub_print_jobs WHERE tenant_id=? AND outlet_id=?';
      const args = [...scope(s)];
      if (status) { sql += ' AND status=?'; args.push(status); }
      if (printerId) { sql += ' AND printer_id=?'; args.push(printerId); }
      sql += ' ORDER BY created_at_ms ASC';
      return q.all(sql, ...args);
    },

    async dispatchJob(q, s, jobId) {
      canPrint(s);
      const job = await q.get('SELECT * FROM hub_print_jobs WHERE id=? AND tenant_id=? AND outlet_id=?', jobId, ...scope(s));
      require(job, 'NOT_FOUND', 404);
      require(job.status !== 'DELIVERED', 'PRINT_ALREADY_DELIVERED', 409);
      require(job.attempts < job.max_attempts, 'PRINT_RETRY_EXHAUSTED', 409);
      const printer = await q.get('SELECT * FROM hub_printers WHERE tenant_id=? AND outlet_id=? AND id=?', ...scope(s), job.printer_id);
      require(printer, 'PRINTER_NOT_FOUND', 404);

      const res = await adapter.send(printer, { id: job.id, kind: job.kind, payload: JSON.parse(job.payload_json) });
      const nextAttempts = job.attempts + 1;
      const at = now();
      const nextStatus = res.outcome === 'DELIVERED' ? 'DELIVERED' : res.outcome === 'UNCERTAIN' ? 'UNCERTAIN' : 'FAILED';
      const err = res.error ?? null;
      await q.run(
        'UPDATE hub_print_jobs SET status=?, attempts=?, last_error=?, updated_at_ms=? WHERE id=?',
        nextStatus, nextAttempts, err, at, jobId,
      );
      await audit(q, s, `PRINT_JOB_${nextStatus}`, `${jobId}:try=${nextAttempts}`);
      return { jobId, status: nextStatus, attempts: nextAttempts, lastError: err };
    },

    async authorizeReprint(q, s, originalJobId, input) {
      canDrawer(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const reason = text(input.reason, 200);
      const commandId = text(input.commandId, 128);
      const orig = await q.get('SELECT * FROM hub_print_jobs WHERE id=? AND tenant_id=? AND outlet_id=?', originalJobId, ...scope(s));
      require(orig, 'NOT_FOUND', 404);
      const existing = await q.get('SELECT * FROM hub_print_jobs WHERE tenant_id=? AND outlet_id=? AND command_id=?', ...scope(s), commandId);
      if (existing) return { jobId: existing.id, status: existing.status, deduplicated: true };

      const id = randomUUID();
      const at = now();
      const payload = { ...JSON.parse(orig.payload_json), reprintOf: orig.id, reprintReason: reason };
      const payloadJson = JSON.stringify(payload);
      await q.run(
        "INSERT INTO hub_print_jobs VALUES(?,?,?,?,?,'REPRINT',?,?,?,'QUEUED',0,3,NULL,?,?,?)",
        id, ...scope(s), orig.printer_id, commandId, orig.ref_id, digest(payloadJson), payloadJson, s.userId, at, at,
      );
      await audit(q, s, 'PRINT_REPRINT_AUTHORIZED', `${originalJobId}->${id}`);
      return { jobId: id, originalJobId, kind: 'REPRINT', status: 'QUEUED' };
    },

    async openCashDrawer(q, s, printerId, input) {
      canDrawer(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const reason = text(input.reason, 200);
      const printer = await q.get("SELECT * FROM hub_printers WHERE tenant_id=? AND outlet_id=? AND id=? AND kind='RECEIPT' AND active=1", ...scope(s), printerId);
      require(printer, 'PRINTER_NOT_FOUND', 404);
      if (!['OWN', 'MGR'].includes(s.role)) {
        const shift = await q.get("SELECT id FROM hub_shifts WHERE tenant_id=? AND outlet_id=? AND status='OPEN'", ...scope(s));
        require(shift, 'OPEN_SHIFT_REQUIRED', 409);
      }
      const id = randomUUID();
      const at = now();
      const payload = { action: 'OPEN_DRAWER', reason, actorId: s.userId, at };
      const payloadJson = JSON.stringify(payload);
      await q.run(
        "INSERT INTO hub_print_jobs VALUES(?,?,?,?,?,'CASH_DRAWER',?,?,?,'QUEUED',0,1,NULL,?,?,?)",
        id, ...scope(s), printerId, `drawer-${id}`, printerId, digest(payloadJson), payloadJson, s.userId, at, at,
      );
      const res = await adapter.send(printer, { id, kind: 'CASH_DRAWER', payload });
      const status = res.outcome === 'DELIVERED' ? 'DELIVERED' : res.outcome === 'UNCERTAIN' ? 'UNCERTAIN' : 'FAILED';
      await q.run('UPDATE hub_print_jobs SET status=?, attempts=1, last_error=?, updated_at_ms=? WHERE id=?', status, res.error ?? null, at, id);
      await audit(q, s, 'CASH_DRAWER_OPENED', `${printerId}:${status}`);
      return { jobId: id, printerId, status };
    },
  };
}
