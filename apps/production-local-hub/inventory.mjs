// Production Local Hub inventory ledger and authoritative Manager/Owner reporting.
import { randomUUID } from 'node:crypto';
import { AuthError } from './auth.mjs';

const require = (ok, code, status = 400) => { if (!ok) throw new AuthError(code, status); };
const manager = s => require(!s.deviceId && ['OWN', 'MGR'].includes(s.role), 'FORBIDDEN', 403);
const text = (v, max, empty = false) => {
  require(typeof v === 'string' && v.trim().length <= max && (empty || v.trim().length > 0) && !/[\x00-\x1f\x7f]/.test(v), 'INVALID_TEXT');
  return v.trim();
};
const safeInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  require(Number.isSafeInteger(v) && v >= min && v <= max, 'INVALID_NUMBER');
  return v;
};

export const inventorySchema = `
CREATE TABLE hub_ingredients (
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, id TEXT NOT NULL,
 name TEXT NOT NULL, unit TEXT NOT NULL, par_level INTEGER NOT NULL DEFAULT 0 CHECK(par_level>=0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created_at_ms INTEGER NOT NULL CHECK(created_at_ms>=0),
 PRIMARY KEY(tenant_id,outlet_id,id),
 FOREIGN KEY(tenant_id,outlet_id) REFERENCES outlets(tenant_id,id)
);
CREATE TABLE hub_recipes (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 target_kind TEXT NOT NULL CHECK(target_kind IN ('ITEM','OPTION')),
 target_id TEXT NOT NULL, ingredient_id TEXT NOT NULL,
 qty_per_unit INTEGER NOT NULL CHECK(qty_per_unit>0),
 FOREIGN KEY(tenant_id,outlet_id,ingredient_id) REFERENCES hub_ingredients(tenant_id,outlet_id,id),
 UNIQUE(tenant_id,outlet_id,target_kind,target_id,ingredient_id)
);
CREATE TABLE hub_stock_movements (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, ingredient_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('OPENING','PURCHASE_IN','SALE_DEDUCTION','REFUND_REVERSAL','WASTE','STOCK_COUNT_ADJUSTMENT','REVERSAL')),
 qty_delta INTEGER NOT NULL CHECK(qty_delta<>0),
 ref_type TEXT, ref_id TEXT, reason TEXT NOT NULL,
 actor_id TEXT NOT NULL, at_ms INTEGER NOT NULL CHECK(at_ms>=0),
 FOREIGN KEY(tenant_id,outlet_id,ingredient_id) REFERENCES hub_ingredients(tenant_id,outlet_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TRIGGER hub_stock_immutable_u BEFORE UPDATE ON hub_stock_movements BEGIN SELECT RAISE(ABORT,'STOCK_MOVEMENT_IMMUTABLE'); END;
CREATE TRIGGER hub_stock_immutable_d BEFORE DELETE ON hub_stock_movements BEGIN SELECT RAISE(ABORT,'STOCK_MOVEMENT_IMMUTABLE'); END;
`;

export async function ingredientBalance(q, tenantId, outletId, ingredientId) {
  const row = await q.get(
    'SELECT COALESCE(SUM(qty_delta),0) AS balance FROM hub_stock_movements WHERE tenant_id=? AND outlet_id=? AND ingredient_id=?',
    tenantId, outletId, ingredientId,
  );
  return Number(row?.balance ?? 0);
}

/**
 * Consume or reverse recipe + modifier ingredient stock for order items atomically.
 * Respects outlet stock_policy without activating an assumed production block policy.
 */
export async function applyOrderInventory(q, s, now, orderId, orderItems, direction = 'DEDUCT') {
  const sign = direction === 'DEDUCT' ? -1 : 1;
  const kind = direction === 'DEDUCT' ? 'SALE_DEDUCTION' : 'REFUND_REVERSAL';
  const outlet = await q.get('SELECT stock_policy FROM outlets WHERE tenant_id=? AND id=?', s.tenantId, s.outletId);
  const strictBlock = outlet?.stock_policy === 'STRICT_BLOCK_NEGATIVE';
  const movements = [];

  for (const item of orderItems) {
    const qty = Number(item.qty);
    const itemRecipes = await q.all(
      "SELECT ingredient_id, qty_per_unit FROM hub_recipes WHERE tenant_id=? AND outlet_id=? AND target_kind='ITEM' AND target_id=?",
      s.tenantId, s.outletId, item.item_id,
    );
    const optionIds = JSON.parse(item.option_ids_json || '[]');
    const optionRecipes = [];
    for (const optId of optionIds) {
      const rows = await q.all(
        "SELECT ingredient_id, qty_per_unit FROM hub_recipes WHERE tenant_id=? AND outlet_id=? AND target_kind='OPTION' AND target_id=?",
        s.tenantId, s.outletId, optId,
      );
      optionRecipes.push(...rows);
    }
    for (const rec of [...itemRecipes, ...optionRecipes]) {
      const delta = sign * qty * Number(rec.qty_per_unit);
      if (delta === 0) continue;
      if (strictBlock && delta < 0) {
        const bal = await ingredientBalance(q, s.tenantId, s.outletId, rec.ingredient_id);
        require(bal + delta >= 0, 'INSUFFICIENT_STOCK', 409);
      }
      const id = randomUUID();
      await q.run(
        'INSERT INTO hub_stock_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id, s.tenantId, s.outletId, rec.ingredient_id, kind, delta, 'ORDER', orderId,
        `${kind}:${item.item_id}`, s.userId, now(),
      );
      movements.push({ id, ingredientId: rec.ingredient_id, kind, qtyDelta: delta });
    }
  }
  return movements;
}

export function createInventoryAndReports(now, audit) {
  return {
    async saveIngredient(q, s, input) {
      manager(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const id = text(input.id, 64);
      const name = text(input.name, 100);
      const unit = text(input.unit, 24);
      const parLevel = safeInt(input.parLevel ?? 0, 0, 1_000_000_000);
      const openingQty = input.openingQty === undefined ? 0 : safeInt(input.openingQty, 0, 1_000_000_000);
      const at = now();
      await q.run(
        `INSERT INTO hub_ingredients VALUES(?,?,?,?,?,?,1,?)
         ON CONFLICT(tenant_id,outlet_id,id) DO UPDATE SET name=excluded.name,unit=excluded.unit,par_level=excluded.par_level`,
        s.tenantId, s.outletId, id, name, unit, parLevel, at,
      );
      if (openingQty > 0) {
        const existing = await q.get(
          "SELECT id FROM hub_stock_movements WHERE tenant_id=? AND outlet_id=? AND ingredient_id=? AND kind='OPENING'",
          s.tenantId, s.outletId, id,
        );
        require(!existing, 'OPENING_STOCK_ALREADY_RECORDED', 409);
        await q.run(
          'INSERT INTO hub_stock_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)',
          randomUUID(), s.tenantId, s.outletId, id, 'OPENING', openingQty, 'INGREDIENT', id, 'Opening stock', s.userId, at,
        );
      }
      await audit(q, s, 'INGREDIENT_SAVED', `${s.outletId}:${id}`);
      const balance = await ingredientBalance(q, s.tenantId, s.outletId, id);
      return { id, name, unit, parLevel, balance };
    },

    async listIngredients(q, s) {
      manager(s);
      const rows = await q.all(
        `SELECT i.id, i.name, i.unit, i.par_level, i.active,
                COALESCE(SUM(m.qty_delta),0) AS balance
           FROM hub_ingredients i
      LEFT JOIN hub_stock_movements m ON m.tenant_id=i.tenant_id AND m.outlet_id=i.outlet_id AND m.ingredient_id=i.id
          WHERE i.tenant_id=? AND i.outlet_id=?
       GROUP BY i.id ORDER BY i.id`,
        s.tenantId, s.outletId,
      );
      return rows.map(r => ({ id: r.id, name: r.name, unit: r.unit, parLevel: r.par_level, active: Boolean(r.active), balance: Number(r.balance) }));
    },

    async saveRecipe(q, s, input) {
      manager(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      require(['ITEM', 'OPTION'].includes(input.targetKind), 'INVALID_RECIPE_TARGET');
      const targetId = text(input.targetId, 64);
      const ingredientId = text(input.ingredientId, 64);
      const qtyPerUnit = safeInt(input.qtyPerUnit, 1, 1_000_000);
      const ing = await q.get('SELECT id FROM hub_ingredients WHERE tenant_id=? AND outlet_id=? AND id=?', s.tenantId, s.outletId, ingredientId);
      require(ing, 'INGREDIENT_NOT_FOUND', 404);
      const id = randomUUID();
      await q.run(
        `INSERT INTO hub_recipes VALUES(?,?,?,?,?,?,?)
         ON CONFLICT(tenant_id,outlet_id,target_kind,target_id,ingredient_id) DO UPDATE SET qty_per_unit=excluded.qty_per_unit`,
        id, s.tenantId, s.outletId, input.targetKind, targetId, ingredientId, qtyPerUnit,
      );
      await audit(q, s, 'RECIPE_SAVED', `${input.targetKind}:${targetId}:${ingredientId}`);
      return { targetKind: input.targetKind, targetId, ingredientId, qtyPerUnit };
    },

    async recordWaste(q, s, input) {
      manager(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const ingredientId = text(input.ingredientId, 64);
      const qty = safeInt(input.qty, 1, 1_000_000_000);
      const reason = text(input.reason, 200);
      const ing = await q.get('SELECT id FROM hub_ingredients WHERE tenant_id=? AND outlet_id=? AND id=?', s.tenantId, s.outletId, ingredientId);
      require(ing, 'INGREDIENT_NOT_FOUND', 404);
      const id = randomUUID();
      await q.run(
        'INSERT INTO hub_stock_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id, s.tenantId, s.outletId, ingredientId, 'WASTE', -qty, 'WASTE', id, reason, s.userId, now(),
      );
      await audit(q, s, 'STOCK_WASTE_RECORDED', `${ingredientId}:-${qty}`);
      return { movementId: id, ingredientId, qtyDelta: -qty, balance: await ingredientBalance(q, s.tenantId, s.outletId, ingredientId) };
    },

    async recordStockCount(q, s, input) {
      manager(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const ingredientId = text(input.ingredientId, 64);
      const countedQty = safeInt(input.countedQty, 0, 1_000_000_000);
      const reason = text(input.reason, 200);
      const ing = await q.get('SELECT id FROM hub_ingredients WHERE tenant_id=? AND outlet_id=? AND id=?', s.tenantId, s.outletId, ingredientId);
      require(ing, 'INGREDIENT_NOT_FOUND', 404);
      const current = await ingredientBalance(q, s.tenantId, s.outletId, ingredientId);
      const delta = countedQty - current;
      let movementId = null;
      if (delta !== 0) {
        movementId = randomUUID();
        await q.run(
          'INSERT INTO hub_stock_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)',
          movementId, s.tenantId, s.outletId, ingredientId, 'STOCK_COUNT_ADJUSTMENT', delta, 'STOCK_COUNT', movementId, reason, s.userId, now(),
        );
      }
      await audit(q, s, 'STOCK_COUNT_RECORDED', `${ingredientId}:${delta}`);
      return { movementId, ingredientId, previousBalance: current, countedQty, adjustmentDelta: delta, balance: countedQty };
    },

    async reverseMovement(q, s, movementId, input) {
      manager(s);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const reason = text(input.reason, 200);
      const orig = await q.get(
        'SELECT * FROM hub_stock_movements WHERE id=? AND tenant_id=? AND outlet_id=?',
        movementId, s.tenantId, s.outletId,
      );
      require(orig, 'NOT_FOUND', 404);
      require(orig.kind !== 'REVERSAL', 'ALREADY_REVERSAL', 409);
      const existingRev = await q.get(
        "SELECT id FROM hub_stock_movements WHERE tenant_id=? AND outlet_id=? AND ref_type='MOVEMENT_REVERSAL' AND ref_id=?",
        s.tenantId, s.outletId, movementId,
      );
      require(!existingRev, 'MOVEMENT_ALREADY_REVERSED', 409);
      const id = randomUUID();
      await q.run(
        'INSERT INTO hub_stock_movements VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        id, s.tenantId, s.outletId, orig.ingredient_id, 'REVERSAL', -orig.qty_delta, 'MOVEMENT_REVERSAL', movementId, reason, s.userId, now(),
      );
      await audit(q, s, 'STOCK_MOVEMENT_REVERSED', `${movementId}->${id}`);
      return { reversalId: id, reversedMovementId: movementId, qtyDelta: -orig.qty_delta, balance: await ingredientBalance(q, s.tenantId, s.outletId, orig.ingredient_id) };
    },

    async report(q, s, kind, { fromMs = null, toMs = null } = {}) {
      manager(s);
      const sc = [s.tenantId, s.outletId];
      const timeClause = (col, args) => {
        let clause = '';
        if (fromMs !== null) { clause += ` AND ${col}>=?`; args.push(fromMs); }
        if (toMs !== null) { clause += ` AND ${col}<=?`; args.push(toMs); }
        return clause;
      };
      if (kind === 'sales') {
        const oa = [...sc];
        const orders = await q.get(
          `SELECT COUNT(*) AS paid_count,
                  COALESCE(SUM(subtotal_idr),0) AS product_sales_idr,
                  COALESCE(SUM(discount_idr),0) AS discounts_idr,
                  COALESCE(SUM(net_sales_idr),0) AS net_sales_idr,
                  COALESCE(SUM(service_idr),0) AS service_charge_idr,
                  COALESCE(SUM(tax_idr),0) AS tax_idr,
                  COALESCE(SUM(grand_total_idr),0) AS gross_receipts_idr
             FROM hub_orders WHERE tenant_id=? AND outlet_id=? AND status='PAID'${timeClause('updated_at_ms', oa)}`,
          ...oa,
        );
        const ra = [...sc];
        const refunds = await q.get(
          `SELECT COUNT(*) AS refund_count, COALESCE(SUM(amount_idr),0) AS refunds_idr FROM hub_refunds WHERE tenant_id=? AND outlet_id=?${timeClause('at_ms', ra)}`,
          ...ra,
        );
        const ca = [...sc];
        const cancelled = await q.get(
          `SELECT COUNT(*) AS void_count FROM hub_orders WHERE tenant_id=? AND outlet_id=? AND status='VOIDED'${timeClause('updated_at_ms', ca)}`,
          ...ca,
        );
        return {
          report: 'sales',
          currency: 'IDR',
          paidOrderCount: Number(orders.paid_count),
          voidOrderCount: Number(cancelled.void_count),
          productSalesIdr: Number(orders.product_sales_idr),
          discountsIdr: Number(orders.discounts_idr),
          netSalesIdr: Number(orders.net_sales_idr),
          serviceChargeIdr: Number(orders.service_charge_idr),
          taxIdr: Number(orders.tax_idr),
          grossReceiptsIdr: Number(orders.gross_receipts_idr),
          refundCount: Number(refunds.refund_count),
          refundsIdr: Number(refunds.refunds_idr),
          netReceiptsAfterRefundsIdr: Number(orders.gross_receipts_idr) - Number(refunds.refunds_idr),
        };
      }
      if (kind === 'payments') {
        const byMethod = await q.all(
          `SELECT method, COUNT(*) AS count, COALESCE(SUM(amount_idr),0) AS tendered_idr, COALESCE(SUM(change_idr),0) AS change_idr
             FROM hub_payments WHERE tenant_id=? AND outlet_id=? GROUP BY method ORDER BY method`,
          ...sc,
        );
        const totalNet = byMethod.reduce((sum, r) => sum + Number(r.tendered_idr) - Number(r.change_idr), 0);
        return {
          report: 'payments',
          currency: 'IDR',
          byMethod: byMethod.map(r => ({
            method: r.method,
            count: Number(r.count),
            tenderedIdr: Number(r.tendered_idr),
            changeIdr: Number(r.change_idr),
            netCollectedIdr: Number(r.tendered_idr) - Number(r.change_idr),
          })),
          totalNetCollectedIdr: totalNet,
        };
      }
      if (kind === 'shifts' || kind === 'cash-reconciliation') {
        const shifts = await q.all(
          'SELECT * FROM hub_shifts WHERE tenant_id=? AND outlet_id=? ORDER BY opened_at_ms ASC',
          ...sc,
        );
        const result = [];
        for (const sh of shifts) {
          const cashPay = await q.get(
            "SELECT COALESCE(SUM(amount_idr - change_idr),0) AS net_cash FROM hub_payments WHERE tenant_id=? AND outlet_id=? AND shift_id=? AND method='CASH'",
            ...sc, sh.id,
          );
          const cashRef = await q.get(
            "SELECT COALESCE(SUM(amount_idr),0) AS cash_refunds FROM hub_refunds WHERE tenant_id=? AND outlet_id=? AND shift_id=? AND method='CASH'",
            ...sc, sh.id,
          );
          const moves = await q.get(
            `SELECT COALESCE(SUM(CASE WHEN kind='CASH_IN' THEN amount_idr ELSE 0 END),0) AS cash_in,
                    COALESCE(SUM(CASE WHEN kind='CASH_OUT' THEN amount_idr ELSE 0 END),0) AS cash_out
               FROM hub_cash_movements WHERE tenant_id=? AND outlet_id=? AND shift_id=?`,
            ...sc, sh.id,
          );
          const computedExpected = Number(sh.opening_float_idr) + Number(cashPay.net_cash) - Number(cashRef.cash_refunds) + Number(moves.cash_in) - Number(moves.cash_out);
          result.push({
            shiftId: sh.id,
            status: sh.status,
            operatorId: sh.operator_id,
            openingFloatIdr: Number(sh.opening_float_idr),
            cashSalesNetIdr: Number(cashPay.net_cash),
            cashRefundsIdr: Number(cashRef.cash_refunds),
            cashInIdr: Number(moves.cash_in),
            cashOutIdr: Number(moves.cash_out),
            expectedCashIdr: sh.status === 'CLOSED' ? Number(sh.expected_cash_idr) : computedExpected,
            actualCashIdr: sh.actual_cash_idr === null ? null : Number(sh.actual_cash_idr),
            varianceIdr: sh.variance_idr === null ? null : Number(sh.variance_idr),
            varianceReason: sh.variance_reason,
            openedAt: sh.opened_at_ms,
            closedAt: sh.closed_at_ms,
          });
        }
        return { report: kind, currency: 'IDR', shifts: result };
      }
      if (kind === 'inventory') {
        const balances = await this.listIngredients(q, s);
        const movements = await q.all(
          'SELECT id,ingredient_id,kind,qty_delta,ref_type,ref_id,reason,actor_id,at_ms FROM hub_stock_movements WHERE tenant_id=? AND outlet_id=? ORDER BY at_ms ASC, id ASC',
          ...sc,
        );
        return { report: 'inventory', ingredients: balances, movements };
      }
      if (kind === 'audit') {
        const identity = await q.all(
          'SELECT id,actor_id,outlet_id,action,target_id,at_ms FROM auth_audit WHERE tenant_id=? AND (outlet_id=? OR (outlet_id IS NULL AND ?)) ORDER BY at_ms DESC, id DESC LIMIT 200',
          s.tenantId, s.outletId, s.role === 'OWN',
        );
        const security = await q.all(
          'SELECT id,actor_id,outlet_id,event,affected,at_ms FROM hub_security_audit WHERE (tenant_id=? AND outlet_id=?) OR (tenant_id IS NULL AND ?) ORDER BY at_ms DESC, id DESC LIMIT 200',
          s.tenantId, s.outletId, s.role === 'OWN',
        );
        return { report: 'audit', identity, security };
      }
      throw new AuthError('NOT_FOUND', 404);
    },
  };
}
