// QA-ONLY in-memory restaurant simulation engine for id.tavora.pos.qa (TAVORA_BUILD_PROFILE=qa).
// Strictly blocked from executing in production builds; preserves zero-extra-dependency lockfile.
import {
  SIM_TABLES, SIM_MENU, SIM_CATEGORIES, SIM_RESTAURANT,
  calculateOrderTotals,
  priceSelection,
  type CartSelectionInput,
  type SimRole,
} from './sim-catalog';
import type {
  ApprovalKind,
  OrderSource,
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
import { standaloneProfile } from './standalone-profile';

export class QaRestaurantEngine implements RestaurantSimEngine {
  private seq = 1;
  private customerSession: SimCustomerSession;
  private shifts: SimShift[] = [];
  private orders: SimOrder[] = [];
  private tickets: SimKitchenTicket[] = [];
  private heldCarts: SimHeldCart[] = [];
  private serviceRequests: SimServiceRequest[] = [];
  private approvals: SimApproval[] = [];
  private auditEvents: SimAuditEvent[] = [];

  constructor() {
    if (!standaloneProfile()) throw new Error('QA_ENGINE_FORBIDDEN_IN_PRODUCTION');
    const now = Date.now();
    this.customerSession = {
      sessionId: `qa-sess-${now}`,
      tableId: SIM_TABLES[0]!.id,
      customerName: '',
      createdAt: now,
      updatedAt: now,
    };
  }

  private log(actorRole: SimRole, action: string, entityType: string, entityId: string, summary: string) {
    this.auditEvents.unshift({
      id: this.seq++,
      actorRole,
      action,
      entityType,
      entityId,
      summary,
      outcome: 'SUCCESS',
      metadata: null,
      createdAt: Date.now(),
    });
  }

  async updateCustomerSession(input: { tableId?: string; customerName?: string; startNewSession?: boolean }): Promise<SimCustomerSession> {
    const now = Date.now();
    this.customerSession = {
      sessionId: input.startNewSession ? `qa-sess-${now}-${this.seq++}` : this.customerSession.sessionId,
      tableId: input.tableId ?? this.customerSession.tableId,
      customerName: input.customerName ?? this.customerSession.customerName,
      createdAt: input.startNewSession ? now : this.customerSession.createdAt,
      updatedAt: now,
    };
    return this.customerSession;
  }

  async openShift(input: { actorRole: SimRole; openingCash: number; operatorName?: string }): Promise<SimShift> {
    if (this.shifts.some(s => s.status === 'OPEN')) throw new Error('SHIFT_ALREADY_OPEN');
    const num = this.shifts.length + 1;
    const shift: SimShift = {
      id: `shf-${this.seq++}`,
      shiftCode: `SHF-${String(num).padStart(3, '0')}`,
      shiftNumber: num,
      status: 'OPEN',
      openingCash: input.openingCash,
      cashSales: 0,
      expectedCash: input.openingCash,
      actualCash: null,
      variance: null,
      closeReason: null,
      openedBy: input.actorRole,
      operatorName: input.operatorName || 'Kasir QA',
      closedBy: null,
      openedAt: Date.now(),
      closedAt: null,
    };
    this.shifts.unshift(shift);
    this.log(input.actorRole, 'SHIFT_OPENED', 'SHIFT', shift.shiftCode, `Buka shift ${shift.shiftCode}`);
    return shift;
  }

  async closeShift(input: { actorRole: SimRole; actualCash: number; reason: string }): Promise<SimShift> {
    const open = this.shifts.find(s => s.status === 'OPEN');
    if (!open) throw new Error('NO_OPEN_SHIFT');
    open.status = 'CLOSED';
    open.actualCash = input.actualCash;
    open.variance = input.actualCash - open.expectedCash;
    open.closeReason = input.reason;
    open.closedBy = input.actorRole;
    open.closedAt = Date.now();
    this.log(input.actorRole, 'SHIFT_CLOSED', 'SHIFT', open.shiftCode, `Tutup shift ${open.shiftCode}`);
    return open;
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
  }): Promise<SimOrder> {
    const lines = input.selections.map(priceSelection);
    const totals = calculateOrderTotals(lines, input.discount ?? 0);
    const id = `ord-${this.seq++}`;
    const orderCode = `ORD-${String(this.orders.length + 1).padStart(4, '0')}`;
    const tbl = SIM_TABLES.find(t => t.id === input.tableId) ?? null;
    const now = Date.now();
    const items: SimOrderItem[] = lines.map(l => ({
      id: `oi-${this.seq++}`,
      orderId: id,
      itemId: l.itemId,
      sku: l.sku,
      name: l.name,
      variantId: l.variantId,
      variantName: l.variantName,
      optionIds: l.optionIds,
      optionNames: l.optionNames,
      qty: l.qty,
      unitPrice: l.unitPrice,
      modifierPrice: l.modifierPrice,
      lineTotal: l.lineTotal,
      note: l.note,
      kitchenStatus: 'PENDING',
    }));
    const activeShift = this.shifts.find(s => s.status === 'OPEN');
    const order: SimOrder = {
      id,
      orderCode,
      shiftId: activeShift?.id ?? 'qa-unassigned',
      source: input.source,
      tableId: tbl?.id ?? null,
      tableName: tbl?.name ?? null,
      customerName: input.customerName ?? null,
      customerSessionId: input.customerSessionId ?? this.customerSession.sessionId,
      note: input.note ?? '',
      status: input.sendToKitchen ? 'IN_KITCHEN' : 'PENDING_CONFIRMATION',
      totals,
      items,
      payment: null,
      cancelReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.orders.unshift(order);
    if (input.sendToKitchen) {
      this.createTicketForOrder(order);
    }
    this.log(input.actorRole, 'ORDER_CREATED', 'ORDER', orderCode, `Pesanan ${orderCode} dibuat`);
    return order;
  }

  private createTicketForOrder(order: SimOrder) {
    const ticket: SimKitchenTicket = {
      id: `kds-${this.seq++}`,
      ticketCode: `KDS-${String(this.tickets.length + 1).padStart(3, '0')}`,
      orderId: order.id,
      orderCode: order.orderCode,
      tableId: order.tableId,
      tableName: order.tableName,
      status: 'QUEUED',
      orderNote: order.note,
      items: order.items,
      allItemsReady: false,
      readyItemCount: 0,
      totalItemCount: order.items.length,
      createdAt: Date.now(),
      startedAt: null,
      readyAt: null,
    };
    this.tickets.unshift(ticket);
  }

  async confirmOrder(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    ord.status = 'IN_KITCHEN';
    ord.updatedAt = Date.now();
    this.createTicketForOrder(ord);
    this.log(input.actorRole, 'ORDER_CONFIRMED', 'ORDER', ord.orderCode, `Pesanan ${ord.orderCode} dikirim ke dapur`);
    return ord;
  }

  async addItemsToOrder(input: { actorRole: SimRole; orderId: string; selections: CartSelectionInput[] }): Promise<SimOrder> {
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    const added = input.selections.map(priceSelection);
    for (const l of added) {
      ord.items.push({
        id: `oi-${this.seq++}`,
        orderId: ord.id,
        itemId: l.itemId,
        sku: l.sku,
        name: l.name,
        variantId: l.variantId,
        variantName: l.variantName,
        optionIds: l.optionIds,
        optionNames: l.optionNames,
        qty: l.qty,
        unitPrice: l.unitPrice,
        modifierPrice: l.modifierPrice,
        lineTotal: l.lineTotal,
        note: l.note,
        kitchenStatus: 'PENDING',
      });
    }
    const subtotal = ord.items.reduce((s, i) => s + i.lineTotal, 0);
    const net = Math.max(0, subtotal - ord.totals.discount);
    const service = Math.round(net * 0.05);
    const tax = Math.round((net + service) * 0.1);
    ord.totals = { subtotal, discount: ord.totals.discount, net, service, tax, total: net + service + tax, serviceBps: 500, taxBps: 1000 };
    ord.updatedAt = Date.now();
    return ord;
  }

  async startKitchenPrep(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    const t = this.tickets.find(x => x.id === input.ticketId);
    if (!t) throw new Error('TICKET_NOT_FOUND');
    t.status = 'PREPARING';
    t.startedAt = t.startedAt ?? Date.now();
    for (const it of t.items) if (it.kitchenStatus === 'PENDING') it.kitchenStatus = 'PREPARING';
    return t;
  }

  async markKitchenItemReady(input: { actorRole: SimRole; orderItemId: string }): Promise<SimKitchenTicket> {
    const t = this.tickets.find(x => x.items.some(i => i.id === input.orderItemId));
    if (!t) throw new Error('TICKET_NOT_FOUND');
    const item = t.items.find(i => i.id === input.orderItemId);
    if (item) item.kitchenStatus = 'READY';
    t.readyItemCount = t.items.filter(i => i.kitchenStatus === 'READY').length;
    t.allItemsReady = t.readyItemCount === t.items.length;
    return t;
  }

  async completeKitchenTicket(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket> {
    const t = this.tickets.find(x => x.id === input.ticketId);
    if (!t) throw new Error('TICKET_NOT_FOUND');
    if (!t.items.every(i => i.kitchenStatus === 'READY')) throw new Error('KITCHEN_ITEMS_INCOMPLETE');
    t.status = 'READY';
    t.readyAt = Date.now();
    const ord = this.orders.find(o => o.id === t.orderId);
    if (ord) {
      ord.status = 'READY_TO_SERVE';
      ord.updatedAt = Date.now();
    }
    return t;
  }

  async markOrderServed(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    ord.status = 'SERVED';
    ord.updatedAt = Date.now();
    return ord;
  }

  async requestAssistance(input: { actorRole: SimRole; tableId: string; orderId?: string | null; note?: string }): Promise<SimServiceRequest> {
    const tbl = SIM_TABLES.find(t => t.id === input.tableId);
    const req: SimServiceRequest = {
      id: `req-${this.seq++}`,
      tableId: input.tableId,
      tableName: tbl?.name ?? input.tableId,
      orderId: input.orderId ?? null,
      orderCode: null,
      kind: 'ASSISTANCE',
      note: input.note || 'Tamu meminta bantuan.',
      status: 'OPEN',
      createdAt: Date.now(),
      resolvedAt: null,
    };
    this.serviceRequests.unshift(req);
    return req;
  }

  async requestBill(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder> {
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    ord.status = 'BILL_REQUESTED';
    ord.updatedAt = Date.now();
    return ord;
  }

  async resolveServiceRequest(input: { actorRole: SimRole; requestId: string }): Promise<SimServiceRequest> {
    const req = this.serviceRequests.find(r => r.id === input.requestId);
    if (!req) throw new Error('REQUEST_NOT_FOUND');
    req.status = 'RESOLVED';
    req.resolvedAt = Date.now();
    return req;
  }

  async payOrder(input: { actorRole: SimRole; orderId: string; cashReceived: number }): Promise<SimOrder> {
    const shift = this.shifts.find(s => s.status === 'OPEN');
    if (!shift) throw new Error('OPEN_SHIFT_REQUIRED');
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    if (input.cashReceived < ord.totals.total) throw new Error('UNDERPAYMENT');
    ord.status = 'PAID';
    ord.payment = {
      id: `pay-${this.seq++}`,
      orderId: ord.id,
      shiftId: shift.id,
      receiptCode: `RCP-${ord.orderCode}`,
      method: 'CASH',
      amountDue: ord.totals.total,
      cashReceived: input.cashReceived,
      changeAmount: input.cashReceived - ord.totals.total,
      paidAt: Date.now(),
    };
    shift.cashSales += ord.totals.total;
    shift.expectedCash = shift.openingCash + shift.cashSales;
    this.log(input.actorRole, 'PAYMENT_SETTLED', 'ORDER', ord.orderCode, `Pembayaran ${ord.orderCode} lunas`);
    return ord;
  }

  async cancelOrder(input: { actorRole: SimRole; orderId: string; reason: string }): Promise<SimOrder> {
    const ord = this.orders.find(o => o.id === input.orderId);
    if (!ord) throw new Error('ORDER_NOT_FOUND');
    ord.status = 'CANCELLED';
    ord.cancelReason = input.reason;
    ord.updatedAt = Date.now();
    return ord;
  }

  async requestApproval(input: { actorRole: SimRole; orderId: string; kind: ApprovalKind; amount: number; reason: string }): Promise<SimApproval> {
    const ord = this.orders.find(o => o.id === input.orderId);
    const app: SimApproval = {
      id: `app-${this.seq++}`,
      orderId: input.orderId,
      orderCode: ord?.orderCode ?? input.orderId,
      kind: input.kind,
      requestedBy: input.actorRole,
      amount: input.amount,
      reason: input.reason,
      status: 'PENDING',
      decidedBy: null,
      createdAt: Date.now(),
      decidedAt: null,
    };
    this.approvals.unshift(app);
    return app;
  }

  async decideApproval(input: { actorRole: SimRole; approvalId: string; approve: boolean }): Promise<SimApproval> {
    const app = this.approvals.find(a => a.id === input.approvalId);
    if (!app) throw new Error('APPROVAL_NOT_FOUND');
    if (app.requestedBy === input.actorRole) throw new Error('SELF_APPROVAL_FORBIDDEN');
    const ord = this.orders.find(o => o.id === app.orderId);
    if (input.approve && ord && (ord.status === 'PAID' || ord.status === 'CANCELLED')) {
      throw new Error('ORDER_LOCKED');
    }
    app.status = input.approve ? 'APPROVED' : 'REJECTED';
    app.decidedBy = input.actorRole;
    app.decidedAt = Date.now();
    return app;
  }

  async holdCart(input: { actorRole: SimRole; label: string; tableId?: string | null; note?: string; selections: CartSelectionInput[] }): Promise<SimHeldCart> {
    const lines = input.selections.map(priceSelection);
    const held: SimHeldCart = {
      id: `held-${this.seq++}`,
      label: input.label,
      tableId: input.tableId ?? null,
      note: input.note ?? '',
      lines,
      totals: calculateOrderTotals(lines, 0),
      createdAt: Date.now(),
    };
    this.heldCarts.unshift(held);
    return held;
  }

  async recallHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<SimHeldCart> {
    const found = this.heldCarts.find(h => h.id === input.heldId);
    if (!found) throw new Error('HELD_NOT_FOUND');
    this.heldCarts = this.heldCarts.filter(h => h.id !== input.heldId);
    return found;
  }

  async discardHeldCart(input: { actorRole: SimRole; heldId: string }): Promise<void> {
    this.heldCarts = this.heldCarts.filter(h => h.id !== input.heldId);
  }

  async quoteCart(selections: CartSelectionInput[]) {
    const lines=selections.map(priceSelection);
    return {lines,totals:calculateOrderTotals(lines)};
  }

  async snapshot(): Promise<SimSnapshot> {
    const activeShift = this.shifts.find(s => s.status === 'OPEN') ?? null;
    const tables: SimTableStatus[] = SIM_TABLES.map(t => {
      const act = this.orders.filter(o => o.tableId === t.id && !['PAID', 'CANCELLED'].includes(o.status));
      return {
        ...t,
        occupied: act.length > 0,
        activeOrderCount: act.length,
        activeTotal: act.reduce((s, o) => s + o.totals.total, 0),
        pendingRequests: this.serviceRequests.filter(r => r.tableId === t.id && r.status === 'OPEN').length,
        oldestActiveOrderAt: act.length ? Math.min(...act.map(o => o.createdAt)) : null,
      };
    });
    const paid = this.orders.filter(o => o.status === 'PAID');
    const cancelled = this.orders.filter(o => o.status === 'CANCELLED');
    const gross = paid.reduce((s, o) => s + o.totals.total, 0);
    return {
      catalog: {qa:true,name:SIM_RESTAURANT.name,categories:SIM_CATEGORIES,items:SIM_MENU,version:0},
      customerSession: this.customerSession,
      activeShift,
      shifts: [...this.shifts],
      tables,
      orders: [...this.orders],
      tickets: [...this.tickets],
      heldCarts: [...this.heldCarts],
      serviceRequests: [...this.serviceRequests],
      approvals: [...this.approvals],
      auditEvents: [...this.auditEvents],
      managerOverview: {
        businessDate: new Date().toISOString().slice(0, 10),
        activeShift,
        occupiedTables: tables.filter(t => t.occupied).length,
        totalTables: tables.length,
        pendingConfirmations: this.orders.filter(o => o.status === 'PENDING_CONFIRMATION').length,
        kitchenQueued: this.tickets.filter(t => t.status === 'QUEUED').length,
        kitchenPreparing: this.tickets.filter(t => t.status === 'PREPARING').length,
        readyToServe: this.orders.filter(o => o.status === 'READY_TO_SERVE').length,
        billRequested: this.orders.filter(o => o.status === 'BILL_REQUESTED').length,
        openServiceRequests: this.serviceRequests.filter(r => r.status === 'OPEN').length,
        pendingApprovals: this.approvals.filter(a => a.status === 'PENDING').length,
        todayPaidOrders: paid.length,
        todayCancelledOrders: cancelled.length,
        todayGrossReceipts: gross,
        todayRevenue: gross,
      },
      ownerReport: {
        grossReceipts: gross,
        totalRevenue: gross,
        totalSubtotal: paid.reduce((s, o) => s + o.totals.subtotal, 0),
        totalService: paid.reduce((s, o) => s + o.totals.service, 0),
        totalTax: paid.reduce((s, o) => s + o.totals.tax, 0),
        totalDiscount: paid.reduce((s, o) => s + o.totals.discount, 0),
        netCashMovement: gross,
        totalCashTendered: paid.reduce((s, o) => s + (o.payment?.cashReceived ?? 0), 0),
        totalChangeReturned: paid.reduce((s, o) => s + (o.payment?.changeAmount ?? 0), 0),
        paidOrderCount: paid.length,
        cancelledOrderCount: cancelled.length,
        closedShiftCount: this.shifts.filter(s => s.status === 'CLOSED').length,
        activeShiftCount: this.shifts.filter(s => s.status === 'OPEN').length,
        averageOrderValue: paid.length ? Math.round(gross / paid.length) : 0,
        cashPaymentTotal: gross,
        cashPaymentCount: paid.length,
        bestSellers: [],
        shifts: [...this.shifts],
      },
    };
  }
}
