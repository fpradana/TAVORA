// CP18a + CP21 + CP22 + CP24: Refined TAVORA Operations Cashier POS workspace.
// - Non-clipping 4-tab bar (POS / Tagihan / Riwayat / Shift)
// - Formatted Indonesian CurrencyInput (thousands separators, exact integer digits)
// - Accessible TAVORA ConfirmDialog replacing native Alert.alert
// - Compact operational POS grid, clear Total Pembayaran label, QA-only expected-cash autofill guard,
//   and mandatory explanation for non-zero cash variance.

import React, { useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import {
  formatRupiah,
  parseCashAmount,
  quickCashDenominations,
  SIM_RESTAURANT,
  type CartSelectionInput,
  type SimMenuItem,
} from './sim-catalog';
import type { RestaurantSimEngine, SimOrder, SimSnapshot } from './sim-engine';
import { standaloneProfile } from './standalone-profile';
import { getCategoryStageBg, getMenuImage } from './menu-assets';
import {
  ActionButton,
  ConfirmDialog,
  CurrencyInput,
  ds,
  EmptyState,
  FoodPhoto,
  InputField,
  OpsHeaderBar,
  orderStatusMeta,
  ReceiptPreview,
  SafeBottomSpacer,
  SearchIcon,
  SegmentedTabs,
  SheetModal,
  StatusPill,
  StickyFooter,
  ToastBanner,
  TotalsBreakdown,
  webTokens,
} from './design-system';
import { useCartQuote } from './use-cart-quote';
import { ItemConfigModal } from './sim-item-modal';

type CashierTab = 'pos' | 'bills' | 'history' | 'shift';

export function CashierWorkspace({
  snapshot,
  error,
  act,
  qaTrigger,
  quoteCart,
}: {
  snapshot: SimSnapshot;
  quoteCart: RestaurantSimEngine['quoteCart'];
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
  qaTrigger: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;
  const cols = width >= 960 ? 4 : isTablet ? 3 : 2;
  const cardWidth = cols === 4 ? '23.4%' : cols === 3 ? '31.7%' : '48.2%';

  const [tab, setTab] = useState<CashierTab>(snapshot.activeShift ? 'pos' : 'shift');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [recalledHeldId,setRecalledHeldId]=useState<string|undefined>(undefined);
  const [cart, setCart] = useState<CartSelectionInput[]>([]);
  const [orderNote, setOrderNote] = useState<string>('');
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [cartSheetOpen, setCartSheetOpen] = useState<boolean>(false);
  const [holdLabel, setHoldLabel] = useState<string>('');
  const [payingOrder, setPayingOrder] = useState<SimOrder | null>(null);
  const [cashInput, setCashInput] = useState<string>('');
  const [cancelReason, setCancelReason] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<SimOrder | null>(null);
  const [openingInput, setOpeningInput] = useState<string>(snapshot.catalog.qa?'500000':'');
  const [operatorName, setOperatorName] = useState<string>(snapshot.catalog.qa?'Kasir QA':'');
  const [closingCashInput, setClosingCashInput] = useState<string>('');
  const [closingReason, setClosingReason] = useState<string>('');
  const [toast, setToast] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'primary' | 'accent' | 'danger';
    onConfirm: () => void;
  } | null>(null);

  // CP27/CP29: Stable command IDs across retries + in-flight tap guard.
  const inFlightRef = useRef<boolean>(false);
  const orderCmdRef = useRef<string | null>(null);
  const payCmdRef = useRef<{ orderId: string; id: string } | null>(null);
  const cancelCmdRef = useRef<{ orderId: string; id: string } | null>(null);
  const openShiftCmdRef = useRef<string | null>(null);
  const closeShiftCmdRef = useRef<{ shiftId: string; id: string } | null>(null);

  async function runGuarded(key: string, work: () => Promise<void>) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusyAction(key);
    try {
      await work();
    } finally {
      inFlightRef.current = false;
      setBusyAction(null);
    }
  }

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
    return snapshot.catalog.items.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    });
  }, [categoryId, query, snapshot.catalog.items]);

  const itemCountInCart = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cart) map[c.itemId] = (map[c.itemId] ?? 0) + c.qty;
    return map;
  }, [cart]);

  const quote = useCartQuote(cart,snapshot.catalog.version,quoteCart);
  const pricedCart = quote.quote?.lines ?? [];
  const cartTotals = quote.quote?.totals ?? null;
  const cartQty = cart.reduce((s, l) => s + l.qty, 0);

  function addToCart(sel: CartSelectionInput) {
    orderCmdRef.current = null;
    setCart(prev => [...prev, sel]);
    setToast('');
  }

  function adjustCartQty(idx: number, delta: number) {
    orderCmdRef.current = null;
    setCart(prev => {
      const target = prev[idx];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line));
    });
  }

  async function submitPosOrder(goPay: boolean) {
    if(!cartTotals) return;
    if (!cart.length) return;
    await runGuarded('pos-order', async () => {
      if (!orderCmdRef.current) orderCmdRef.current = Crypto.randomUUID();
      const order = await act(e =>
        e.createOrder({
          actorRole: 'cashier',
          source: 'CASHIER',
          tableId: selectedTableId,
          note: orderNote,
          selections: cart,
          heldCartId:recalledHeldId,
          sendToKitchen: !goPay,
          commandId: orderCmdRef.current!,
        }),
      );
      if (order) {
        orderCmdRef.current = null;
        setRecalledHeldId(undefined);
        setCart([]);
        setOrderNote('');
        setCartSheetOpen(false);
        if (goPay) {
          setPayingOrder(order);
          setCashInput(snapshot.catalog.qa?String(order.totals.total):'');
        } else {
          setToast(`Pesanan ${order.orderCode} dikirim ke dapur.`);
        }
      }
    });
  }

  async function handleHoldCart() {
    if (!cart.length) return;
    await runGuarded('hold-cart', async () => {
      const label =
        holdLabel.trim() ||
        (selectedTableId ? snapshot.tables.find(t => t.id === selectedTableId)?.name ?? 'Draft' : `Draft ${snapshot.heldCarts.length + 1}`);
      const held = await act(e =>
        e.holdCart({
          actorRole: 'cashier',
          label,
          tableId: selectedTableId,
          note: orderNote,
          selections: cart,
          heldCartId:recalledHeldId,
        }),
      );
      if (held) {
        orderCmdRef.current = null;
        setRecalledHeldId(undefined);
        setCart([]);
        setOrderNote('');
        setHoldLabel('');
        setCartSheetOpen(false);
        setToast(`Keranjang "${held.label}" ditahan.`);
      }
    });
  }

  async function handleRecallHeld(heldId: string) {
    if (cart.length > 0) {
      setToast('Kosongkan atau tahan keranjang aktif terlebih dahulu.');
      return;
    }
    await runGuarded('recall-held', async () => {
      const recalled = await act(e => e.recallHeldCart({ actorRole: 'cashier', heldId }));
      if (recalled) {
        setRecalledHeldId(snapshot.catalog.qa?undefined:recalled.id);
        orderCmdRef.current = null;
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
    });
  }

  async function performOpenShift(amount: number) {
    await runGuarded('open-shift', async () => {
      if (!openShiftCmdRef.current) openShiftCmdRef.current = Crypto.randomUUID();
      const opened = await act(e =>
        e.openShift({
          actorRole: 'cashier',
          openingCash: amount,
          operatorName: operatorName.trim() || undefined,
          commandId: openShiftCmdRef.current!,
        }),
      );
      if (opened) {
        openShiftCmdRef.current = null;
        setToast(`Shift ${opened.shiftCode} dibuka · Modal ${formatRupiah(opened.openingCash)}.`);
        setTab('pos');
      }
    });
  }

  function requestOpenShift() {
    if (!/^\d+$/.test(openingInput.trim())) return;
    const amount = Number(openingInput.trim());
    if (snapshot.catalog.qa && amount > SIM_RESTAURANT.largeOpeningWarningIdr) {
      setConfirmState({
        title: 'Konfirmasi Modal Awal Besar',
        message: `Modal awal ${formatRupiah(amount)} sangat besar. Pastikan nominal sesuai uang tunai di laci kasir.`,
        confirmLabel: 'Ya, Buka Shift',
        variant: 'accent',
        onConfirm: () => {
          setConfirmState(null);
          void performOpenShift(amount);
        },
      });
      return;
    }
    void performOpenShift(amount);
  }

  function requestCloseShift() {
    if (!activeShift || !/^\d+$/.test(closingCashInput.trim())) return;
    const actualCash = Number(closingCashInput.trim());
    const variance = actualCash - activeShift.expectedCash;
    setConfirmState({
      title: `Tutup & Rekonsiliasi ${activeShift.shiftCode}?`,
      message: `Kas diharapkan: ${formatRupiah(activeShift.expectedCash)}\nKas fisik dihitung: ${formatRupiah(actualCash)}\nSelisih kas: ${formatRupiah(variance)}\n\nCatatan shift yang ditutup bersifat permanen dan riwayat transaksi tetap tersimpan.`,
      confirmLabel: 'Tutup Shift',
      variant: 'danger',
      onConfirm: () => {
        setConfirmState(null);
        void runGuarded('close-shift', async () => {
          if (!closeShiftCmdRef.current || closeShiftCmdRef.current.shiftId !== activeShift.id) {
            closeShiftCmdRef.current = { shiftId: activeShift.id, id: Crypto.randomUUID() };
          }
          const closed = await act(e =>
            e.closeShift({
              actorRole: 'cashier',
              actualCash,
              reason: closingReason.trim(),
              commandId: closeShiftCmdRef.current!.id,
            }),
          );
          if (closed) {
            closeShiftCmdRef.current = null;
            setClosingCashInput('');
            setClosingReason('');
            setToast(`Shift ${closed.shiftCode} ditutup · Selisih ${formatRupiah(closed.variance ?? 0)}.`);
          }
        });
      },
    });
  }

  const cashCheck = payingOrder ? parseCashAmount(cashInput, payingOrder.totals.total) : null;
  const closingVariance =
    activeShift && /^\d+$/.test(closingCashInput.trim())
      ? Number(closingCashInput.trim()) - activeShift.expectedCash
      : null;
  const minReasonLen = closingVariance !== null && closingVariance !== 0 ? 5 : 3;

  async function handleCompletePayment() {
    if (!payingOrder || !cashCheck?.ok) return;
    await runGuarded('pay-order', async () => {
      if (!payCmdRef.current || payCmdRef.current.orderId !== payingOrder.id) {
        payCmdRef.current = { orderId: payingOrder.id, id: Crypto.randomUUID() };
      }
      const paid = await act(e =>
        e.payOrder({
          actorRole: 'cashier',
          orderId: payingOrder.id,
          cashReceived: cashCheck.value,
          commandId: payCmdRef.current!.id,
        }),
      );
      if (paid) {
        payCmdRef.current = null;
        cancelCmdRef.current = null;
        setPayingOrder(null);
        setCashInput('');
        setCancelReason('');
        setReceiptOrder(paid);
        setToast(`Pembayaran ${paid.orderCode} lunas (${paid.payment?.receiptCode}).`);
      }
    });
  }

  async function handleCancelOrRequestVoid() {
    if (!payingOrder || cancelReason.trim().length < 3) return;
    await runGuarded('cancel-order', async () => {
      if (payingOrder.status === 'PENDING_CONFIRMATION') {
        if (!cancelCmdRef.current || cancelCmdRef.current.orderId !== payingOrder.id) {
          cancelCmdRef.current = { orderId: payingOrder.id, id: Crypto.randomUUID() };
        }
        const res = await act(e =>
          e.cancelOrder({
            actorRole: 'cashier',
            orderId: payingOrder.id,
            reason: cancelReason.trim(),
            commandId: cancelCmdRef.current!.id,
          }),
        );
        if (res) {
          cancelCmdRef.current = null;
          setPayingOrder(null);
          setCancelReason('');
          setToast(`Pesanan ${res.orderCode} dibatalkan.`);
        }
      } else {
        // CP28: Post-confirmation cancellation must go through Manager/Owner approval.
        const req = await act(e =>
          e.requestApproval({
            actorRole: 'cashier',
            orderId: payingOrder.id,
            kind: 'VOID_ORDER',
            amount: payingOrder.totals.subtotal,
            reason: cancelReason.trim(),
          }),
        );
        if (req) {
          setPayingOrder(null);
          setCancelReason('');
          setToast(`Permintaan pembatalan ${req.orderCode} dikirim ke Manajer untuk disetujui.`);
        }
      }
    });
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
          { key: 'pos', label: 'POS', count: cartQty },
          { key: 'bills', label: 'Tagihan', count: unpaidOrders.length },
          { key: 'history', label: 'Riwayat', count: historyOrders.length },
          { key: 'shift', label: 'Shift' },
        ]}
      />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, gap: 12 }}>
        {/* Compact 3-tile KPI strip (CP24) */}
        {tab !== 'shift' && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, backgroundColor: webTokens.ops.darkKpi, borderRadius: 11, paddingVertical: 10, paddingHorizontal: 11 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {billRequestedOrders.length}
              </Text>
              <Text style={{ color: webTokens.ops.darkKpiSub, fontSize: 10, fontWeight: '600' }}>Minta tagihan</Text>
            </View>
            <View style={[ds.panel, { flex: 1, paddingVertical: 10, paddingHorizontal: 11, borderRadius: 11 }]}>
              <Text style={{ color: webTokens.ops.ink, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {unpaidOrders.length}
              </Text>
              <Text style={{ color: webTokens.ops.muted, fontSize: 10, fontWeight: '600' }}>Tagihan terbuka</Text>
            </View>
            <View style={[ds.panel, { flex: 1, paddingVertical: 10, paddingHorizontal: 11, borderRadius: 11 }]}>
              <Text style={{ color: webTokens.ops.ink, fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {availableTables}
              </Text>
              <Text style={{ color: webTokens.ops.muted, fontSize: 10, fontWeight: '600' }}>Meja kosong</Text>
            </View>
          </View>
        )}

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
                <View style={[ds.panel, { padding: 11, gap: 9 }]}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#F7F9F6',
                      borderWidth: 1,
                      borderColor: '#D4DDD6',
                      borderRadius: 10,
                      paddingHorizontal: 11,
                      minHeight: 42,
                    }}
                  >
                    <SearchIcon color={webTokens.ops.muted} />
                    <TextInput
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Cari menu atau SKU…"
                      placeholderTextColor="#7A847E"
                      accessibilityLabel="Cari menu atau SKU"
                      style={{ flex: 1, fontSize: 13, color: webTokens.ops.ink, paddingVertical: 6 }}
                    />
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 6 }}>
                    {[{ id: 'all', name: 'Semua' }, ...snapshot.catalog.categories].map(cat => {
                      const sel = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                          accessibilityLabel={`Kategori ${cat.name}`}
                          onPress={() => setCategoryId(cat.id)}
                          style={{
                            paddingHorizontal: 12,
                            minHeight: 44,
                            justifyContent: 'center',
                            borderRadius: 8,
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
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        backgroundColor: selectedTableId === null ? webTokens.ops.accentSoft : '#F5F5F1',
                        borderWidth: 1,
                        borderColor: selectedTableId === null ? webTokens.ops.accent : '#E2E5DF',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: selectedTableId === null ? '#8E2E1B' : webTokens.ops.muted }}>
                        Bawa Pulang
                      </Text>
                    </Pressable>
                    {snapshot.tables.map(t => {
                      const sel = selectedTableId === t.id;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => setSelectedTableId(t.id)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 8,
                            backgroundColor: sel ? '#DCECE0' : '#F5F5F1',
                            borderWidth: 1,
                            borderColor: sel ? '#315E44' : '#E2E5DF',
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: sel ? '#264C35' : webTokens.ops.muted }}>{t.name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Compact photo-led POS grid (CP24) */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
                            borderRadius: 12,
                            padding: 7,
                            gap: 5,
                            justifyContent: 'space-between',
                          }}
                        >
                          <View
                            style={{
                              width: '100%',
                              height: isTablet ? 86 : 74,
                              borderRadius: 8,
                              backgroundColor: getCategoryStageBg(item.categoryId),
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 5,
                              position: 'relative',
                            }}
                          >
                            {inCart > 0 && (
                              <View
                                style={{
                                  position: 'absolute',
                                  top: 4,
                                  left: 4,
                                  zIndex: 2,
                                  backgroundColor: '#254B38',
                                  borderRadius: 5,
                                  paddingHorizontal: 5,
                                  paddingVertical: 2,
                                }}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{inCart}×</Text>
                              </View>
                            )}
                            <Image source={snapshot.catalog.qa ? getMenuImage(item.id) : item.image} style={{ width: '92%', height: '92%' }} resizeMode="contain" />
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
                      <View key={h.id} style={[ds.rowBetween, { paddingTop: 8, borderTopWidth: 1, borderColor: webTokens.ops.line }]}>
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
                      padding: 12,
                      gap: 7,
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
                        label="Bayar Tunai"
                        variant="accent"
                        compact
                        disabled={!activeShift}
                        onPress={() => {
                          setPayingOrder(order);
                          setCashInput(snapshot.catalog.qa?String(order.totals.total):'');
                          setCancelReason('');
                        }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}

            <View style={[ds.panel, { borderTopWidth: 4, borderTopColor: webTokens.ops.billsAccent, gap: 10 }]}>
              <Text style={ds.sectionTitle}>Tagihan Terbuka</Text>
              <View
                style={{
                  backgroundColor: webTokens.ops.billSummaryBg,
                  borderRadius: 10,
                  padding: 11,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: webTokens.ops.billSummaryInk, fontSize: 12, fontWeight: '600' }}>
                  Total seluruh tagihan aktif
                </Text>
                <Text style={{ color: webTokens.ops.billSummaryInk, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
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
                        paddingVertical: 11,
                        borderBottomWidth: 1,
                        borderColor: '#E2E8E4',
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: webTokens.ops.ink }}>
                          {order.tableName ?? 'Bawa Pulang'} · {order.orderCode}
                        </Text>
                        <Text style={ds.muted}>
                          {order.items.reduce((s, i) => s + i.qty, 0)} item · {st.label}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: webTokens.ops.ink, fontVariant: ['tabular-nums'] }}>
                          {formatRupiah(order.totals.total)}
                        </Text>
                        <Pressable
                          disabled={!activeShift}
                          onPress={() => {
                            setPayingOrder(order);
                            setCashInput(snapshot.catalog.qa?String(order.totals.total):'');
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
                  Masukkan nama operator dan modal kas awal di laci. Riwayat shift sebelumnya tetap terjaga permanen.
                </Text>
                <InputField
                  label="Nama Operator Kasir"
                  value={operatorName}
                  onChangeText={setOperatorName}
                  placeholder="Nama kasir"
                  maxLength={60}
                />
                <CurrencyInput
                  label="Modal Kas Awal"
                  value={openingInput}
                  onChangeDigits={setOpeningInput}
                  placeholder="500000"
                  hint={openingInput ? `Nominal: ${formatRupiah(Number(openingInput))}` : 'Masukkan nominal rupiah bulat.'}
                />
                {snapshot.catalog.qa && /^\d+$/.test(openingInput) && Number(openingInput) > SIM_RESTAURANT.largeOpeningWarningIdr && (
                  <View style={ds.bannerWarn}>
                    <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '700' }}>
                      Nominal sangat besar ({formatRupiah(Number(openingInput))}). Konfirmasi tambahan akan muncul sebelum membuka shift.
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
                  disabled={!/^\d+$/.test(openingInput)}
                  onPress={requestOpenShift}
                />
              </View>
            ) : (
              <View style={[ds.panel, { gap: 12 }]}>
                <View style={ds.rowBetween}>
                  <View>
                    <Text style={ds.sectionTitle}>Shift Aktif · {activeShift.shiftCode}</Text>
                    <Text style={ds.muted}>
                      Operator: {activeShift.operatorName} · Buka {new Date(activeShift.openedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <StatusPill label="Terbuka" tone="success" />
                </View>

                <View style={{ backgroundColor: '#F3F5EF', borderRadius: 10, padding: 12, gap: 6 }}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Modal Awal</Text>
                    <Text style={ds.money}>{formatRupiah(activeShift.openingCash)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penerimaan Tunai Shift</Text>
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

                <CurrencyInput
                  label="Kas Fisik Dihitung"
                  value={closingCashInput}
                  onChangeDigits={setClosingCashInput}
                  placeholder={String(activeShift.expectedCash)}
                  hint={
                    closingVariance !== null
                      ? `Selisih kas: ${formatRupiah(closingVariance)}`
                      : 'Hitung uang fisik di laci lalu ketik nominal sebenarnya.'
                  }
                />

                {/* Expected-cash autofill strictly restricted to isolated standalone QA builds (CP22) */}
                {snapshot.catalog.qa && standaloneProfile() && (
                  <ActionButton
                    label={`Isi Otomatis Sesuai Kas Diharapkan (Bantu QA)`}
                    variant="secondary"
                    compact
                    onPress={() => setClosingCashInput(String(activeShift.expectedCash))}
                  />
                )}

                <InputField
                  label={closingVariance !== null && closingVariance !== 0 ? 'Catatan Penjelasan Selisih Kas (Wajib min. 5 karakter)' : 'Catatan Penutupan Shift'}
                  value={closingReason}
                  onChangeText={setClosingReason}
                  placeholder={closingVariance !== null && closingVariance !== 0 ? 'Jelaskan penyebab selisih kas…' : 'Contoh: Tutup shift sore, kas sesuai'}
                />

                <ActionButton
                  label={`Tutup & Rekonsiliasi ${activeShift.shiftCode}`}
                  variant="danger"
                  disabled={
                    !/^\d+$/.test(closingCashInput) ||
                    closingReason.trim().length < minReasonLen ||
                    unpaidOrders.length > 0 ||
                    snapshot.heldCarts.length > 0
                  }
                  onPress={requestCloseShift}
                />
              </View>
            )}

            {snapshot.shifts.length > 0 && (
              <View style={[ds.panel, { gap: 8 }]}>
                <Text style={ds.sectionTitle}>Riwayat Shift ({snapshot.shifts.length})</Text>
                {snapshot.shifts.map(sh => (
                  <View key={sh.id} style={{ paddingTop: 8, borderTopWidth: 1, borderColor: webTokens.ops.line, gap: 3 }}>
                    <View style={ds.rowBetween}>
                      <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>
                        {sh.shiftCode} · {sh.operatorName}
                      </Text>
                      <StatusPill label={sh.status === 'OPEN' ? 'Aktif' : 'Ditutup'} tone={sh.status === 'OPEN' ? 'success' : 'neutral'} />
                    </View>
                    <Text style={ds.muted}>
                      Modal {formatRupiah(sh.openingCash)} · Penerimaan {formatRupiah(sh.cashSales)} · Diharapkan {formatRupiah(sh.expectedCash)}
                    </Text>
                    {sh.status === 'CLOSED' && (
                      <Text style={ds.muted}>
                        Fisik {formatRupiah(sh.actualCash ?? 0)} · Selisih {formatRupiah(sh.variance ?? 0)}
                        {sh.closeReason ? ` · "${sh.closeReason}"` : ''}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        <SafeBottomSpacer extra={cartQty > 0 && tab === 'pos' ? 84 : 20} />
      </ScrollView>

      {cartQty > 0 && quote.error ? <Text accessibilityRole="alert" style={ds.muted}>{quote.error}</Text> : null}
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
            {cartTotals && <TotalsBreakdown totals={cartTotals} darkGrand finalLabel="Total Tagihan" />}
            <ActionButton label="Bayar Langsung (Tunai)" variant="accent" onPress={() => void submitPosOrder(true)} />
            <ActionButton label="Kirim ke Dapur (Buka Tagihan)" onPress={() => void submitPosOrder(false)} />
            <View style={ds.divider} />
            <InputField label="Tahan Keranjang (Referensi)" value={holdLabel} onChangeText={setHoldLabel} placeholder="Contoh: Tamu Meja 02" />
            <View style={ds.rowBetween}>
              <ActionButton label="Tahan Keranjang" variant="secondary" onPress={() => void handleHoldCart()} style={{ flex: 1 }} />
              <ActionButton label="Kosongkan" variant="danger" onPress={() => { setCart([]); setRecalledHeldId(undefined); setCartSheetOpen(false); }} />
            </View>
          </>
        )}
      </SheetModal>

      {/* EA11 Cash Checkout Sheet with formatted CurrencyInput */}
      <SheetModal visible={!!payingOrder} title={payingOrder ? `Pembayaran · ${payingOrder.orderCode}` : ''} onClose={() => setPayingOrder(null)}>
        {payingOrder && (
          <>
            <TotalsBreakdown totals={payingOrder.totals} darkGrand finalLabel="Total Pembayaran" />
            <View
              style={{
                backgroundColor: webTokens.ops.cashMethodBg,
                borderWidth: 1,
                borderColor: webTokens.ops.cashMethodBorder,
                borderRadius: 12,
                padding: 11,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 11,
              }}
            >
              <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#A34330', fontWeight: '800', fontSize: 13 }}>Rp</Text>
              </View>
              <View>
                <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>Pembayaran Tunai</Text>
                <Text style={ds.muted}>Pencatatan kas lokal dengan struk otomatis</Text>
              </View>
            </View>

            <CurrencyInput
              label="Uang Tunai Diterima"
              value={cashInput}
              onChangeDigits={setCashInput}
              large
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
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: webTokens.ops.changeInk, fontSize: 13, fontWeight: '700' }}>Kembalian</Text>
                <Text style={{ color: webTokens.ops.changeInk, fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(cashCheck.value - payingOrder.totals.total)}
                </Text>
              </View>
            )}

            <ActionButton
              label={busyAction === 'pay-order' ? 'Memproses Pembayaran…' : 'Konfirmasi Pembayaran Tunai'}
              variant="accent"
              disabled={!cashCheck?.ok || busyAction !== null}
              onPress={() => void handleCompletePayment()}
              style={{ minHeight: 50 }}
            />

            <View style={ds.divider} />
            <InputField label="Alasan Pembatalan (jika batal)" value={cancelReason} onChangeText={setCancelReason} placeholder="Minimal 3 karakter" />
            <ActionButton
              label={
                busyAction === 'cancel-order'
                  ? 'Memproses…'
                  : payingOrder.status === 'PENDING_CONFIRMATION'
                    ? 'Batalkan Pesanan'
                    : 'Ajukan Pembatalan ke Manajer'
              }
              variant="danger"
              disabled={cancelReason.trim().length < 3 || busyAction !== null}
              onPress={() => void handleCancelOrRequestVoid()}
            />
          </>
        )}
      </SheetModal>

      <SheetModal visible={!!receiptOrder} title="Struk Pembayaran" onClose={() => setReceiptOrder(null)}>
        {receiptOrder && <ReceiptPreview order={receiptOrder} />}
      </SheetModal>

      {confirmState && (
        <ConfirmDialog
          visible
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          variant={confirmState.variant}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </View>
  );
}
