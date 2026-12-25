// CP18a: Faithful native reconstruction of the TAVORA Operations Cashier POS workspace.
// Mirrors apps/ops-lab/style.css (EA11 / EA15 / EA24 / EA25):
// - Dark #202829 tavora OPERATIONS bar, dark #243B34 primary KPI tile
// - Image-led POS catalog with real food photography & in-cart badges
// - Terracotta #BD462F bill-request section + sage #537E6D open-bills section with #EEF3EE summary
// - EA11 cash checkout sheet (#282B26 total block, #F8EBE5 cash method, 2x2 quick denominations, #EAF1E8 change)
// - Thermal receipt preview & multi-shift opening/closing reconciliation with large-amount warning

import React, { useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import {
  calculateOrderTotals,
  formatRupiah,
  parseCashAmount,
  priceSelection,
  quickCashDenominations,
  SIM_CATEGORIES,
  SIM_MENU,
  SIM_RESTAURANT,
  SIM_TABLES,
  type CartSelectionInput,
  type SimMenuItem,
} from './sim-catalog';
import type { RestaurantSimEngine, SimOrder, SimSnapshot } from './sim-engine';
import { getCategoryStageBg, getMenuImage } from './menu-assets';
import {
  ActionButton,
  ds,
  EmptyState,
  FoodPhoto,
  InputField,
  OpsHeaderBar,
  orderStatusMeta,
  ReceiptPreview,
  SafeBottomSpacer,
  SegmentedTabs,
  SheetModal,
  StatusPill,
  StickyFooter,
  ToastBanner,
  TotalsBreakdown,
  webTokens,
} from './design-system';
import { ItemConfigModal } from './sim-item-modal';

type CashierTab = 'pos' | 'bills' | 'history' | 'shift';

export function CashierWorkspace({
  snapshot,
  error,
  act,
  qaTrigger,
}: {
  snapshot: SimSnapshot;
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
  qaTrigger: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;
  const cols = width >= 960 ? 3 : 2;
  const cardWidth = cols === 3 ? '31.7%' : '48.2%';

  const [tab, setTab] = useState<CashierTab>(snapshot.activeShift ? 'pos' : 'shift');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartSelectionInput[]>([]);
  const [orderNote, setOrderNote] = useState<string>('');
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [cartSheetOpen, setCartSheetOpen] = useState<boolean>(false);
  const [holdLabel, setHoldLabel] = useState<string>('');
  const [payingOrder, setPayingOrder] = useState<SimOrder | null>(null);
  const [cashInput, setCashInput] = useState<string>('');
  const [cancelReason, setCancelReason] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<SimOrder | null>(null);
  const [openingInput, setOpeningInput] = useState<string>('500000');
  const [closingCashInput, setClosingCashInput] = useState<string>('');
  const [closingReason, setClosingReason] = useState<string>('');
  const [toast, setToast] = useState<string>('');

  const activeShift = snapshot.activeShift;
  const unpaidOrders = useMemo(
    () => snapshot.orders.filter(o => !['PAID', 'CANCELLED'].includes(o.status)),
    [snapshot.orders],
  );
  const billRequestedOrders = unpaidOrders.filter(o => o.status === 'BILL_REQUESTED');
  const otherOpenOrders = unpaidOrders.filter(o => o.status !== 'BILL_REQUESTED');
  const openBillsTotal = unpaidOrders.reduce((s, o) => s + o.totals.total, 0);
  const availableTables = snapshot.tables.filter(t => !t.occupied).length;
  const historyOrders = useMemo(
    () => snapshot.orders.filter(o => o.status === 'PAID' || o.status === 'CANCELLED'),
    [snapshot.orders],
  );

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIM_MENU.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    });
  }, [categoryId, query]);

  const itemCountInCart = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cart) map[c.itemId] = (map[c.itemId] ?? 0) + c.qty;
    return map;
  }, [cart]);

  const pricedCart = useMemo(() => cart.map(priceSelection), [cart]);
  const cartTotals = useMemo(
    () => (pricedCart.length > 0 ? calculateOrderTotals(pricedCart, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps) : null),
    [pricedCart],
  );
  const cartQty = cart.reduce((s, l) => s + l.qty, 0);

  function addToCart(sel: CartSelectionInput) {
    setCart(prev => [...prev, sel]);
    setToast('');
  }

  function adjustCartQty(idx: number, delta: number) {
    setCart(prev => {
      const target = prev[idx];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line));
    });
  }

  async function submitPosOrder(goPay: boolean) {
    if (!cart.length) return;
    const order = await act(e =>
      e.createOrder({
        actorRole: 'cashier',
        source: 'CASHIER',
        tableId: selectedTableId,
        note: orderNote,
        selections: cart,
        sendToKitchen: !goPay,
        commandId: Crypto.randomUUID(),
      }),
    );
    if (order) {
      setCart([]);
      setOrderNote('');
      setCartSheetOpen(false);
      if (goPay) {
        setPayingOrder(order);
        setCashInput(String(order.totals.total));
      } else {
        setToast(`Pesanan ${order.orderCode} dikirim ke dapur.`);
      }
    }
  }

  async function handleHoldCart() {
    if (!cart.length) return;
    const label =
      holdLabel.trim() ||
      (selectedTableId ? SIM_TABLES.find(t => t.id === selectedTableId)?.name ?? 'Draft' : `Draft ${snapshot.heldCarts.length + 1}`);
    const held = await act(e =>
      e.holdCart({
        actorRole: 'cashier',
        label,
        tableId: selectedTableId,
        note: orderNote,
        selections: cart,
      }),
    );
    if (held) {
      setCart([]);
      setOrderNote('');
      setHoldLabel('');
      setCartSheetOpen(false);
      setToast(`Keranjang "${held.label}" ditahan.`);
    }
  }

  async function handleRecallHeld(heldId: string) {
    if (cart.length > 0) {
      Alert.alert('Keranjang Aktif Terisi', 'Kosongkan atau tahan keranjang aktif terlebih dahulu.');
      return;
    }
    const recalled = await act(e => e.recallHeldCart({ actorRole: 'cashier', heldId }));
    if (recalled) {
      setCart(
        recalled.lines.map(l => ({
          itemId: l.itemId,
          qty: l.qty,
          variantId: l.variantId,
          optionIds: l.optionIds,
          note: l.note,
        })),
      );
      setSelectedTableId(recalled.tableId);
      setOrderNote(recalled.note);
      setTab('pos');
      setCartSheetOpen(true);
    }
  }

  async function handleOpenShift() {
    if (!/^\d+$/.test(openingInput.trim())) return;
    const amount = Number(openingInput.trim());
    const proceed = async () => {
      const opened = await act(e => e.openShift({ actorRole: 'cashier', openingCash: amount, commandId: Crypto.randomUUID() }));
      if (opened) {
        setToast(`Shift ${opened.shiftCode} dibuka · Modal ${formatRupiah(opened.openingCash)}.`);
        setTab('pos');
      }
    };
    if (amount > SIM_RESTAURANT.largeOpeningWarningIdr) {
      Alert.alert(
        'Konfirmasi Modal Awal Besar',
        `Modal awal ${formatRupiah(amount)} sangat besar. Pastikan nominal sudah sesuai uang kas di laci.`,
        [
          { text: 'Periksa Lagi', style: 'cancel' },
          { text: 'Ya, Buka Shift', onPress: () => void proceed() },
        ],
      );
      return;
    }
    await proceed();
  }

  async function handleCloseShift() {
    if (!activeShift || !/^\d+$/.test(closingCashInput.trim())) return;
    const actualCash = Number(closingCashInput.trim());
    const variance = actualCash - activeShift.expectedCash;
    Alert.alert(
      `Tutup ${activeShift.shiftCode}?`,
      `Kas diharapkan: ${formatRupiah(activeShift.expectedCash)}\nKas fisik: ${formatRupiah(actualCash)}\nSelisih: ${formatRupiah(variance)}\n\nRiwayat transaksi tetap tersimpan dan Anda dapat membuka shift baru setelahnya.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Tutup Shift',
          onPress: () => {
            void act(e =>
              e.closeShift({
                actorRole: 'cashier',
                actualCash,
                reason: closingReason.trim(),
                commandId: Crypto.randomUUID(),
              }),
            ).then(closed => {
              if (closed) {
                setClosingCashInput('');
                setClosingReason('');
                setToast(`Shift ${closed.shiftCode} ditutup · Selisih ${formatRupiah(closed.variance ?? 0)}.`);
              }
            });
          },
        },
      ],
    );
  }

  const cashCheck = payingOrder ? parseCashAmount(cashInput, payingOrder.totals.total) : null;

  async function handleCompletePayment() {
    if (!payingOrder || !cashCheck?.ok) return;
    const paid = await act(e =>
      e.payOrder({
        actorRole: 'cashier',
        orderId: payingOrder.id,
        cashReceived: cashCheck.value,
        commandId: Crypto.randomUUID(),
      }),
    );
    if (paid) {
      setPayingOrder(null);
      setCashInput('');
      setCancelReason('');
      setReceiptOrder(paid);
      setToast(`Pembayaran ${paid.orderCode} lunas (${paid.payment?.receiptCode}).`);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.ops.canvas }}>
      <OpsHeaderBar
        workspaceLabel="OPERATIONS"
        roleLabel={`Kasir · ${activeShift ? `${activeShift.shiftCode} Aktif` : 'Shift Belum Dibuka'}`}
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'pos', label: 'Kasir POS', count: cartQty },
          { key: 'bills', label: 'Tagihan', count: unpaidOrders.length },
          { key: 'history', label: 'Riwayat', count: historyOrders.length },
          { key: 'shift', label: activeShift ? activeShift.shiftCode : 'Buka Shift' },
        ]}
      />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, gap: 14 }}>
        {/* EA15 3-tile Cashier Summary Strip (cashier_mobile.png) */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, backgroundColor: webTokens.ops.darkKpi, borderRadius: 12, padding: 12, gap: 2 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {billRequestedOrders.length}
            </Text>
            <Text style={{ color: webTokens.ops.darkKpiSub, fontSize: 11, fontWeight: '600' }}>Minta tagihan</Text>
          </View>
          <View style={[ds.panel, { flex: 1, padding: 12, gap: 2, borderRadius: 12 }]}>
            <Text style={{ color: webTokens.ops.ink, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {unpaidOrders.length}
            </Text>
            <Text style={{ color: webTokens.ops.muted, fontSize: 11, fontWeight: '600' }}>Tagihan terbuka</Text>
          </View>
          <View style={[ds.panel, { flex: 1, padding: 12, gap: 2, borderRadius: 12 }]}>
            <Text style={{ color: webTokens.ops.ink, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {availableTables}
            </Text>
            <Text style={{ color: webTokens.ops.muted, fontSize: 11, fontWeight: '600' }}>Meja tersedia</Text>
          </View>
        </View>

        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {tab === 'pos' && (
          <>
            {!activeShift ? (
              <EmptyState
                title="Shift Kasir Belum Dibuka"
                subtitle="Buka shift terlebih dahulu dengan modal kas awal untuk mulai menerima pesanan dan pembayaran."
                actionLabel="Buka Shift Sekarang"
                onAction={() => setTab('shift')}
              />
            ) : (
              <>
                <View style={[ds.panel, { padding: 12, gap: 10 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.sectionTitle}>Katalog POS</Text>
                    <Text style={ds.muted}>{filteredMenu.length} menu</Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#F7F9F6',
                      borderWidth: 1,
                      borderColor: '#D4DDD6',
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      minHeight: 44,
                    }}
                  >
                    <Text style={{ color: webTokens.ops.muted, marginRight: 6 }}>⌕</Text>
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Cari menu atau SKU…"
                      placeholderTextColor="#7A847E"
                      style={{ flex: 1, fontSize: 13, color: webTokens.ops.ink, paddingVertical: 8 }}
                    />
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {[{ id: 'all', name: 'Semua' }, ...SIM_CATEGORIES].map(cat => {
                      const sel = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => setCategoryId(cat.id)}
                          style={{
                            paddingHorizontal: 13,
                            paddingVertical: 7,
                            borderRadius: 9,
                            backgroundColor: sel ? webTokens.ops.primary : '#F5F5F1',
                            borderWidth: 1,
                            borderColor: sel ? webTokens.ops.primary : '#E2E5DF',
                          }}
                        >
                          <Text style={{ color: sel ? '#FFFFFF' : webTokens.ops.ink, fontSize: 12, fontWeight: '700' }}>
                            {cat.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Pressable
                      onPress={() => setSelectedTableId(null)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor: selectedTableId === null ? webTokens.ops.accentSoft : '#F5F5F1',
                        borderWidth: 1,
                        borderColor: selectedTableId === null ? webTokens.ops.accent : '#E2E5DF',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: selectedTableId === null ? '#8E2E1B' : webTokens.ops.muted }}>
                        Bawa Pulang
                      </Text>
                    </Pressable>
                    {SIM_TABLES.map(t => {
                      const sel = selectedTableId === t.id;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => setSelectedTableId(t.id)}
                          style={{
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: sel ? '#DCECE0' : '#F5F5F1',
                            borderWidth: 1,
                            borderColor: sel ? '#315E44' : '#E2E5DF',
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: sel ? '#264C35' : webTokens.ops.muted }}>{t.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Image-led POS grid matching ops-lab EA24/EA25 .product-choice */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {filteredMenu.map(item => {
                      const inCart = itemCountInCart[item.id] ?? 0;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => setConfigItem(item)}
                          style={{
                            width: cardWidth,
                            backgroundColor: inCart > 0 ? '#EFF5EE' : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: inCart > 0 ? '#64866A' : '#E0E5DF',
                            borderRadius: 13,
                            padding: 8,
                            gap: 6,
                            justifyContent: 'space-between',
                          }}
                        >
                          <View
                            style={{
                              width: '100%',
                              height: isTablet ? 104 : 88,
                              borderRadius: 9,
                              backgroundColor: getCategoryStageBg(item.categoryId),
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 6,
                              position: 'relative',
                            }}
                          >
                            {inCart > 0 && (
                              <View
                                style={{
                                  position: 'absolute',
                                  top: 5,
                                  left: 5,
                                  zIndex: 2,
                                  backgroundColor: '#254B38',
                                  borderRadius: 6,
                                  paddingHorizontal: 6,
                                  paddingVertical: 2,
                                }}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{inCart}×</Text>
                              </View>
                            )}
                            <Image source={getMenuImage(item.id)} style={{ width: '92%', height: '92%' }} resizeMode="contain" />
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: webTokens.ops.ink }} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <View style={ds.rowBetween}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#43584B', fontVariant: ['tabular-nums'] }}>
                              {formatRupiah(item.price)}
                            </Text>
                            <Pressable
                              onPress={() => addToCart({ itemId: item.id, qty: 1, variantId: item.variants[0]?.id ?? null, optionIds: [] })}
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                backgroundColor: webTokens.ops.primary,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 18, lineHeight: 20 }}>+</Text>
                            </Pressable>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {snapshot.heldCarts.length > 0 && (
                  <View style={[ds.panel, { gap: 8 }]}>
                    <Text style={ds.sectionTitle}>Keranjang Tertahan ({snapshot.heldCarts.length})</Text>
                    {snapshot.heldCarts.map(h => (
                      <View key={h.id} style={[ds.rowBetween, { paddingVertical: 8, borderTopWidth: 1, borderColor: webTokens.ops.line }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>{h.label}</Text>
                          <Text style={ds.muted}>
                            {h.lines.reduce((s, l) => s + l.qty, 0)} item · {formatRupiah(h.totals.total)}
                          </Text>
                        </View>
                        <View style={ds.row}>
                          <ActionButton label="Panggil" variant="secondary" compact onPress={() => void handleRecallHeld(h.id)} />
                          <ActionButton
                            label="Hapus"
                            variant="danger"
                            compact
                            onPress={() => void act(e => e.discardHeldCart({ actorRole: 'cashier', heldId: h.id }))}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        )}

        {tab === 'bills' && (
          <>
            {/* Permintaan Tagihan (border-top: 4px solid #BD462F matching cashier_mobile.png) */}
            {billRequestedOrders.length > 0 && (
              <View style={[ds.panel, { borderTopWidth: 4, borderTopColor: webTokens.ops.inboxAccent, gap: 10 }]}>
                <Text style={ds.sectionTitle}>Permintaan Tagihan ({billRequestedOrders.length})</Text>
                {billRequestedOrders.map(order => (
                  <View
                    key={order.id}
                    style={{
                      backgroundColor: '#FAFAF7',
                      borderWidth: 1,
                      borderColor: '#E9E9E4',
                      borderLeftWidth: 3,
                      borderLeftColor: webTokens.ops.inboxAccent,
                      borderRadius: 10,
                      padding: 13,
                      gap: 8,
                    }}
                  >
                    <View style={ds.rowBetween}>
                      <Text style={ds.sectionTitle}>
                        {order.tableName ?? 'Bawa Pulang'} · {order.orderCode}
                      </Text>
                      <StatusPill label="Minta Tagihan" tone="warning" />
                    </View>
                    {order.items.map(i => (
                      <View key={i.id} style={ds.rowBetween}>
                        <Text style={ds.body}>
                          {i.qty}× {i.name}
                        </Text>
                        <Text style={ds.muted}>{formatRupiah(i.lineTotal)}</Text>
                      </View>
                    ))}
                    <View style={ds.rowBetween}>
                      <Text style={ds.moneyLg}>{formatRupiah(order.totals.total)}</Text>
                      <ActionButton
                        label="Selesaikan Pembayaran"
                        variant="accent"
                        compact
                        disabled={!activeShift}
                        onPress={() => {
                          setPayingOrder(order);
                          setCashInput(String(order.totals.total));
                          setCancelReason('');
                        }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Tagihan Terbuka (border-top: 4px solid #537E6D + #EEF3EE summary matching cashier_mobile.png) */}
            <View style={[ds.panel, { borderTopWidth: 4, borderTopColor: webTokens.ops.billsAccent, gap: 10 }]}>
              <Text style={ds.sectionTitle}>Tagihan Terbuka</Text>
              <View
                style={{
                  backgroundColor: webTokens.ops.billSummaryBg,
                  borderRadius: 10,
                  padding: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: webTokens.ops.billSummaryInk, fontSize: 12, fontWeight: '600' }}>
                  Total seluruh tagihan aktif
                </Text>
                <Text style={{ color: webTokens.ops.billSummaryInk, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(openBillsTotal)}
                </Text>
              </View>

              {unpaidOrders.length === 0 ? (
                <EmptyState title="Tidak Ada Tagihan Terbuka" subtitle="Pesanan dari pelanggan, pelayan, atau kasir akan muncul di sini." />
              ) : (
                otherOpenOrders.map(order => {
                  const st = orderStatusMeta(order.status);
                  return (
                    <View
                      key={order.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        paddingVertical: 12,
                        borderBottomWidth: 1,
                        borderColor: '#E2E8E4',
                      }}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: webTokens.ops.ink }}>
                          {order.tableName ?? 'Bawa Pulang'} · {order.orderCode}
                        </Text>
                        <Text style={ds.muted}>
                          {order.items.reduce((s, i) => s + i.qty, 0)} item · {st.label}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 5 }}>
                        <Text style={{ fontSize: 17, fontWeight: '800', color: webTokens.ops.ink, fontVariant: ['tabular-nums'] }}>
                          {formatRupiah(order.totals.total)}
                        </Text>
                        <Pressable
                          disabled={!activeShift}
                          onPress={() => {
                            setPayingOrder(order);
                            setCashInput(String(order.totals.total));
                            setCancelReason('');
                          }}
                        >
                          <Text style={{ color: '#2B5B45', fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' }}>
                            Bayar tagihan
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}

        {tab === 'history' && (
          <>
            {historyOrders.length === 0 ? (
              <EmptyState title="Belum Ada Riwayat Transaksi" subtitle="Transaksi yang sudah lunas atau dibatalkan akan tercatat permanen di sini." />
            ) : (
              historyOrders.map(order => {
                const st = orderStatusMeta(order.status);
                return (
                  <View key={order.id} style={[ds.panel, { gap: 8 }]}>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.sectionTitle}>
                          {order.orderCode} {order.payment ? `· ${order.payment.receiptCode}` : ''}
                        </Text>
                        <Text style={ds.muted}>
                          {order.tableName ?? 'Bawa Pulang'} · {new Date(order.updatedAt).toLocaleString('id-ID')}
                        </Text>
                      </View>
                      <StatusPill label={st.label} tone={st.tone} />
                    </View>
                    <View style={ds.rowBetween}>
                      <Text style={ds.money}>{formatRupiah(order.totals.total)}</Text>
                      {order.status === 'PAID' && (
                        <ActionButton label="Lihat Struk" variant="secondary" compact onPress={() => setReceiptOrder(order)} />
                      )}
                    </View>
                    {order.cancelReason && <Text style={[ds.muted, { color: webTokens.semantic.danger }]}>Alasan batal: {order.cancelReason}</Text>}
                  </View>
                );
              })
            )}
          </>
        )}

        {tab === 'shift' && (
          <View style={{ gap: 12 }}>
            {!activeShift ? (
              <View style={[ds.panel, { gap: 12 }]}>
                <Text style={ds.sectionTitle}>Buka Shift Kasir Baru</Text>
                <Text style={ds.muted}>
                  Masukkan modal kas awal di laci. Riwayat shift dan transaksi sebelumnya tetap tersimpan.
                </Text>
                <InputField
                  label="Modal Kas Awal (Rp)"
                  keyboardType="number-pad"
                  value={openingInput}
                  onChangeText={setOpeningInput}
                  placeholder="500000"
                  hint={
                    /^\d+$/.test(openingInput.trim())
                      ? `Terbaca: ${formatRupiah(Number(openingInput.trim()))}`
                      : 'Masukkan angka bulat tanpa titik atau koma.'
                  }
                />
                {/^\d+$/.test(openingInput.trim()) && Number(openingInput.trim()) > SIM_RESTAURANT.largeOpeningWarningIdr && (
                  <View style={ds.bannerWarn}>
                    <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '700' }}>
                      Nominal sangat besar ({formatRupiah(Number(openingInput.trim()))}). Sistem akan meminta konfirmasi sebelum membuka shift.
                    </Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[200000, 500000, 1000000].map(preset => (
                    <ActionButton key={preset} label={formatRupiah(preset)} variant="secondary" compact onPress={() => setOpeningInput(String(preset))} />
                  ))}
                </View>
                <ActionButton
                  label="Buka Shift Kasir"
                  disabled={!/^\d+$/.test(openingInput.trim())}
                  onPress={() => void handleOpenShift()}
                />
              </View>
            ) : (
              <View style={[ds.panel, { gap: 12 }]}>
                <View style={ds.rowBetween}>
                  <Text style={ds.sectionTitle}>Shift Aktif · {activeShift.shiftCode}</Text>
                  <StatusPill label="Terbuka" tone="success" />
                </View>
                <View style={{ backgroundColor: '#F3F5EF', borderRadius: 10, padding: 12, gap: 6 }}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Modal Awal</Text>
                    <Text style={ds.money}>{formatRupiah(activeShift.openingCash)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penjualan Tunai Shift Ini</Text>
                    <Text style={ds.money}>{formatRupiah(activeShift.cashSales)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={[ds.body, { fontWeight: '700' }]}>Kas Diharapkan di Laci</Text>
                    <Text style={[ds.moneyLg, { color: webTokens.ops.primary }]}>{formatRupiah(activeShift.expectedCash)}</Text>
                  </View>
                </View>
                {unpaidOrders.length > 0 && (
                  <View style={ds.bannerWarn}>
                    <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '600' }}>
                      Selesaikan {unpaidOrders.length} tagihan terbuka sebelum menutup shift.
                    </Text>
                  </View>
                )}
                <InputField
                  label="Kas Fisik Dihitung (Rp)"
                  keyboardType="number-pad"
                  value={closingCashInput}
                  onChangeText={setClosingCashInput}
                  placeholder={String(activeShift.expectedCash)}
                  hint={
                    /^\d+$/.test(closingCashInput.trim())
                      ? `Selisih kas: ${formatRupiah(Number(closingCashInput.trim()) - activeShift.expectedCash)}`
                      : 'Hitung uang tunai di laci lalu masukkan nominal bulat.'
                  }
                />
                <ActionButton
                  label={`Isi Sesuai Kas Diharapkan (${formatRupiah(activeShift.expectedCash)})`}
                  variant="secondary"
                  compact
                  onPress={() => setClosingCashInput(String(activeShift.expectedCash))}
                />
                <InputField
                  label="Catatan Penutupan Shift"
                  value={closingReason}
                  onChangeText={setClosingReason}
                  placeholder="Contoh: Tutup shift sore, kas sesuai"
                />
                <ActionButton
                  label={`Tutup & Rekonsiliasi ${activeShift.shiftCode}`}
                  variant="danger"
                  disabled={
                    !/^\d+$/.test(closingCashInput.trim()) ||
                    closingReason.trim().length < 3 ||
                    unpaidOrders.length > 0 ||
                    snapshot.heldCarts.length > 0
                  }
                  onPress={() => void handleCloseShift()}
                />
              </View>
            )}

            {snapshot.shifts.length > 0 && (
              <View style={[ds.panel, { gap: 8 }]}>
                <Text style={ds.sectionTitle}>Riwayat Shift ({snapshot.shifts.length})</Text>
                {snapshot.shifts.map(sh => (
                  <View key={sh.id} style={{ paddingTop: 8, borderTopWidth: 1, borderColor: webTokens.ops.line, gap: 3 }}>
                    <View style={ds.rowBetween}>
                      <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>{sh.shiftCode}</Text>
                      <StatusPill label={sh.status === 'OPEN' ? 'Aktif' : 'Ditutup'} tone={sh.status === 'OPEN' ? 'success' : 'neutral'} />
                    </View>
                    <Text style={ds.muted}>
                      Modal {formatRupiah(sh.openingCash)} · Penjualan {formatRupiah(sh.cashSales)} · Diharapkan {formatRupiah(sh.expectedCash)}
                    </Text>
                    {sh.status === 'CLOSED' && (
                      <Text style={ds.muted}>
                        Kas fisik {formatRupiah(sh.actualCash ?? 0)} · Selisih {formatRupiah(sh.variance ?? 0)}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <SafeBottomSpacer extra={cartQty > 0 && tab === 'pos' ? 76 : 16} />
      </ScrollView>

      {tab === 'pos' && activeShift && cartQty > 0 && cartTotals && (
        <StickyFooter>
          <Pressable
            onPress={() => setCartSheetOpen(true)}
            style={[ds.btnPrimary, { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 }]}
          >
            <Text style={ds.btnPrimaryText}>Keranjang Kasir ({cartQty} item)</Text>
            <Text style={ds.btnPrimaryText}>{formatRupiah(cartTotals.total)} →</Text>
          </Pressable>
        </StickyFooter>
      )}

      <ItemConfigModal item={configItem} onClose={() => setConfigItem(null)} onAdd={addToCart} />

      <SheetModal visible={cartSheetOpen} title="Keranjang Kasir" onClose={() => setCartSheetOpen(false)}>
        {pricedCart.length === 0 ? (
          <Text style={ds.muted}>Keranjang kosong.</Text>
        ) : (
          <>
            {pricedCart.map((line, idx) => (
              <View key={`${line.itemId}-${idx}`} style={[ds.rowBetween, { paddingVertical: 8, borderBottomWidth: 1, borderColor: webTokens.ops.line }]}>
                <FoodPhoto itemId={line.itemId} size={44} radius={9} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>
                    {line.name}
                    {line.variantName ? ` (${line.variantName})` : ''}
                  </Text>
                  {line.optionNames.length > 0 && <Text style={ds.muted}>+ {line.optionNames.join(', ')}</Text>}
                  <Text style={[ds.money, { color: webTokens.ops.primary, fontSize: 13 }]}>{formatRupiah(line.lineTotal)}</Text>
                </View>
                <View style={ds.row}>
                  <ActionButton label="−" variant="secondary" compact onPress={() => adjustCartQty(idx, -1)} />
                  <Text style={[ds.money, { minWidth: 20, textAlign: 'center' }]}>{line.qty}</Text>
                  <ActionButton label="+" variant="secondary" compact onPress={() => adjustCartQty(idx, 1)} />
                </View>
              </View>
            ))}
            <InputField label="Catatan Pesanan" value={orderNote} onChangeText={setOrderNote} placeholder="Catatan umum untuk dapur…" />
            {cartTotals && <TotalsBreakdown totals={cartTotals} darkGrand />}
            <ActionButton label="Bayar Langsung (Tunai)" variant="accent" onPress={() => void submitPosOrder(true)} />
            <ActionButton label="Kirim ke Dapur (Buka Tagihan)" onPress={() => void submitPosOrder(false)} />
            <View style={ds.divider} />
            <InputField label="Tahan Keranjang (Referensi)" value={holdLabel} onChangeText={setHoldLabel} placeholder="Contoh: Tamu Meja 02" />
            <View style={ds.rowBetween}>
              <ActionButton label="Tahan Keranjang" variant="secondary" onPress={() => void handleHoldCart()} style={{ flex: 1 }} />
              <ActionButton label="Kosongkan" variant="danger" onPress={() => { setCart([]); setCartSheetOpen(false); }} />
            </View>
          </>
        )}
      </SheetModal>

      {/* EA11 Cash Checkout Sheet */}
      <SheetModal visible={!!payingOrder} title={payingOrder ? `Pembayaran · ${payingOrder.orderCode}` : ''} onClose={() => setPayingOrder(null)}>
        {payingOrder && (
          <>
            <TotalsBreakdown totals={payingOrder.totals} darkGrand />
            <View
              style={{
                backgroundColor: webTokens.ops.cashMethodBg,
                borderWidth: 1,
                borderColor: webTokens.ops.cashMethodBorder,
                borderRadius: 14,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#A34330', fontWeight: '800', fontSize: 14 }}>Rp</Text>
              </View>
              <View>
                <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>Pembayaran Tunai</Text>
                <Text style={ds.muted}>Pencatatan kas lokal dengan struk otomatis</Text>
              </View>
            </View>

            <InputField
              label="Uang Tunai Diterima (Rp)"
              keyboardType="number-pad"
              value={cashInput}
              onChangeText={setCashInput}
              style={{ fontSize: 22, fontWeight: '700', minHeight: 56 }}
              error={cashInput && cashCheck && !cashCheck.ok ? cashCheck.error : undefined}
            />

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {quickCashDenominations(payingOrder.totals.total).map(amt => {
                const selected = cashInput === String(amt);
                return (
                  <Pressable
                    key={amt}
                    onPress={() => setCashInput(String(amt))}
                    style={{
                      width: '48.4%',
                      minHeight: 44,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: selected ? '#CF8E7E' : '#E1E3DA',
                      backgroundColor: selected ? '#FAE9E2' : '#F6F6F2',
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 8,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#A33E29' : '#30322D', fontVariant: ['tabular-nums'] }}>
                      {amt === payingOrder.totals.total ? `Uang Pas (${formatRupiah(amt)})` : formatRupiah(amt)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {cashCheck?.ok && (
              <View
                style={{
                  backgroundColor: webTokens.ops.changeBg,
                  borderRadius: 12,
                  padding: 15,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: webTokens.ops.changeInk, fontSize: 13, fontWeight: '700' }}>Kembalian</Text>
                <Text style={{ color: webTokens.ops.changeInk, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(cashCheck.value - payingOrder.totals.total)}
                </Text>
              </View>
            )}

            <ActionButton
              label="Konfirmasi Pembayaran Tunai"
              variant="accent"
              disabled={!cashCheck?.ok}
              onPress={() => void handleCompletePayment()}
              style={{ minHeight: 52 }}
            />

            <View style={ds.divider} />
            <InputField label="Alasan Pembatalan (jika batal)" value={cancelReason} onChangeText={setCancelReason} placeholder="Minimal 3 karakter" />
            <ActionButton
              label="Batalkan Pesanan"
              variant="danger"
              disabled={cancelReason.trim().length < 3}
              onPress={() => {
                void act(e =>
                  e.cancelOrder({
                    actorRole: 'cashier',
                    orderId: payingOrder.id,
                    reason: cancelReason.trim(),
                    commandId: Crypto.randomUUID(),
                  }),
                ).then(res => {
                  if (res) {
                    setPayingOrder(null);
                    setToast(`Pesanan ${res.orderCode} dibatalkan.`);
                  }
                });
              }}
            />
          </>
        )}
      </SheetModal>

      <SheetModal visible={!!receiptOrder} title="Struk Pembayaran" onClose={() => setReceiptOrder(null)}>
        {receiptOrder && <ReceiptPreview order={receiptOrder} />}
      </SheetModal>
    </View>
  );
}
