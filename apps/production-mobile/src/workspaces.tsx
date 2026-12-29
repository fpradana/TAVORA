// Restored RC114 multi-role native workspaces wired 100% live to Production Local Hub APIs.
// Covers: Customer (Dapur by TAVORA), Waiter (Denah Meja), Kitchen (KDS Two-Lane), Cashier, Manager, Owner.
import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CurrencyInput, EmptyState, FoodCard, StatusPill, TableGraphic } from './components';
import { formatIdr, tokens, webTokens } from './tokens';
import { getMenuImage } from './menu-assets';

export interface CatalogItem {
  id: string;
  code?: string;
  name: string;
  category?: string;
  price_idr: number;
}
export interface TableRow {
  id: string;
  code: string;
  capacity: number;
  status: string;
}
export interface OrderRow {
  id: string;
  order_code: string;
  order_type?: string;
  table_id?: string | null;
  status: string;
  grand_total_idr: number;
}
export interface KitchenTicket {
  id: string;
  order_code?: string;
  station: string;
  status: string;
  items: Array<{ id: string; name: string; qty: number; kitchen_status: string }>;
}
export interface ShiftRow {
  id: string;
  status: string;
  opening_float_idr: number;
  expected_cash_idr?: number;
}
export interface SalesReport {
  grossReceiptsIdr: number;
  productSalesIdr?: number;
  discountTotalIdr?: number;
  serviceChargeIdr?: number;
  taxTotalIdr?: number;
  refundTotalIdr?: number;
  paidOrderCount: number;
}
export interface ApprovalRow {
  id: string;
  action_type: string;
  status: string;
  reason?: string;
}

export function CustomerCatalogWorkspace({
  catalog,
  cart,
  onAdd,
  onDec,
  onSubmitOrder,
  canOrder,
  outletName,
}: {
  catalog: CatalogItem[];
  cart: Record<string, number>;
  onAdd: (itemId: string) => void;
  onDec: (itemId: string) => void;
  onSubmitOrder: () => void;
  canOrder: boolean;
  outletName: string;
}) {
  const [cat, setCat] = useState('Semua');
  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    for (const c of catalog) if (c.category) set.add(c.category);
    return Array.from(set);
  }, [catalog]);
  const visible = cat === 'Semua' ? catalog : catalog.filter(i => i.category === cat);
  const cartItems = catalog.filter(i => (cart[i.id] || 0) > 0);
  const subtotal = cartItems.reduce((sum, i) => sum + i.price_idr * (cart[i.id] || 0), 0);

  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={s.dapurHero}>
        <View style={{ flex: 1 }}>
          <Text style={s.heroEyebrow}>DAPUR BY TAVORA</Text>
          <Text style={s.heroTitle}>{outletName || 'Menu Hari Ini'}</Text>
          <Text style={s.heroSub}>Pilih hidangan segar langsung dari katalog aktif Local Hub.</Text>
        </View>
        <Image source={getMenuImage('rice')} style={s.heroThumb} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.catRow}>
        {categories.map(c => (
          <Pressable key={c} style={[s.catPill, cat === c && s.catPillOn]} onPress={() => setCat(c)}>
            <Text style={[s.catTxt, cat === c && s.catTxtOn]}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {visible.length === 0 ? (
        <EmptyState title="Katalog belum memiliki menu aktif" detail="Tambahkan menu di Back Office terlebih dahulu untuk mulai menerima pesanan." />
      ) : (
        <View style={s.foodGrid}>
          {visible.map(it => (
            <FoodCard
              key={it.id}
              name={it.name}
              code={it.code}
              category={it.category}
              priceIdr={it.price_idr}
              qtyInCart={cart[it.id] || 0}
              onAdd={() => onAdd(it.id)}
              onDec={() => onDec(it.id)}
            />
          ))}
        </View>
      )}

      {cartItems.length > 0 && (
        <View style={s.cartBar}>
          <View>
            <Text style={s.cartMeta}>{cartItems.reduce((a, b) => a + (cart[b.id] || 0), 0)} item di keranjang</Text>
            <Text style={s.cartTotal}>{formatIdr(subtotal)}</Text>
          </View>
          <Pressable
            style={[s.btnAccent, !canOrder && s.btnDisabled]}
            disabled={!canOrder}
            onPress={onSubmitOrder}
            accessibilityRole="button"
          >
            <Text style={s.btnWhiteTxt}>{canOrder ? 'Buat Pesanan' : 'Butuh Otorisasi Staf'}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

export function WaiterFloorWorkspace({
  tables,
  orders,
  selectedTableId,
  onSelectTable,
  onSendKitchen,
  onServe,
  onRequestBill,
}: {
  tables: TableRow[];
  orders: OrderRow[];
  selectedTableId: string | null;
  onSelectTable: (id: string) => void;
  onSendKitchen: (orderId: string) => void;
  onServe: (orderId: string) => void;
  onRequestBill: (orderId: string) => void;
}) {
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={s.card}>
        <Text style={s.h2}>Denah Meja Aktif</Text>
        {tables.length === 0 ? (
          <EmptyState title="Belum ada meja terdaftar" detail="Tambahkan meja operasional pada pengaturan outlet." />
        ) : (
          <View style={s.tableGrid}>
            {tables.map(t => (
              <TableGraphic
                key={t.id}
                code={t.code}
                capacity={t.capacity}
                status={t.status}
                selected={selectedTableId === t.id}
                onPress={() => onSelectTable(t.id)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Antrean Pesanan Pelayan</Text>
        {orders.length === 0 ? (
          <EmptyState title="Belum ada pesanan aktif" detail="Pilih meja lalu tambahkan hidangan dari tab Katalog." />
        ) : (
          orders.map(o => (
            <View key={o.id} style={s.orderRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{o.order_code} · {formatIdr(o.grand_total_idr)}</Text>
                <StatusPill status={o.status} />
              </View>
              <View style={s.inlineBtns}>
                {o.status === 'OPEN' && (
                  <Pressable style={s.btnSmall} onPress={() => onSendKitchen(o.id)}>
                    <Text style={s.btnWhiteTxt}>Kirim Dapur</Text>
                  </Pressable>
                )}
                {(o.status === 'READY' || o.status === 'IN_KITCHEN') && (
                  <Pressable style={s.btnSmall} onPress={() => onServe(o.id)}>
                    <Text style={s.btnWhiteTxt}>Sajikan</Text>
                  </Pressable>
                )}
                {o.status === 'SERVED' && (
                  <Pressable style={s.btnSmallAccent} onPress={() => onRequestBill(o.id)}>
                    <Text style={s.btnWhiteTxt}>Minta Tagihan</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

export function KitchenKdsWorkspace({
  tickets,
  onStartTicket,
  onCompleteTicket,
}: {
  tickets: KitchenTicket[];
  onStartTicket: (ticketId: string) => void;
  onCompleteTicket: (ticketId: string) => void;
}) {
  const queued = tickets.filter(t => t.status === 'QUEUED' || t.status === 'OPEN');
  const prepping = tickets.filter(t => t.status === 'PREPARING' || t.status === 'IN_PROGRESS');

  return (
    <ScrollView style={{ backgroundColor: webTokens.kds.canvas }} contentContainerStyle={s.pad}>
      <View style={s.kdsLane}>
        <View style={s.kdsLaneHead}>
          <Text style={s.kdsLaneTitle}>Antrean Baru</Text>
          <View style={s.kdsCount}><Text style={s.kdsCountTxt}>{queued.length}</Text></View>
        </View>
        {queued.length === 0 ? (
          <Text style={s.kdsEmpty}>Tidak ada tiket baru di antrean dapur.</Text>
        ) : (
          queued.map(t => (
            <View key={t.id} style={s.kdsTicket}>
              <View style={[s.kdsStrip, { backgroundColor: webTokens.kds.ticketQueuedBar }]}>
                <Text style={s.kdsStripTxt}>{t.order_code || t.id.slice(0, 8)} · {t.station}</Text>
              </View>
              <View style={s.kdsBody}>
                {t.items.map(it => (
                  <Text key={it.id} style={s.kdsItem}>{it.qty}× {it.name}</Text>
                ))}
                <Pressable style={[s.kdsBtn, { backgroundColor: webTokens.kds.btnStart }]} onPress={() => onStartTicket(t.id)}>
                  <Text style={s.btnWhiteTxt}>Mulai Masak</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={[s.kdsLane, { backgroundColor: webTokens.kds.lanePrepBg, borderColor: webTokens.kds.lanePrepBorder }]}>
        <View style={s.kdsLaneHead}>
          <Text style={s.kdsLaneTitle}>Sedang Dimasak</Text>
          <View style={[s.kdsCount, { backgroundColor: webTokens.kds.countPrepBg }]}><Text style={s.kdsCountTxt}>{prepping.length}</Text></View>
        </View>
        {prepping.length === 0 ? (
          <Text style={s.kdsEmpty}>Belum ada tiket yang sedang dimasak.</Text>
        ) : (
          prepping.map(t => (
            <View key={t.id} style={s.kdsTicket}>
              <View style={[s.kdsStrip, { backgroundColor: webTokens.kds.ticketPrepBar }]}>
                <Text style={s.kdsStripTxt}>{t.order_code || t.id.slice(0, 8)} · {t.station}</Text>
              </View>
              <View style={s.kdsBody}>
                {t.items.map(it => (
                  <Text key={it.id} style={s.kdsItem}>{it.qty}× {it.name}</Text>
                ))}
                <Pressable style={[s.kdsBtn, { backgroundColor: webTokens.kds.btnReady }]} onPress={() => onCompleteTicket(t.id)}>
                  <Text style={s.btnWhiteTxt}>Siap Disajikan</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

export function CashierWorkspace({
  activeShift,
  orders,
  onOpenShift,
  onCloseShift,
  onPayCash,
}: {
  activeShift: ShiftRow | null;
  orders: OrderRow[];
  onOpenShift: (floatIdr: number) => void;
  onCloseShift: (countedIdr: number) => void;
  onPayCash: (orderId: string, amountIdr: number) => void;
}) {
  const [floatIdr, setFloatIdr] = useState(0);
  const [countedIdr, setCountedIdr] = useState(0);
  const [cashByOrder, setCashByOrder] = useState<Record<string, number>>({});
  const payable = orders.filter(o => o.status !== 'PAID' && o.status !== 'VOIDED' && o.status !== 'CANCELLED');

  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={s.card}>
        <Text style={s.h2}>Status Shift Kasir</Text>
        {!activeShift ? (
          <>
            <Text style={s.muted}>Buka shift dengan modal awal tunai sebelum menerima pembayaran.</Text>
            <CurrencyInput valueIdr={floatIdr} onChangeIdr={setFloatIdr} placeholder="Modal awal tunai (Rp)" />
            <Pressable style={s.btnPrimary} onPress={() => onOpenShift(floatIdr)}>
              <Text style={s.btnWhiteTxt}>Buka Shift Kasir</Text>
            </Pressable>
          </>
        ) : (
          <>
            <StatusPill status={`SHIFT ${activeShift.status} · Modal ${formatIdr(activeShift.opening_float_idr)}`} />
            <CurrencyInput valueIdr={countedIdr} onChangeIdr={setCountedIdr} placeholder="Uang tunai dihitung saat tutup shift (Rp)" />
            <Pressable style={s.btnGhost} onPress={() => onCloseShift(countedIdr)}>
              <Text style={s.btnGhostTxt}>Tutup Shift & Rekonsiliasi</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Pembayaran Pesanan</Text>
        {payable.length === 0 ? (
          <EmptyState title="Tidak ada tagihan menunggu" detail="Pesanan yang siap dibayar akan muncul di sini secara otomatis." />
        ) : (
          payable.map(o => {
            const tendered = cashByOrder[o.id] || 0;
            const change = tendered - o.grand_total_idr;
            return (
              <View key={o.id} style={s.payCard}>
                <View style={s.checkoutTotal}>
                  <Text style={s.checkoutCode}>{o.order_code}</Text>
                  <Text style={s.checkoutAmt}>{formatIdr(o.grand_total_idr)}</Text>
                </View>
                <CurrencyInput
                  valueIdr={tendered}
                  onChangeIdr={val => setCashByOrder(prev => ({ ...prev, [o.id]: val }))}
                  placeholder="Nominal tunai diterima dari tamu (Rp)"
                />
                {tendered >= o.grand_total_idr && tendered > 0 && (
                  <View style={s.changeBox}>
                    <Text style={s.changeTxt}>Kembalian: {formatIdr(change)}</Text>
                  </View>
                )}
                <Pressable
                  style={[s.btnPrimary, tendered < o.grand_total_idr && s.btnDisabled]}
                  disabled={tendered < o.grand_total_idr}
                  onPress={() => onPayCash(o.id, tendered)}
                >
                  <Text style={s.btnWhiteTxt}>Selesaikan Pembayaran Tunai</Text>
                </Pressable>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

export function ManagerOwnerWorkspace({
  sales,
  approvals,
  onApprove,
  onReject,
}: {
  sales: SalesReport | null;
  approvals: ApprovalRow[];
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
}) {
  const gross = sales?.grossReceiptsIdr ?? 0;
  const rows = [
    { label: 'Penjualan Produk', val: sales?.productSalesIdr ?? 0 },
    { label: 'Biaya Layanan', val: sales?.serviceChargeIdr ?? 0 },
    { label: 'Pajak', val: sales?.taxTotalIdr ?? 0 },
    { label: 'Diskon', val: sales?.discountTotalIdr ?? 0 },
    { label: 'Pengembalian Dana', val: sales?.refundTotalIdr ?? 0 },
  ];

  return (
    <ScrollView contentContainerStyle={s.pad}>
      <View style={s.ownerHero}>
        <Text style={s.heroEyebrow}>RINGKASAN KEUANGAN</Text>
        <Text style={s.ownerTotal}>{formatIdr(gross)}</Text>
        <Text style={s.heroSub}>{sales?.paidOrderCount ?? 0} transaksi lunas terverifikasi Local Hub</Text>
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Rincian Pendapatan</Text>
        {rows.map(r => {
          const pct = gross > 0 ? Math.min(100, Math.round((Math.abs(r.val) / gross) * 100)) : 0;
          return (
            <View key={r.label} style={{ gap: 4 }}>
              <View style={s.splitRow}>
                <Text style={s.rowLabel}>{r.label}</Text>
                <Text style={s.rowVal}>{formatIdr(r.val)}</Text>
              </View>
              <View style={s.barTrack}>
                <View style={[s.barFill, { width: `${pct}%` }]} />
              </View>
            </View>
          );
        })}
      </View>

      <View style={s.card}>
        <Text style={s.h2}>Antrean Persetujuan Manajer</Text>
        {approvals.length === 0 ? (
          <EmptyState title="Tidak ada persetujuan tertunda" detail="Permintaan diskon, void, atau pengembalian dana akan tampil di sini." />
        ) : (
          approvals.map(a => (
            <View key={a.id} style={s.orderRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{a.action_type}</Text>
                <Text style={s.muted}>{a.reason || 'Menunggu verifikasi'}</Text>
              </View>
              {a.status === 'PENDING' && onApprove && onReject && (
                <View style={s.inlineBtns}>
                  <Pressable style={s.btnSmall} onPress={() => onApprove(a.id)}><Text style={s.btnWhiteTxt}>Setuju</Text></Pressable>
                  <Pressable style={s.btnSmallAccent} onPress={() => onReject(a.id)}><Text style={s.btnWhiteTxt}>Tolak</Text></Pressable>
                </View>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  pad: { padding: 14, gap: 14, paddingBottom: 32 },
  dapurHero: { backgroundColor: webTokens.customer.heroBg, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroEyebrow: { color: webTokens.customer.heroEyebrow, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 4 },
  heroSub: { color: webTokens.customer.heroSub, fontSize: 12, marginTop: 4 },
  heroThumb: { width: 72, height: 72, borderRadius: 14 },
  catRow: { gap: 8, paddingVertical: 4 },
  catPill: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: tokens.line, justifyContent: 'center' },
  catPillOn: { backgroundColor: webTokens.customer.primary, borderColor: webTokens.customer.primary },
  catTxt: { fontSize: 13, fontWeight: '700', color: tokens.ink },
  catTxtOn: { color: '#FFFFFF' },
  foodGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  cartBar: { backgroundColor: webTokens.ops.checkoutTotalBg, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cartMeta: { color: '#C5D1CC', fontSize: 12 },
  cartTotal: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: tokens.line, padding: 14, gap: 10 },
  h2: { fontSize: 16, fontWeight: '800', color: tokens.ink },
  muted: { fontSize: 13, color: tokens.muted },
  tableGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', backgroundColor: webTokens.ops.floorAreaBg, borderRadius: 12, padding: 10 },
  orderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: tokens.line, paddingTop: 10, gap: 8 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: tokens.ink },
  inlineBtns: { flexDirection: 'row', gap: 6 },
  btnPrimary: { minHeight: 48, borderRadius: 10, backgroundColor: webTokens.ops.primary, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  btnAccent: { minHeight: 44, borderRadius: 10, backgroundColor: webTokens.ops.accent, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  btnSmall: { minHeight: 40, borderRadius: 8, backgroundColor: webTokens.ops.primary, justifyContent: 'center', paddingHorizontal: 12 },
  btnSmallAccent: { minHeight: 40, borderRadius: 8, backgroundColor: webTokens.ops.accent, justifyContent: 'center', paddingHorizontal: 12 },
  btnGhost: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: tokens.line, justifyContent: 'center', alignItems: 'center' },
  btnGhostTxt: { color: tokens.ink, fontWeight: '700' },
  btnWhiteTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  btnDisabled: { opacity: 0.45 },
  kdsLane: { backgroundColor: webTokens.kds.laneQueuedBg, borderWidth: 1, borderColor: webTokens.kds.laneQueuedBorder, borderRadius: 14, padding: 12, gap: 10 },
  kdsLaneHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kdsLaneTitle: { color: webTokens.kds.text, fontSize: 16, fontWeight: '800' },
  kdsCount: { backgroundColor: webTokens.kds.countQueuedBg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  kdsCountTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  kdsEmpty: { color: webTokens.kds.muted, fontSize: 13 },
  kdsTicket: { backgroundColor: webTokens.kds.ticketPaper, borderRadius: 12, overflow: 'hidden' },
  kdsStrip: { paddingHorizontal: 12, paddingVertical: 8 },
  kdsStripTxt: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  kdsBody: { padding: 12, gap: 8 },
  kdsItem: { color: webTokens.kds.ticketInk, fontSize: 15, fontWeight: '700' },
  kdsBtn: { minHeight: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 4 },
  payCard: { borderWidth: 1, borderColor: tokens.line, borderRadius: 12, padding: 12, gap: 10 },
  checkoutTotal: { backgroundColor: webTokens.ops.checkoutTotalBg, borderRadius: 10, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkoutCode: { color: '#D3DDD8', fontWeight: '700', fontSize: 13 },
  checkoutAmt: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
  changeBox: { backgroundColor: webTokens.ops.changeBg, borderRadius: 8, padding: 10 },
  changeTxt: { color: webTokens.ops.changeInk, fontWeight: '800', fontSize: 14 },
  ownerHero: { backgroundColor: webTokens.owner.heroBg, borderRadius: 16, padding: 18, gap: 4 },
  ownerTotal: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 },
  splitRow: { flexDirection: 'row', justifyContent: 'space-between' },
  rowLabel: { color: tokens.muted, fontSize: 13 },
  rowVal: { color: tokens.ink, fontSize: 13, fontWeight: '700' },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: webTokens.owner.barTrack, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: webTokens.owner.barFill },
});
