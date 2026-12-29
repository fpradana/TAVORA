// Production deterministic integer IDR financial calculation engine & policy activation gate.
import { randomUUID } from 'node:crypto';
import { AuthError } from './auth.mjs';

export const ROUNDING_MODES = ['HALF_UP', 'HALF_EVEN', 'FLOOR', 'CEIL'];
export const ROUNDING_STAGES = ['PER_LINE', 'ORDER_TOTAL'];
export const BASE_MODES = ['TAX_AFTER_SERVICE', 'TAX_BEFORE_SERVICE'];
export const DISCOUNT_ALLOCATIONS = ['PROPORTIONAL', 'ORDER_LEVEL'];
export const EVIDENCE_TYPES = ['ACCOUNTANT_SIGNED', 'SYNTHETIC_TEST_ONLY'];

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const BPS_SCALE = 10_000n;
const require = (ok, code, status = 400) => { if (!ok) throw new AuthError(code, status); };

export const financialSchema = `
CREATE TABLE hub_financial_approvals (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
 approver_id TEXT NOT NULL, approver_role TEXT NOT NULL CHECK(approver_role IN ('OWN','MGR')),
 policy_ref TEXT NOT NULL, evidence_digest TEXT NOT NULL,
 evidence_type TEXT NOT NULL CHECK(evidence_type IN ('ACCOUNTANT_SIGNED','SYNTHETIC_TEST_ONLY')),
 rounding_mode TEXT NOT NULL CHECK(rounding_mode IN ('HALF_UP','HALF_EVEN','FLOOR','CEIL')),
 rounding_stage TEXT NOT NULL CHECK(rounding_stage IN ('PER_LINE','ORDER_TOTAL')),
 base_mode TEXT NOT NULL CHECK(base_mode IN ('TAX_AFTER_SERVICE','TAX_BEFORE_SERVICE')),
 discount_allocation TEXT NOT NULL CHECK(discount_allocation IN ('PROPORTIONAL','ORDER_LEVEL')),
 approved_at_ms INTEGER NOT NULL CHECK(approved_at_ms>=0),
 FOREIGN KEY (tenant_id,outlet_id,version) REFERENCES hub_financial_drafts(tenant_id,outlet_id,version),
 FOREIGN KEY (tenant_id,approver_id) REFERENCES auth_users(tenant_id,id)
);
CREATE TABLE hub_financial_activations (
 id TEXT PRIMARY KEY,
 tenant_id TEXT NOT NULL, outlet_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
 approval_id TEXT NOT NULL, activated_by TEXT NOT NULL,
 effective_ms INTEGER NOT NULL CHECK(effective_ms>=0),
 activated_at_ms INTEGER NOT NULL CHECK(activated_at_ms>=0),
 FOREIGN KEY (tenant_id,outlet_id,version) REFERENCES hub_financial_drafts(tenant_id,outlet_id,version),
 FOREIGN KEY (approval_id) REFERENCES hub_financial_approvals(id),
 FOREIGN KEY (tenant_id,activated_by) REFERENCES auth_users(tenant_id,id)
);
CREATE TRIGGER hub_fin_approval_immutable_u BEFORE UPDATE ON hub_financial_approvals BEGIN SELECT RAISE(ABORT,'FINANCIAL_APPROVAL_IMMUTABLE'); END;
CREATE TRIGGER hub_fin_approval_immutable_d BEFORE DELETE ON hub_financial_approvals BEGIN SELECT RAISE(ABORT,'FINANCIAL_APPROVAL_IMMUTABLE'); END;
CREATE TRIGGER hub_fin_activation_immutable_u BEFORE UPDATE ON hub_financial_activations BEGIN SELECT RAISE(ABORT,'FINANCIAL_ACTIVATION_IMMUTABLE'); END;
CREATE TRIGGER hub_fin_activation_immutable_d BEFORE DELETE ON hub_financial_activations BEGIN SELECT RAISE(ABORT,'FINANCIAL_ACTIVATION_IMMUTABLE'); END;
`;

function toSafeNumber(value) {
  require(value >= 0n && value <= MAX_SAFE, 'FINANCIAL_OVERFLOW', 400);
  return Number(value);
}

function safeMoney(value, code = 'INVALID_MONEY') {
  require(Number.isSafeInteger(value) && value >= 0, code, 400);
  return BigInt(value);
}

export function divideRounded(numerator, denominator, mode = 'HALF_UP') {
  require(typeof numerator === 'bigint' && typeof denominator === 'bigint' && denominator > 0n && numerator >= 0n, 'INVALID_FINANCIAL_MATH');
  require(ROUNDING_MODES.includes(mode), 'INVALID_ROUNDING_MODE');
  const q = numerator / denominator;
  const r = numerator % denominator;
  if (r === 0n) return q;
  if (mode === 'FLOOR') return q;
  if (mode === 'CEIL') return q + 1n;
  const twice = r * 2n;
  if (mode === 'HALF_UP') return twice >= denominator ? q + 1n : q;
  // HALF_EVEN
  if (twice > denominator) return q + 1n;
  if (twice < denominator) return q;
  return (q % 2n === 0n) ? q : q + 1n;
}

export function validatePolicy(policy) {
  require(policy && typeof policy === 'object' && !Array.isArray(policy), 'INVALID_FINANCIAL_POLICY');
  require(Number.isSafeInteger(policy.taxBps) && policy.taxBps >= 0 && policy.taxBps <= 10000, 'INVALID_FINANCIAL_POLICY');
  require(Number.isSafeInteger(policy.serviceBps) && policy.serviceBps >= 0 && policy.serviceBps <= 10000, 'INVALID_FINANCIAL_POLICY');
  require(typeof policy.inclusive === 'boolean', 'INVALID_FINANCIAL_POLICY');
  require(ROUNDING_MODES.includes(policy.roundingMode), 'INVALID_FINANCIAL_POLICY');
  require(ROUNDING_STAGES.includes(policy.roundingStage), 'INVALID_FINANCIAL_POLICY');
  require(BASE_MODES.includes(policy.baseMode), 'INVALID_FINANCIAL_POLICY');
  require(DISCOUNT_ALLOCATIONS.includes(policy.discountAllocation), 'INVALID_FINANCIAL_POLICY');
  return policy;
}

function allocateProportional(grossAmounts, totalDiscount) {
  const totalGross = grossAmounts.reduce((a, b) => a + b, 0n);
  if (totalDiscount === 0n || totalGross === 0n) return grossAmounts.map(() => 0n);
  require(totalDiscount <= totalGross, 'DISCOUNT_EXCEEDS_SUBTOTAL');
  const shares = grossAmounts.map((g, index) => {
    const num = g * totalDiscount;
    return { index, floor: num / totalGross, rem: num % totalGross };
  });
  let remainder = totalDiscount - shares.reduce((a, s) => a + s.floor, 0n);
  const byRem = [...shares].sort((a, b) => (b.rem > a.rem ? 1 : b.rem < a.rem ? -1 : a.index - b.index));
  for (let i = 0; i < byRem.length && remainder > 0n; i++) {
    byRem[i].floor += 1n;
    remainder -= 1n;
  }
  return shares.map(s => s.floor);
}

function computeCharges(netAmount, policy) {
  const serviceBps = BigInt(policy.serviceBps);
  const taxBps = BigInt(policy.taxBps);
  const mode = policy.roundingMode;
  const service = divideRounded(netAmount * serviceBps, BPS_SCALE, mode);
  const taxBase = policy.baseMode === 'TAX_AFTER_SERVICE' ? netAmount + service : netAmount;
  let tax;
  let grandTotal;
  if (policy.inclusive) {
    tax = taxBps === 0n ? 0n : divideRounded(taxBase * taxBps, BPS_SCALE + taxBps, mode);
    grandTotal = netAmount + service;
  } else {
    tax = divideRounded(taxBase * taxBps, BPS_SCALE, mode);
    grandTotal = netAmount + service + tax;
  }
  return { service, tax, grandTotal };
}

/**
 * Deterministic, overflow-safe integer IDR calculation with line & order reconciliation.
 * @param {Array<{itemId:string,qty:number,unitPrice:number,modifier?:number,lineDiscountIdr?:number}>} rawLines
 * @param {object} policy
 * @param {{orderDiscountIdr?:number}} [options]
 */
export function calculateFinancials(rawLines, policy, { orderDiscountIdr = 0 } = {}) {
  validatePolicy(policy);
  require(Array.isArray(rawLines) && rawLines.length > 0 && rawLines.length <= 500, 'INVALID_ORDER_LINES');
  const orderDisc = safeMoney(orderDiscountIdr, 'INVALID_DISCOUNT');

  const baseLines = rawLines.map(line => {
    require(line && typeof line === 'object', 'INVALID_ORDER_LINES');
    const qty = safeMoney(line.qty, 'INVALID_QTY');
    require(qty > 0n, 'INVALID_QTY');
    const unitPrice = safeMoney(line.unitPrice, 'INVALID_MONEY');
    const modifier = safeMoney(line.modifier ?? 0, 'INVALID_MONEY');
    const lineDisc = safeMoney(line.lineDiscountIdr ?? 0, 'INVALID_DISCOUNT');
    const unitTotal = unitPrice + modifier;
    toSafeNumber(unitTotal);
    const gross = unitTotal * qty;
    toSafeNumber(gross);
    require(lineDisc <= gross, 'DISCOUNT_EXCEEDS_LINE');
    return { itemId: String(line.itemId ?? ''), qty, unitPrice, modifier, gross, lineDisc, afterLineDisc: gross - lineDisc };
  });

  const subtotal = baseLines.reduce((a, l) => a + l.gross, 0n);
  toSafeNumber(subtotal);
  const sumLineDisc = baseLines.reduce((a, l) => a + l.lineDisc, 0n);
  const afterLineTotal = subtotal - sumLineDisc;
  require(orderDisc <= afterLineTotal, 'DISCOUNT_EXCEEDS_SUBTOTAL');

  const allocatedOrderDisc = policy.discountAllocation === 'PROPORTIONAL'
    ? allocateProportional(baseLines.map(l => l.afterLineDisc), orderDisc)
    : baseLines.map(() => 0n);

  const totalDiscount = sumLineDisc + orderDisc;
  const netSales = subtotal - totalDiscount;
  toSafeNumber(netSales);

  let serviceTotal = 0n;
  let taxTotal = 0n;
  let grandTotal = 0n;
  const lines = [];

  if (policy.roundingStage === 'PER_LINE') {
    for (let i = 0; i < baseLines.length; i++) {
      const l = baseLines[i];
      const disc = l.lineDisc + allocatedOrderDisc[i];
      const net = l.gross - disc;
      const c = computeCharges(net, policy);
      serviceTotal += c.service;
      taxTotal += c.tax;
      grandTotal += c.grandTotal;
      lines.push({
        itemId: l.itemId,
        qty: toSafeNumber(l.qty),
        unitPriceIdr: toSafeNumber(l.unitPrice),
        modifierIdr: toSafeNumber(l.modifier),
        grossLineIdr: toSafeNumber(l.gross),
        discountIdr: toSafeNumber(disc),
        netLineIdr: toSafeNumber(net),
        serviceIdr: toSafeNumber(c.service),
        taxIdr: toSafeNumber(c.tax),
        totalLineIdr: toSafeNumber(c.grandTotal),
      });
    }
    if (policy.discountAllocation === 'ORDER_LEVEL' && orderDisc > 0n) {
      // Order-level discount requires ORDER_TOTAL stage for exact reconciliation.
      const orderCalc = computeCharges(netSales, policy);
      serviceTotal = orderCalc.service;
      taxTotal = orderCalc.tax;
      grandTotal = orderCalc.grandTotal;
    }
  } else {
    const orderCalc = computeCharges(netSales, policy);
    serviceTotal = orderCalc.service;
    taxTotal = orderCalc.tax;
    grandTotal = orderCalc.grandTotal;
    for (let i = 0; i < baseLines.length; i++) {
      const l = baseLines[i];
      const disc = l.lineDisc + allocatedOrderDisc[i];
      const net = l.gross - disc;
      lines.push({
        itemId: l.itemId,
        qty: toSafeNumber(l.qty),
        unitPriceIdr: toSafeNumber(l.unitPrice),
        modifierIdr: toSafeNumber(l.modifier),
        grossLineIdr: toSafeNumber(l.gross),
        discountIdr: toSafeNumber(disc),
        netLineIdr: toSafeNumber(net),
        serviceIdr: 0,
        taxIdr: 0,
        totalLineIdr: toSafeNumber(net),
      });
    }
  }

  const expectedGrand = policy.inclusive ? netSales + serviceTotal : netSales + serviceTotal + taxTotal;
  require(grandTotal === expectedGrand, 'FINANCIAL_RECONCILIATION_MISMATCH', 500);

  return {
    currency: 'IDR',
    subtotalIdr: toSafeNumber(subtotal),
    discountIdr: toSafeNumber(totalDiscount),
    netSalesIdr: toSafeNumber(netSales),
    serviceIdr: toSafeNumber(serviceTotal),
    taxIdr: toSafeNumber(taxTotal),
    grandTotalIdr: toSafeNumber(grandTotal),
    policySnapshot: {
      version: policy.version ?? null,
      taxBps: policy.taxBps,
      serviceBps: policy.serviceBps,
      inclusive: policy.inclusive,
      roundingMode: policy.roundingMode,
      roundingStage: policy.roundingStage,
      baseMode: policy.baseMode,
      discountAllocation: policy.discountAllocation,
    },
    lines,
  };
}

/**
 * Resolve the currently active effective-dated financial policy for an outlet.
 */
export async function activeFinancialPolicy(q, tenantId, outletId, nowMs) {
  const row = await q.get(
    `SELECT a.id AS activation_id, a.version, a.effective_ms, d.body,
            p.id AS approval_id, p.evidence_type, p.rounding_mode, p.rounding_stage, p.base_mode, p.discount_allocation
       FROM hub_financial_activations a
       JOIN hub_financial_drafts d ON d.tenant_id=a.tenant_id AND d.outlet_id=a.outlet_id AND d.version=a.version
       JOIN hub_financial_approvals p ON p.id=a.approval_id
      WHERE a.tenant_id=? AND a.outlet_id=? AND a.effective_ms<=?
      ORDER BY a.effective_ms DESC, a.activated_at_ms DESC, a.version DESC LIMIT 1`,
    tenantId, outletId, nowMs,
  );
  if (!row) return null;
  const draft = JSON.parse(row.body);
  return validatePolicy({
    version: row.version,
    activationId: row.activation_id,
    approvalId: row.approval_id,
    evidenceType: row.evidence_type,
    effectiveAt: row.effective_ms,
    name: draft.name,
    taxBps: draft.taxBps,
    serviceBps: draft.serviceBps,
    inclusive: draft.inclusive,
    roundingMode: row.rounding_mode,
    roundingStage: row.rounding_stage,
    baseMode: row.base_mode,
    discountAllocation: row.discount_allocation,
  });
}

export function createFinancialGovernance(now, audit, { allowSyntheticPolicyActivation = false } = {}) {
  const text = (v, max) => {
    require(typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max && !/[\x00-\x1f\x7f]/.test(v), 'INVALID_TEXT');
    return v.trim();
  };
  return {
    async approveFinancial(q, s, input) {
      require(!s.deviceId && ['OWN', 'MGR'].includes(s.role), 'FORBIDDEN', 403);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const reqKeys = ['expectedVersion', 'policyRef', 'evidenceDigest', 'evidenceType', 'roundingMode', 'roundingStage', 'baseMode', 'discountAllocation'];
      require(reqKeys.every(k => Object.hasOwn(input, k)) && Object.keys(input).every(k => reqKeys.includes(k)), 'INVALID_FIELDS');
      require(Number.isSafeInteger(input.expectedVersion) && input.expectedVersion > 0, 'INVALID_NUMBER');
      const draft = await q.get(
        'SELECT version,created_by,effective_ms,body FROM hub_financial_drafts WHERE tenant_id=? AND outlet_id=? AND version=?',
        s.tenantId, s.outletId, input.expectedVersion,
      );
      require(draft, 'FINANCIAL_CONFIGURATION_REQUIRED', 409);
      // Strict role separation: creator cannot self-approve their own financial policy draft.
      require(draft.created_by !== s.userId, 'SELF_APPROVAL_DENIED', 403);
      const policyRef = text(input.policyRef, 120);
      const evidenceDigest = text(input.evidenceDigest, 128);
      require(/^[a-f0-9]{64}$/.test(evidenceDigest), 'INVALID_EVIDENCE_DIGEST');
      require(EVIDENCE_TYPES.includes(input.evidenceType), 'INVALID_EVIDENCE_TYPE');
      require(ROUNDING_MODES.includes(input.roundingMode), 'INVALID_ROUNDING_MODE');
      require(ROUNDING_STAGES.includes(input.roundingStage), 'INVALID_ROUNDING_STAGE');
      require(BASE_MODES.includes(input.baseMode), 'INVALID_BASE_MODE');
      require(DISCOUNT_ALLOCATIONS.includes(input.discountAllocation), 'INVALID_DISCOUNT_ALLOCATION');

      const id = randomUUID();
      const at = now();
      await q.run(
        `INSERT INTO hub_financial_approvals VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, s.tenantId, s.outletId, draft.version, s.userId, s.role,
        policyRef, evidenceDigest, input.evidenceType,
        input.roundingMode, input.roundingStage, input.baseMode, input.discountAllocation, at,
      );
      await audit(q, s, 'FINANCIAL_POLICY_APPROVED', `${s.outletId}:${draft.version}:${id}`);
      return { approvalId: id, version: draft.version, evidenceType: input.evidenceType, approvedAt: at };
    },

    async activateFinancialWithApproval(q, s, input) {
      require(!s.deviceId && s.role === 'OWN', 'FORBIDDEN', 403);
      require(input && typeof input === 'object' && !Array.isArray(input), 'INVALID_FIELDS');
      const keys = Object.keys(input);
      require(Object.hasOwn(input, 'expectedVersion') && keys.every(k => k === 'expectedVersion' || k === 'approvalId'), 'INVALID_FIELDS');
      require(Number.isSafeInteger(input.expectedVersion) && input.expectedVersion >= 0, 'INVALID_NUMBER');

      const latest = await q.get(
        'SELECT version,effective_ms,created_by FROM hub_financial_drafts WHERE tenant_id=? AND outlet_id=? ORDER BY version DESC LIMIT 1',
        s.tenantId, s.outletId,
      );
      const actualVersion = latest?.version ?? 0;
      require(input.expectedVersion === actualVersion, 'VERSION_CONFLICT', 409);
      require(latest, 'FINANCIAL_CONFIGURATION_REQUIRED', 409);
      if (!Object.hasOwn(input, 'approvalId')) {
        throw new AuthError('FINANCIAL_APPROVAL_REQUIRED', 409);
      }
      require(typeof input.approvalId === 'string' && input.approvalId.length > 0, 'INVALID_FIELDS');
      const approval = await q.get(
        'SELECT * FROM hub_financial_approvals WHERE id=? AND tenant_id=? AND outlet_id=? AND version=?',
        input.approvalId, s.tenantId, s.outletId, latest.version,
      );
      require(approval, 'FINANCIAL_APPROVAL_REQUIRED', 409);
      require(approval.approver_id !== latest.created_by, 'SELF_APPROVAL_DENIED', 403);
      if (approval.evidence_type === 'SYNTHETIC_TEST_ONLY' && (!allowSyntheticPolicyActivation || process.env.NODE_ENV === 'production')) {
        throw new AuthError('PRODUCTION_POLICY_APPROVAL_REQUIRED', 409);
      }
      const at = now();
      const id = randomUUID();
      await q.run(
        'INSERT INTO hub_financial_activations VALUES(?,?,?,?,?,?,?,?)',
        id, s.tenantId, s.outletId, latest.version, approval.id, s.userId, latest.effective_ms, at,
      );
      await audit(q, s, 'FINANCIAL_POLICY_ACTIVATED', `${s.outletId}:${latest.version}:${id}`);
      return {
        activationId: id,
        version: latest.version,
        approvalId: approval.id,
        evidenceType: approval.evidence_type,
        effectiveAt: latest.effective_ms,
        activatedAt: at,
        activeNow: latest.effective_ms <= at,
      };
    },
  };
}
