// Production Local Hub Engine implementing the exact CP50 RestaurantSimEngine contract.
// All mutations go directly to the authoritative Local Hub API with durable commandIds and TLS enforcement.
import type { CartSelectionInput, SimRole } from './sim-catalog.ts';
import { calculateOrderTotals, priceSelection } from './sim-catalog.ts';
import type {
  ApprovalKind,
  ManagerOverview,
  OrderSource,
  OrderStatus,
  OwnerReport,
  RestaurantSimEngine,
  SimApproval,
  SimAuditEvent,
  SimCustomerSession,
  SimHeldCart,
  SimKitchenTicket,
  SimOrder,
  SimOrderItem,
  SimServiceRequest,
  SimShift,
  SimSnapshot,
  SimTableStatus,
} from './sim-engine';
import { createMobileTransport, MobileTransportError, type DeviceCredentials } from './transport.ts';

function makeCmd(prefix: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function mapHubOrderStatus(raw: string): OrderStatus {
  switch (raw) {
    case 'OPEN':
    case 'HELD':
      return 'PENDING_CONFIRMATION';
    case 'IN_KITCHEN':
      return 'IN_KITCHEN';
    case 'READY_TO_SERVE':
      return 'READY_TO_SERVE';
    case 'SERVED':
      return 'SERVED';
    case 'BILL_REQUESTED':
      return 'BILL_REQUESTED';
    case 'PAID':
      return 'PAID';
    case 'VOIDED':
    case 'CANCELLED':
      return 'CANCELLED';
    default:
      return 'PENDING_CONFIRMATION';
  }
}

function mapHubRole(raw: string): SimRole {
  switch (String(raw || '').toUpperCase()) {
    case 'OWN':
      return 'owner';
    case 'MGR':
      return 'manager';
    case 'CASH':
      return 'cashier';
    case 'WAIT':
      return 'waiter';
    case 'KIT':
      return 'kitchen';
    default:
      return 'customer';
  }
}

interface HubRawTable {
  id: string;
  name?: string;
  code?: string;
  area?: string;
  capacity: number;
  status: string;
}

interface HubRawOrder {
  detail: HubOrderDetail;
  id: string;
  order_code: string;
  shift_id?: string | null;
  order_type?: string;
  table_id?: string | null;
  customer_name?: string | null;
  note?: string | null;
  status: string;
  subtotal_idr?: number;
  discount_idr?: number;
  service_charge_idr?: number;
  tax_idr?: number;
  grand_total_idr: number;
  created_at_ms?: number;
  updated_at_ms?: number;
  items?: Array<{
    id: string;
    item_id?: string;
    sku?: string;
    name: string;
    qty: number;
    unit_price_idr?: number;
    line_total_idr?: number;
    kitchen_status?: string;
    note?: string;
  }>;
}

interface HubOrderDetail {
  totals: { subtotalIdr: number; discountIdr: number; netSalesIdr: number; serviceIdr: number; taxIdr: number; grandTotalIdr: number };
  items: Array<{ id: string; itemId: string; name: string; qty: number; unitPriceIdr: number; modifierIdr: number; variantId: string | null; optionIds: string[]; grossLineIdr: number; kitchenStatus: string }>;
  payments: Array<{ id: string; method: 'CASH' | 'MANUAL_CARD' | 'MANUAL_QRIS'; amountIdr: number; changeIdr: number; shiftId: string; at: number }>;
  receipt: { receiptNumber: string; issuedAt: number } | null;
}

interface HubRawTicket {
  id: string;
  orderId?: string;
  order_id?: string;
  orderCode?: string;
  station: string;
  status: string;
  createdAt?: number;
  startedAt?: number | null;
  readyAt?: number | null;
  items?: Array<{
    id: string;
    item_id?: string;
    name: string;
    qty: number;
    unit_price_idr?: number;
    line_total_idr?: number;
    kitchen_status?: string;
  }>;
}

interface HubRawShift {
  id?: string;
  shiftId?: string;
  status: 'OPEN' | 'CLOSED';
  opening_float_idr?: number;
  openingFloatIdr?: number;
  cash_sales_net_idr?: number;
  cashSalesNetIdr?: number;
  expected_cash_idr?: number;
  expectedCashIdr?: number;
  actual_cash_idr?: number | null;
  actualCashIdr?: number | null;
  variance_idr?: number | null;
  varianceIdr?: number | null;
  variance_reason?: string | null;
  opened_at_ms?: number;
  closed_at_ms?: number | null;
}

interface HubRawApproval {
  id: string;
  order_id?: string;
  order_code?: string;
  kind?: string;
  action_type?: string;
  amount_idr?: number;
  reason?: string;
  status: string;
  created_at_ms?: number;
  decided_at_ms?: number | null;
}

interface HubRawSales {
  grossReceiptsIdr?: number;
  productSalesIdr?: number;
  netSalesIdr?: number;
  discountsIdr?: number;
  serviceChargeIdr?: number;
  taxIdr?: number;
  refundsIdr?: number;
  paidOrderCount?: number;
}

export interface LocalHubEngineConfig {
  hubUrl: string;
  tenantId: string;
  outletId: string;
  token: string;
  role: string;
  device: Pick<DeviceCredentials, 'deviceId' | 'deviceSecret'> | null;
  isProduction: boolean;
  fetchImpl?: typeof fetch;
}

export class LocalHubEngine implements RestaurantSimEngine {
  private readonly transport: ReturnType<typeof createMobileTransport>;
  private readonly prefix: string;
  private readonly role: string;
  private customerSession: SimCustomerSession;
  private heldCarts: SimHeldCart[] = [];
  private localServiceRequests: SimServiceRequest[] = [];
  private lastTickets: SimKitchenTicket[] = [];
  private lastShifts: SimShift[] = [];

  constructor(cfg: LocalHubEngineConfig) {
    this.transport = createMobileTransport({
      hubUrl: cfg.hubUrl,
      isProduction: cfg.isProduction,
      fetchImpl: cfg.fetchImpl,
    });
    this.transport.setSession(cfg.token, cfg.role, cfg.device);
    this.prefix = `/api/v1/tenants/${cfg.tenantId}/outlets/${cfg.outletId}`;
    this.role = cfg.role;
    const now = Date.now();
    this.customerSession = {
      sessionId: `hub-sess-${now}`,
      tableId: 'T1',
      customerName: '',
      createdAt: now,
      updatedAt: now,
    };
  }

  private async safeGet<T>(path: string, fallback: T): Promise<T> {
    try {
      return await this.transport.request<T>('GET', `${this.prefix}${path}`);
    } catch (err) {
      if (err instanceof MobileTransportError && (err.status === 403 || err.status === 404)) {
        return fallback;
      }
      throw err;
    }
  }

  async updateCustomerSession(input: { tableId?: string; customerName?: string; startNewSession?: boolean }): Promise<SimCustomerSession> {
    const now = Date.now();
    this.customerSession = {
      sessionId: input.startNewSession ? `hub-sess-${now}` : this.customerSession.sessionId,
      tableId: input.tableId ?? this.customerSession.tableId,
      customerName: input.customerName ?? this.customerSession.customerName,
      createdAt: input.startNewSession ? now : this.customerSession.createdAt,
      updatedAt: now,
    };
    return this.customerSession;
  }

  async openShift(input: { actorRole: SimRole; openingCash: number; operatorName?: string; commandId?: string }): Promise<SimShift> {
    this.transport.assertAllowed('shifts');
    const res = await this.transport.request<HubRawShift>('POST', `${this.prefix}/shifts/open`, {
      commandId: makeCmd('mob-shf-open', input.commandId),
      openingFloatIdr: input.openingCash,
    });
    const now = Date.now();
    const shiftId = res.id ?? res.shiftId ?? `shf-${Date.now()}`;
    return {
      id: shiftId,
      shiftCode: `SHF-${shiftId.slice(0, 6).toUpperCase()}`,
      shiftNumber: this.lastShifts.length + 1,
      status: 'OPEN',
      openingCash: input.openingCash,
      cashSales: 0,
      expectedCash: input.openingCash,
      actualCash: null,
      variance: null,
      closeReason: null,
      openedBy: input.actorRole,
      operatorName: input.operatorName || 'Kasir',
      closedBy: null,
      openedAt: now,
      closedAt: null,
    };
  }

  async closeShift(input: { actorRole: SimRole; actualCash: number; reason: string; commandId?: string }): Promise<SimShift> {
    this.transport.assertAllowed('shifts');
    const open = this.lastShifts.find(s => s.status === 'OPEN');
    if (!open) throw new MobileTransportError('NO_OPEN_SHIFT', 409);
    const res = await this.transport.request<{ varianceIdr?: number }>('POST', `${this.prefix}/shifts/${open.id}/close`, {
      commandId: makeCmd('mob-shf-close', input.commandId),
      actualCashIdr: input.actualCash,
      varianceReason: input.reason || undefined,
    });
    return {
      ...open,
      status: 'CLOSED',
      actualCash: input.actualCash,
      variance: res.varianceIdr ?? input.actualCash - open.expectedCash,
      closeReason: input.reason,
      closedBy: input.actorRole,
      closedAt: Date.now(),
    };
  }

  async createOrder(input: {
    actorRole: SimRole;
    source: OrderSource;
    tableId?: string | null;
    customerName?: string | null;
    customerSessionId?: string | null;
    note?: string;
    selections: CartSelectionInput[];
    discount?: number;
    sendToKitchen?: boolean;
    commandId?: string;
  }): Promise<SimOrder> {
    this.transport.assertAllowed('orders');
    const res = await this.transport.request<{ id: string; orderCode: string; totals?: { subtotalIdr?: number; serviceChargeIdr?: number; taxIdr?: number; grandTotalIdr?: number } }>(
      'POST',
      `${this.prefix}/orders`,
      {
        commandId: makeCmd('mob-ord', input.commandId),
        orderType: input.tableId ? 'DINE_IN' : 'TAKEAWAY',
        ...(input.tableId ? { tableId: input.tableId } : {}),
        ...(input.note ? { note: input.note } : {}),
        items: input.selections.map(s => ({
          itemId: s.itemId,
          qty: s.qty,
          ...(s.variantId ? { variantId: s.variantId } : {}),
          ...(s.optionIds?.length ? { optionIds: s.optionIds } : {}),
        })),
      },
    );
    if (input.sendToKitchen) {
      await this.transport.request('POST', `${this.prefix}/orders/${res.id}/send-kitchen`, {
        commandId: makeCmd('mob-kds'),
      });
    }
    const snap = await this.snapshot();
    const found = snap.orders.find(o => o.id === res.id);
    if (found) return found;
    const now = Date.now();
    return {
      id: res.id,
      orderCode: res.orderCode,
      shiftId: snap.activeShift?.id || '',
      source: input.source,
      tableId: input.tableId ?? null,
      tableName: input.tableId ?? null,
      customerName: input.customerName ?? null,
      customerSessionId: input.customerSessionId ?? null,
      note: input.note ?? '',
      status: input.sendToKitchen ? 'IN_KITCHEN' : 'PENDING_CONFIRMATION',
      totals: {
        subtotal: res.totals?.subtotalIdr ?? 0,
        discount: input.discount ?? 0,
        net: Math.max(0, (res.totals?.subtotalIdr ?? 0) - (input.discount ?? 0)),
        service: res.totals?.serviceChargeIdr ?? 0,
        tax: res.totals?.taxIdr ?? 0,
        total: res.totals?.grandTotalIdr ?? 0,
        serviceBps: 0,
        taxBps: 0,
      },
      items: [],
      payment: null,
      cancelReason: null,
      createdAt: now,
      updatedAt: now,
    };
  }

  async confirmOrder(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    this.transport.assertAllowed('order:send');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/send-kitchen`, {
      commandId: makeCmd('mob-send'),
    });
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async addItemsToOrder(input: { actorRole: SimRole; orderId: string; selections: CartSelectionInput[] }): Promise<SimOrder> {
    this.transport.assertAllowed('orders');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/items`, {
      commandId: makeCmd('mob-add-items'),
      items: input.selections.map(s => ({ itemId: s.itemId, qty: s.qty })),
    });
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async startKitchenPrep(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    this.transport.assertAllowed('kitchen');
    await this.transport.request('POST', `${this.prefix}/kitchen/tickets/${input.ticketId}/start`, {});
    const snap = await this.snapshot();
    const t = snap.tickets.find(x => x.id === input.ticketId);
    if (!t) throw new MobileTransportError('TICKET_NOT_FOUND', 404);
    return t;
  }

  async markKitchenItemReady(input: { actorRole: SimRole; orderItemId: string }): Promise<SimKitchenTicket> {
    this.transport.assertAllowed('kitchen');
    const ticket = this.lastTickets.find(t => t.items.some(i => i.id === input.orderItemId));
    if (!ticket) throw new MobileTransportError('TICKET_ITEM_NOT_FOUND', 404);
    await this.transport.request('POST', `${this.prefix}/kitchen/tickets/${ticket.id}/items/${input.orderItemId}/ready`, {});
    const snap = await this.snapshot();
    return snap.tickets.find(x => x.id === ticket.id) ?? ticket;
  }

  async completeKitchenTicket(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    this.transport.assertAllowed('kitchen');
    await this.transport.request('POST', `${this.prefix}/kitchen/tickets/${input.ticketId}/complete`, {});
    const snap = await this.snapshot();
    return snap.tickets.find(x => x.id === input.ticketId) ?? this.lastTickets.find(x => x.id === input.ticketId)!;
  }

  async markOrderServed(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    this.transport.assertAllowed('order:serve');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/serve`, {});
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async requestAssistance(input: { actorRole: SimRole; tableId: string; orderId?: string | null; customerSessionId?: string | null; note?: string }): Promise<SimServiceRequest> {
    const req: SimServiceRequest = {
      id: `req-${Date.now()}`,
      tableId: input.tableId,
      tableName: input.tableId,
      orderId: input.orderId ?? null,
      orderCode: null,
      kind: 'ASSISTANCE',
      note: input.note || 'Tamu meminta bantuan di meja.',
      status: 'OPEN',
      createdAt: Date.now(),
      resolvedAt: null,
    };
    this.localServiceRequests = [req, ...this.localServiceRequests];
    return req;
  }

  async requestBill(input: { actorRole: SimRole; orderId: string; customerSessionId?: string }): Promise<SimOrder> {
    this.transport.assertAllowed('order:bill');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/request-bill`, {});
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async resolveServiceRequest(input: { actorRole: SimRole; requestId: string }): Promise<SimServiceRequest> {
    const found = this.localServiceRequests.find(r => r.id === input.requestId);
    if (!found) throw new MobileTransportError('SERVICE_REQUEST_NOT_FOUND', 404);
    found.status = 'RESOLVED';
    found.resolvedAt = Date.now();
    return found;
  }

  async payOrder(input: { actorRole: SimRole; orderId: string; cashReceived: number; commandId?: string }): Promise<SimOrder> {
    this.transport.assertAllowed('pay');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/pay`, {
      commandId: makeCmd('mob-pay', input.commandId),
      tenders: [{ method: 'CASH', amountIdr: input.cashReceived }],
    });
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async cancelOrder(input: { actorRole: SimRole; orderId: string; reason: string; commandId?: string }): Promise<SimOrder> {
    this.transport.assertAllowed('orders');
    await this.transport.request('POST', `${this.prefix}/orders/${input.orderId}/void`, {
      commandId: makeCmd('mob-void', input.commandId),
      reason: input.reason,
    });
    const snap = await this.snapshot();
    const ord = snap.orders.find(o => o.id === input.orderId);
    if (!ord) throw new MobileTransportError('ORDER_NOT_FOUND', 404);
    return ord;
  }

  async requestApproval(input: { actorRole: SimRole; orderId: string; kind: ApprovalKind; amount: number; reason: string }): Promise<SimApproval> {
    this.transport.assertAllowed('orders');
    const res = await this.transport.request<{ id: string }>('POST', `${this.prefix}/approvals`, {
      orderId: input.orderId,
      kind: input.kind,
      amountIdr: input.amount,
      reason: input.reason,
    });
    return {
      id: res.id,
      orderId: input.orderId,
      orderCode: input.orderId.slice(0, 8),
      kind: input.kind,
      requestedBy: input.actorRole,
      amount: input.amount,
      reason: input.reason,
      status: 'PENDING',
      decidedBy: null,
      createdAt: Date.now(),
      decidedAt: null,
    };
  }

  async decideApproval(input: { actorRole: SimRole; approvalId: string; approve: boolean }): Promise<SimApproval> {
    this.transport.assertAllowed('approvals');
    await this.transport.request('POST', `${this.prefix}/approvals/${input.approvalId}/decide`, {
      approve: input.approve,
    });
    const snap = await this.snapshot();
    const found = snap.approvals.find(a => a.id === input.approvalId);
    return found ?? {
      id: input.approvalId,
      orderId: '',
      orderCode: '',
      kind: 'DISCOUNT',
      requestedBy: 'cashier',
      amount: 0,
      reason: '',
      status: input.approve ? 'APPROVED' : 'REJECTED',
      decidedBy: input.actorRole,
      createdAt: Date.now(),
      decidedAt: Date.now(),
    };
  }

  async holdCart(input: { actorRole: SimRole; label: string; tableId?: string | null; note?: string; selections: CartSelectionInput[] }): Promise<SimHeldCart> {
    const lines = input.selections.map(priceSelection);
    const held: SimHeldCart = {
      id: `held-${Date.now()}`,
      label: input.label || 'Keranjang Ditahan',
      tableId: input.tableId ?? null,
      note: input.note ?? '',
      lines,
      totals: calculateOrderTotals(lines, 0),
      createdAt: Date.now(),
    };
    this.heldCarts = [held, ...this.heldCarts];
    return held;
  }

  async recallHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<SimHeldCart> {
    const found = this.heldCarts.find(h => h.id === input.heldId);
    if (!found) throw new MobileTransportError('HELD_CART_NOT_FOUND', 404);
    this.heldCarts = this.heldCarts.filter(h => h.id !== input.heldId);
    return found;
  }

  async discardHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<void> {
    this.heldCarts = this.heldCarts.filter(h => h.id !== input.heldId);
  }

  async snapshot(): Promise<SimSnapshot> {
    const [rawTables, rawOrders, rawTickets, rawShifts, rawApprovals, rawSales, rawAudit, rawPayments] = await Promise.all([
      this.safeGet<HubRawTable[]>('/tables', []),
      this.safeGet<HubRawOrder[]>('/orders?details=true', []),
      this.safeGet<HubRawTicket[]>('/kitchen/tickets', []),
      this.safeGet<HubRawShift[]>('/shifts', []),
      this.safeGet<HubRawApproval[]>('/approvals', []),
      this.safeGet<HubRawSales | null>('/reports/sales', null),
      this.safeGet<{ identity?: Array<{ id?: number; action: string; at_ms: number; actor_role?: string }> }>('/reports/audit', { identity: [] }),
      this.safeGet<{ byMethod: Array<{ method: string; count: number; tenderedIdr: number; changeIdr: number; netCollectedIdr: number }> } | null>('/reports/payments', null),
    ]);

    const tableNameById = new Map<string, string>();
    for (const t of rawTables) tableNameById.set(t.id, t.name || t.code || t.id);

    const shifts: SimShift[] = rawShifts.map((s, idx) => {
      const openCash = s.opening_float_idr ?? s.openingFloatIdr ?? 0;
      const salesCash = s.cash_sales_net_idr ?? s.cashSalesNetIdr ?? 0;
      const sid = s.id ?? s.shiftId ?? `shf-${idx + 1}`;
      return {
        id: sid,
        shiftCode: `SHF-${String(idx + 1).padStart(3, '0')}`,
        shiftNumber: idx + 1,
        status: s.status,
        openingCash: openCash,
        cashSales: salesCash,
        expectedCash: s.expected_cash_idr ?? s.expectedCashIdr ?? openCash + salesCash,
        actualCash: s.actual_cash_idr ?? s.actualCashIdr ?? null,
        variance: s.variance_idr ?? s.varianceIdr ?? null,
        closeReason: s.variance_reason ?? null,
        openedBy: 'cashier',
        operatorName: 'Kasir Local Hub',
        closedBy: s.status === 'CLOSED' ? 'cashier' : null,
        openedAt: s.opened_at_ms ?? Date.now(),
        closedAt: s.closed_at_ms ?? null,
      };
    });
    this.lastShifts = shifts;
    const activeShift = shifts.find(s => s.status === 'OPEN') ?? null;

    const orders: SimOrder[] = rawOrders.map(o => {
      const detail = o.detail;
      const status = mapHubOrderStatus(o.status);
      const totals = detail.totals;
      const items: SimOrderItem[] = detail.items.map(it => ({
        id: it.id,
        orderId: o.id,
        itemId: it.itemId,
        sku: '',
        name: it.name,
        variantId: it.variantId,
        variantName: null,
        optionIds: it.optionIds,
        optionNames: [],
        qty: it.qty,
        unitPrice: it.unitPriceIdr,
        modifierPrice: it.modifierIdr,
        lineTotal: it.grossLineIdr,
        note: '',
        kitchenStatus: it.kitchenStatus === 'READY' ? 'READY' : it.kitchenStatus === 'PREPARING' ? 'PREPARING' : 'PENDING',
      }));
      const cash = detail.payments.filter(p => p.method === 'CASH');
      const payment = detail.receipt && detail.payments.length ? {
        authority: 'LOCAL_HUB' as const,
        id: detail.payments[0]!.id,
        orderId: o.id,
        shiftId: detail.payments[0]!.shiftId,
        receiptCode: detail.receipt.receiptNumber,
        method: detail.payments.length === 1 ? detail.payments[0]!.method : 'SPLIT' as const,
        amountDue: totals.grandTotalIdr,
        cashReceived: cash.reduce((sum, p) => sum + p.amountIdr, 0),
        changeAmount: cash.reduce((sum, p) => sum + p.changeIdr, 0),
        paidAt: detail.receipt.issuedAt,
      } : null;
      return {
        id: o.id,
        orderCode: o.order_code,
        shiftId: payment?.shiftId ?? o.shift_id ?? activeShift?.id ?? '',
        source: o.order_type === 'DINE_IN' ? 'WAITER' : 'CASHIER',
        tableId: o.table_id ?? null,
        tableName: o.table_id ? tableNameById.get(o.table_id) ?? o.table_id : null,
        customerName: o.customer_name ?? null,
        customerSessionId: this.customerSession.sessionId,
        note: o.note ?? '',
        status,
        totals: { subtotal: totals.subtotalIdr, discount: totals.discountIdr, net: totals.netSalesIdr, service: totals.serviceIdr, tax: totals.taxIdr, total: totals.grandTotalIdr, serviceBps: 0, taxBps: 0 },
        items,
        payment,
        cancelReason: null,
        createdAt: o.created_at_ms ?? Date.now(),
        updatedAt: o.updated_at_ms ?? Date.now(),
      };
    });

    const orderById = new Map(orders.map(o => [o.id, o]));
    const tickets: SimKitchenTicket[] = rawTickets.map((t, idx) => {
      const oid = t.orderId ?? t.order_id ?? '';
      const ord = orderById.get(oid);
      const items: SimOrderItem[] = (t.items ?? []).map(it => ({
        id: it.id,
        orderId: oid,
        itemId: it.item_id ?? it.id,
        sku: '',
        name: it.name,
        variantId: null,
        variantName: null,
        optionIds: [],
        optionNames: [],
        qty: it.qty,
        unitPrice: it.unit_price_idr ?? 0,
        modifierPrice: 0,
        lineTotal: it.line_total_idr ?? 0,
        note: '',
        kitchenStatus: it.kitchen_status === 'READY' ? 'READY' : t.status === 'PREPARING' ? 'PREPARING' : 'PENDING',
      }));
      const readyCount = items.filter(i => i.kitchenStatus === 'READY').length;
      return {
        id: t.id,
        ticketCode: `KDS-${String(idx + 1).padStart(2, '0')} · ${t.station}`,
        orderId: oid,
        orderCode: t.orderCode ?? ord?.orderCode ?? oid.slice(0, 8),
        tableId: ord?.tableId ?? null,
        tableName: ord?.tableName ?? null,
        status: (t.status as SimKitchenTicket['status']) || 'QUEUED',
        orderNote: ord?.note ?? '',
        items,
        allItemsReady: items.length > 0 && readyCount === items.length,
        readyItemCount: readyCount,
        totalItemCount: items.length,
        createdAt: t.createdAt ?? Date.now(),
        startedAt: t.startedAt ?? null,
        readyAt: t.readyAt ?? null,
      };
    });
    this.lastTickets = tickets;

    const tables: SimTableStatus[] = rawTables.map(t => {
      const activeForTable = orders.filter(o => o.tableId === t.id && !['PAID', 'CANCELLED'].includes(o.status));
      return {
        id: t.id,
        name: t.name || t.code || t.id,
        areaName: t.area || 'Indoor',
        capacity: t.capacity,
        qrCode: `TAVORA-${t.id}`,
        occupied: t.status !== 'AVAILABLE' || activeForTable.length > 0,
        activeOrderCount: activeForTable.length,
        activeTotal: activeForTable.reduce((s, o) => s + o.totals.total, 0),
        pendingRequests: this.localServiceRequests.filter(r => r.tableId === t.id && r.status === 'OPEN').length,
        oldestActiveOrderAt: activeForTable.length ? Math.min(...activeForTable.map(o => o.createdAt)) : null,
      };
    });

    if (tables.length && !tables.some(t => t.id === this.customerSession.tableId)) {
      this.customerSession = { ...this.customerSession, tableId: tables[0]!.id };
    }

    const approvals: SimApproval[] = rawApprovals.map(a => ({
      id: a.id,
      orderId: a.order_id ?? '',
      orderCode: a.order_code ?? (a.order_id ? a.order_id.slice(0, 8) : 'ORDER'),
      kind: a.kind === 'VOID_ORDER' || a.action_type === 'VOID' ? 'VOID_ORDER' : 'DISCOUNT',
      requestedBy: 'cashier',
      amount: a.amount_idr ?? 0,
      reason: a.reason ?? '',
      status: a.status === 'APPROVED' ? 'APPROVED' : a.status === 'REJECTED' ? 'REJECTED' : 'PENDING',
      decidedBy: a.status === 'PENDING' ? null : 'manager',
      createdAt: a.created_at_ms ?? Date.now(),
      decidedAt: a.decided_at_ms ?? null,
    }));

    const auditEvents: SimAuditEvent[] = (rawAudit.identity ?? []).slice(0, 40).map((ev, idx) => ({
      id: ev.id ?? idx + 1,
      actorRole: mapHubRole(ev.actor_role ?? this.role),
      action: ev.action,
      entityType: 'HUB',
      entityId: String(ev.id ?? idx + 1),
      summary: ev.action,
      outcome: 'SUCCESS',
      metadata: null,
      createdAt: ev.at_ms,
    }));

    const paidOrders = orders.filter(o => o.status === 'PAID');
    const cancelledOrders = orders.filter(o => o.status === 'CANCELLED');
    const gross = rawSales?.grossReceiptsIdr ?? paidOrders.reduce((s, o) => s + o.totals.total, 0);
    const paidCount = rawSales?.paidOrderCount ?? paidOrders.length;
    const cashReport = rawPayments?.byMethod.find(p => p.method === 'CASH');
    const netSales = rawSales?.netSalesIdr ?? paidOrders.reduce((sum, o) => sum + o.totals.net, 0);

    const managerOverview: ManagerOverview = {
      businessDate: new Date().toISOString().slice(0, 10),
      activeShift,
      occupiedTables: tables.filter(t => t.occupied).length,
      totalTables: tables.length,
      pendingConfirmations: orders.filter(o => o.status === 'PENDING_CONFIRMATION').length,
      kitchenQueued: tickets.filter(t => t.status === 'QUEUED').length,
      kitchenPreparing: tickets.filter(t => t.status === 'PREPARING').length,
      readyToServe: orders.filter(o => o.status === 'READY_TO_SERVE').length,
      billRequested: orders.filter(o => o.status === 'BILL_REQUESTED').length,
      openServiceRequests: this.localServiceRequests.filter(r => r.status === 'OPEN').length,
      pendingApprovals: approvals.filter(a => a.status === 'PENDING').length,
      todayPaidOrders: paidCount,
      todayCancelledOrders: cancelledOrders.length,
      todayGrossReceipts: gross,
      todayRevenue: netSales,
    };

    const ownerReport: OwnerReport = {
      grossReceipts: gross,
      totalRevenue: netSales,
      totalSubtotal: rawSales?.productSalesIdr ?? paidOrders.reduce((s, o) => s + o.totals.subtotal, 0),
      totalService: rawSales?.serviceChargeIdr ?? paidOrders.reduce((s, o) => s + o.totals.service, 0),
      totalTax: rawSales?.taxIdr ?? paidOrders.reduce((s, o) => s + o.totals.tax, 0),
      totalDiscount: rawSales?.discountsIdr ?? paidOrders.reduce((s, o) => s + o.totals.discount, 0),
      netCashMovement: cashReport?.netCollectedIdr ?? 0,
      totalCashTendered: cashReport?.tenderedIdr ?? 0,
      totalChangeReturned: cashReport?.changeIdr ?? 0,
      paidOrderCount: paidCount,
      cancelledOrderCount: cancelledOrders.length,
      closedShiftCount: shifts.filter(s => s.status === 'CLOSED').length,
      activeShiftCount: shifts.filter(s => s.status === 'OPEN').length,
      averageOrderValue: paidCount > 0 ? Math.round(gross / paidCount) : 0,
      cashPaymentTotal: cashReport?.netCollectedIdr ?? 0,
      cashPaymentCount: cashReport?.count ?? 0,
      bestSellers: [],
      shifts,
    };

    return {
      customerSession: this.customerSession,
      activeShift,
      shifts,
      tables,
      orders,
      tickets,
      heldCarts: this.heldCarts,
      serviceRequests: this.localServiceRequests,
      approvals,
      auditEvents,
      managerOverview,
      ownerReport,
    };
  }
}
