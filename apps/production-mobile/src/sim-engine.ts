// Shared CP50 POS domain contract & RestaurantSimEngine interface.
// Implemented by LocalHubEngine (Production) and QaRestaurantEngine (QA-only).
import type { CartSelectionInput, OrderTotals, PricedLine, SimRole, SimCategory, SimMenuItem } from './sim-catalog';

export type OrderStatus =
  | 'PENDING_CONFIRMATION'
  | 'IN_KITCHEN'
  | 'READY_TO_SERVE'
  | 'SERVED'
  | 'BILL_REQUESTED'
  | 'PAID'
  | 'CANCELLED';

export type OrderSource = 'CUSTOMER' | 'CASHIER' | 'WAITER';
export type TicketStatus = 'QUEUED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
export type ServiceRequestKind = 'ASSISTANCE' | 'BILL';
export type ServiceRequestStatus = 'OPEN' | 'RESOLVED';
export type ApprovalKind = 'VOID_ORDER' | 'DISCOUNT';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SimShift {
  id: string;
  shiftCode: string;
  shiftNumber: number;
  status: 'OPEN' | 'CLOSED';
  openingCash: number;
  cashSales: number;
  expectedCash: number;
  actualCash: number | null;
  variance: number | null;
  closeReason: string | null;
  openedBy: SimRole;
  operatorName: string;
  closedBy: SimRole | null;
  openedAt: number;
  closedAt: number | null;
}

export interface SimOrderItem {
  id: string;
  orderId: string;
  itemId: string;
  sku: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  optionIds: string[];
  optionNames: string[];
  qty: number;
  unitPrice: number;
  modifierPrice: number;
  lineTotal: number;
  note: string;
  kitchenStatus: 'PENDING' | 'PREPARING' | 'READY';
}

export interface SimPayment {
  authority?: 'LOCAL_HUB';
  id: string;
  orderId: string;
  shiftId: string;
  receiptCode: string;
  method: 'CASH' | 'MANUAL_CARD' | 'MANUAL_QRIS' | 'SPLIT';
  amountDue: number;
  cashReceived: number;
  changeAmount: number;
  paidAt: number;
}

export interface SimOrder {
  id: string;
  orderCode: string;
  shiftId: string;
  source: OrderSource;
  tableId: string | null;
  tableName: string | null;
  customerName: string | null;
  customerSessionId: string | null;
  note: string;
  status: OrderStatus;
  totals: OrderTotals;
  items: SimOrderItem[];
  payment: SimPayment | null;
  cancelReason: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SimKitchenTicket {
  id: string;
  ticketCode: string;
  orderId: string;
  orderCode: string;
  tableId: string | null;
  tableName: string | null;
  status: TicketStatus;
  orderNote: string;
  items: SimOrderItem[];
  allItemsReady: boolean;
  readyItemCount: number;
  totalItemCount: number;
  createdAt: number;
  startedAt: number | null;
  readyAt: number | null;
}

export interface SimHeldCart {
  id: string;
  label: string;
  tableId: string | null;
  note: string;
  lines: PricedLine[];
  totals: OrderTotals;
  createdAt: number;
}

export interface SimServiceRequest {
  id: string;
  tableId: string;
  tableName: string;
  orderId: string | null;
  orderCode: string | null;
  kind: ServiceRequestKind;
  note: string;
  status: ServiceRequestStatus;
  createdAt: number;
  resolvedAt: number | null;
}

export interface SimApproval {
  id: string;
  orderId: string;
  orderCode: string;
  kind: ApprovalKind;
  requestedBy: SimRole;
  amount: number;
  reason: string;
  status: ApprovalStatus;
  decidedBy: SimRole | null;
  createdAt: number;
  decidedAt: number | null;
}

export interface SimAuditEvent {
  id: number;
  actorRole: SimRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  outcome: 'SUCCESS' | 'DENIED';
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface SimTableStatus {
  id: string;
  name: string;
  areaName: string;
  capacity: number;
  qrCode: string;
  occupied: boolean;
  activeOrderCount: number;
  activeTotal: number;
  pendingRequests: number;
  oldestActiveOrderAt: number | null;
}

export interface SimCustomerSession {
  sessionId: string;
  tableId: string;
  customerName: string;
  createdAt: number;
  updatedAt: number;
}

export interface ManagerOverview {
  businessDate: string;
  activeShift: SimShift | null;
  occupiedTables: number;
  totalTables: number;
  pendingConfirmations: number;
  kitchenQueued: number;
  kitchenPreparing: number;
  readyToServe: number;
  billRequested: number;
  openServiceRequests: number;
  pendingApprovals: number;
  todayPaidOrders: number;
  todayCancelledOrders: number;
  todayGrossReceipts: number;
  todayRevenue: number;
}

export interface OwnerProductMetric {
  itemId: string;
  name: string;
  qtySold: number;
  grossRevenue: number;
}

export interface OwnerReport {
  grossReceipts: number;
  totalRevenue: number;
  totalSubtotal: number;
  totalService: number;
  totalTax: number;
  totalDiscount: number;
  netCashMovement: number;
  totalCashTendered: number;
  totalChangeReturned: number;
  paidOrderCount: number;
  cancelledOrderCount: number;
  closedShiftCount: number;
  activeShiftCount: number;
  averageOrderValue: number;
  cashPaymentTotal: number;
  cashPaymentCount: number;
  bestSellers: OwnerProductMetric[];
  shifts: SimShift[];
}

export interface WorkspaceCatalog {
  qa: boolean;
  name: string;
  address?: string;
  logo?: SimMenuItem['image'];
  images?: Record<string,SimMenuItem['image']>;
  tagline?: string;
  receiptHeader?: string;
  receiptFooter?: string;
  categories: readonly SimCategory[];
  items: readonly SimMenuItem[];
  version: number;
}
export interface CartQuote { lines: PricedLine[]; totals: OrderTotals; }
export interface SimSnapshot {
  catalog: WorkspaceCatalog;
  customerSession: SimCustomerSession;
  activeShift: SimShift | null;
  shifts: SimShift[];
  tables: SimTableStatus[];
  orders: SimOrder[];
  tickets: SimKitchenTicket[];
  heldCarts: SimHeldCart[];
  serviceRequests: SimServiceRequest[];
  approvals: SimApproval[];
  auditEvents: SimAuditEvent[];
  managerOverview: ManagerOverview;
  ownerReport: OwnerReport;
}

export interface RestaurantSimEngine {
  quoteCart(selections: CartSelectionInput[]): Promise<CartQuote>;
  updateCustomerSession(input: { tableId?: string; customerName?: string; startNewSession?: boolean }): Promise<SimCustomerSession>;
  openShift(input: { actorRole: SimRole; openingCash: number; operatorName?: string; commandId?: string }): Promise<SimShift>;
  closeShift(input: { actorRole: SimRole; actualCash: number; reason: string; commandId?: string }): Promise<SimShift>;
  createOrder(input: {
    actorRole: SimRole;
    source: OrderSource;
    tableId?: string | null;
    customerName?: string | null;
    customerSessionId?: string | null;
    note?: string;
    selections: CartSelectionInput[];
    discount?: number;
    heldCartId?: string;
    sendToKitchen?: boolean;
    commandId?: string;
  }): Promise<SimOrder>;
  confirmOrder(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder>;
  addItemsToOrder(input: { actorRole: SimRole; orderId: string; selections: CartSelectionInput[] }): Promise<SimOrder>;
  startKitchenPrep(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket>;
  markKitchenItemReady(input: { actorRole: SimRole; orderItemId: string }): Promise<SimKitchenTicket>;
  completeKitchenTicket(input: { actorRole: SimRole; ticketId: string }): Promise<SimKitchenTicket>;
  markOrderServed(input: { actorRole: SimRole; orderId: string }): Promise<SimOrder>;
  requestAssistance(input: { actorRole: SimRole; tableId: string; orderId?: string | null; customerSessionId?: string | null; note?: string; commandId?:string }): Promise<SimServiceRequest>;
  requestBill(input: { actorRole: SimRole; orderId: string; customerSessionId?: string }): Promise<SimOrder>;
  resolveServiceRequest(input: { actorRole: SimRole; requestId: string; commandId?:string }): Promise<SimServiceRequest>;
  payOrder(input: { actorRole: SimRole; orderId: string; cashReceived: number; commandId?: string }): Promise<SimOrder>;
  cancelOrder(input: { actorRole: SimRole; orderId: string; reason: string; commandId?: string }): Promise<SimOrder>;
  requestApproval(input: { actorRole: SimRole; orderId: string; kind: ApprovalKind; amount: number; reason: string }): Promise<SimApproval>;
  decideApproval(input: { actorRole: SimRole; approvalId: string; approve: boolean }): Promise<SimApproval>;
  holdCart(input: { actorRole: SimRole; label: string; tableId?: string | null; note?: string; selections: CartSelectionInput[]; commandId?:string;heldCartId?:string }): Promise<SimHeldCart>;
  recallHeldCart(input: { actorRole: SimRole; heldId: string; commandId?:string }): Promise<SimHeldCart>;
  discardHeldCart(input: { actorRole: SimRole; heldId: string; commandId?:string }): Promise<void>;
  snapshot(): Promise<SimSnapshot>;
}
