// CP11: Redesigned Cashier POS experience for TAVORA Product Experience Alpha.
// Covers shift open/close with large-amount contextual warning, searchable visual catalog, variants/modifiers,
// sticky cart, hold/resume, itemized checkout, quick cash denominations, change, receipt preview, and multi-shift history.

import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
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
import {
  ActionButton,
  DishThumb,
  ds,
  EmptyState,
  InputField,
  orderStatusMeta,
  ReceiptPreview,
  SafeBottomSpacer,
  SegmentedTabs,
  SheetModal,
  StatusPill,
  StickyFooter,
  theme,
  TotalsBreakdown,
} from './design-system';
import { ItemConfigModal } from './sim-item-modal';

type CashierTab = 'pos' | 'bills' | 'history' | 'shift';

export function CashierWorkspace({
  snapshot,
  error,
  act,
}: {
  snapshot: SimSnapshot;
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
}) {
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;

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
  const [notice, setNotice] = useState<string>('');

  const activeShift = snapshot.activeShift;
  const unpaidOrders = useMemo(
    () => snapshot.orders.filter(o => !['PAID', 'CANCELLED'].includes(o.status)),
    [snapshot.orders],
  );
  const billRequestedCount = unpaidOrders.filter(o => o.status === 'BILL_REQUESTED').length;
  const historyOrders = useMemo(
    () => snapshot.orders.filter(o => o.status === 'PAID' || o.status === 'CANCELLED'),
    [snapshot.orders],
  );

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIM_MENU.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    });
  }, [categoryId, query]);

  const pricedCart = useMemo(() => cart.map(priceSelection), [cart]);
  const cartTotals = useMemo(
    () => (pricedCart.length > 0 ? calculateOrderTotals(pricedCart, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps) : null),
    [pricedCart],
  );
  const cartQty = cart.reduce((s, l) => s + l.qty, 0);

  function addToCart(sel: CartSelectionInput) {
    setCart(prev => [...prev, sel]);
    setNotice('');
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
    const cmdId = Crypto.randomUUID();
    const order = await act(e =>
      e.createOrder({
        actorRole: 'cashier',
        source: 'CASHIER',
        tableId: selectedTableId,
        note: orderNote,
        selections: cart,
        sendToKitchen: !goPay,
        commandId: cmdId,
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
        setNotice(`Pesanan ${order.orderCode} dikirim ke dapur.`);
      }
    }
  }

  async function handleHoldCart() {
    if (!cart.length) return;
    const label = holdLabel.trim() || (selectedTableId ? SIM_TABLES.find(t => t.id === selectedTableId)?.name ?? 'Draft' : `Draft ${snapshot.heldCarts.length + 1}`);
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
      setNotice(`Keranjang "${held.label}" ditahan.`);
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
        setNotice(`Shift ${opened.shiftCode} dibuka dengan modal ${formatRupiah(opened.openingCash)}.`);
        setTab('pos');
      }
    };
    if (amount > SIM_RESTAURANT.largeOpeningWarningIdr) {
      Alert.alert(
        'Konfirmasi Modal Awal Besar',
        `Anda memasukkan modal awal ${formatRupiah(amount)}. Pastikan nominal sudah sesuai uang kas di laci.`,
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
                setNotice(`Shift ${closed.shiftCode} ditutup. Selisih kas ${formatRupiah(closed.variance ?? 0)}.`);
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
      setNotice(`Pembayaran ${paid.orderCode} lunas (${paid.payment?.receiptCode}).`);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'pos', label: 'Kasir POS', count: cartQty },
          { key: 'bills', label: 'Tagihan', count: billRequestedCount || unpaidOrders.length },
          { key: 'history', label: 'Riwayat', count: historyOrders.length },
          { key: 'shift', label: activeShift ? activeShift.shiftCode : 'Buka Shift' },
        ]}
      />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, gap: 12 }}>
        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: theme.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        {!!notice && (
          <View style={ds.bannerSuccess}>
            <Text style={{ color: theme.success, fontSize: 13, fontWeight: '600' }}>{notice}</Text>
          </View>
        )}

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
                <View style={ds.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <InputField
                      label=""
                      placeholder="Cari menu atau SKU…"
                      value={query}
                      onChangeText={setQuery}
                      style={{ marginTop: -5 }}
                    />
                  </View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {[{ id: 'all', name: 'Semua' }, ...SIM_CATEGORIES].map(cat => {
                    const sel = categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setCategoryId(cat.id)}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: sel ? theme.brand : theme.surface,
                          borderWidth: 1,
                          borderColor: sel ? theme.brand : theme.hairline,
                        }}
                      >
                        <Text style={{ color: sel ? '#FFFFFF' : theme.ink, fontSize: 13, fontWeight: '600' }}>{cat.name}</Text>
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
                      backgroundColor: selectedTableId === null ? theme.accentSoft : theme.surface,
                      borderWidth: 1,
                      borderColor: selectedTableId === null ? theme.accent : theme.hairline,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: selectedTableId === null ? theme.accent : theme.inkMuted }}>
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
                          backgroundColor: sel ? theme.brandSoft : theme.surface,
                          borderWidth: 1,
                          borderColor: sel ? theme.brand : theme.hairline,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', color: sel ? theme.brand : theme.inkMuted }}>{t.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {filteredMenu.map(item => (
                    <Pressable
                      key={item.id}
                      onPress={() => setConfigItem(item)}
                      style={[
                        ds.surface,
                        {
                          width: isTablet ? '31.8%' : '48.3%',
                          padding: 12,
                          gap: 8,
                          justifyContent: 'space-between',
                        },
                      ]}
                    >
                      <View style={ds.rowBetween}>
                        <DishThumb monogram={item.monogram} accentBg={item.accentBg} accentFg={item.accentFg} badge={item.badge} size={46} />
                        <Text style={[ds.muted, { fontSize: 10 }]}>{item.sku}</Text>
                      </View>
                      <View style={{ gap: 2 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: theme.ink }} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={[ds.money, { color: theme.brand, fontSize: 14 }]}>{formatRupiah(item.price)}</Text>
                      </View>
                      <Pressable
                        onPress={() => addToCart({ itemId: item.id, qty: 1, variantId: item.variants[0]?.id ?? null, optionIds: [] })}
                        style={{
                          backgroundColor: theme.brandSoft,
                          borderRadius: 8,
                          paddingVertical: 6,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: theme.brand, fontSize: 12, fontWeight: '700' }}>+ Tambah Cepat</Text>
                      </Pressable>
                    </Pressable>
                  ))}
                </View>

                {snapshot.heldCarts.length > 0 && (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <Text style={ds.sectionTitle}>Keranjang Tertahan ({snapshot.heldCarts.length})</Text>
                    {snapshot.heldCarts.map(h => (
                      <View key={h.id} style={[ds.surface, ds.rowBetween]}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: '700', color: theme.ink }}>{h.label}</Text>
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
            {unpaidOrders.length === 0 ? (
              <EmptyState title="Tidak Ada Tagihan Terbuka" subtitle="Pesanan dari pelanggan, pelayan, atau kasir akan muncul di sini sampai lunas." />
            ) : (
              unpaidOrders.map(order => {
                const st = orderStatusMeta(order.status);
                return (
                  <View key={order.id} style={[ds.surface, { gap: 10 }]}>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.sectionTitle}>
                          {order.orderCode} · {order.tableName ?? 'Bawa Pulang'}
                        </Text>
                        <Text style={ds.muted}>
                          {order.items.reduce((s, i) => s + i.qty, 0)} item · {new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                      <StatusPill label={st.label} tone={st.tone} />
                    </View>
                    <View style={{ gap: 3 }}>
                      {order.items.map(i => (
                        <Text key={i.id} style={ds.body}>
                          {i.qty}× {i.name}
                          {i.variantName ? ` (${i.variantName})` : ''}
                          {i.optionNames.length ? ` + ${i.optionNames.join(', ')}` : ''}
                        </Text>
                      ))}
                    </View>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.muted}>Total (termasuk layanan & PB1)</Text>
                        <Text style={ds.moneyLg}>{formatRupiah(order.totals.total)}</Text>
                      </View>
                      <ActionButton
                        label="Bayar Tunai"
                        variant={order.status === 'BILL_REQUESTED' ? 'accent' : 'primary'}
                        disabled={!activeShift}
                        onPress={() => {
                          setPayingOrder(order);
                          setCashInput(String(order.totals.total));
                          setCancelReason('');
                        }}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {tab === 'history' && (
          <>
            {historyOrders.length === 0 ? (
              <EmptyState title="Belum Ada Riwayat Transaksi" subtitle="Transaksi yang sudah dibayar atau dibatalkan akan tercatat permanen di sini." />
            ) : (
              historyOrders.map(order => {
                const st = orderStatusMeta(order.status);
                return (
                  <View key={order.id} style={[ds.surface, { gap: 8 }]}>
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
                    {order.cancelReason && <Text style={[ds.muted, { color: theme.danger }]}>Alasan batal: {order.cancelReason}</Text>}
                  </View>
                );
              })
            )}
          </>
        )}

        {tab === 'shift' && (
          <View style={{ gap: 12 }}>
            {!activeShift ? (
              <View style={[ds.surface, { gap: 12 }]}>
                <Text style={ds.sectionTitle}>Buka Shift Kasir Baru</Text>
                <Text style={ds.muted}>
                  Masukkan modal kas awal di laci. Anda dapat membuka shift baru berulang kali tanpa menghapus riwayat transaksi sebelumnya.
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
                    <Text style={{ color: theme.warning, fontSize: 12, fontWeight: '700' }}>
                      Nominal sangat besar ({formatRupiah(Number(openingInput.trim()))}). Sistem akan meminta konfirmasi tambahan sebelum membuka shift.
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
              <View style={[ds.surface, { gap: 12 }]}>
                <View style={ds.rowBetween}>
                  <Text style={ds.sectionTitle}>Shift Aktif · {activeShift.shiftCode}</Text>
                  <StatusPill label="Terbuka" tone="success" />
                </View>
                <View style={{ gap: 6 }}>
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
                    <Text style={[ds.moneyLg, { color: theme.brand }]}>{formatRupiah(activeShift.expectedCash)}</Text>
                  </View>
                </View>
                <View style={ds.divider} />
                {unpaidOrders.length > 0 && (
                  <View style={ds.bannerWarn}>
                    <Text style={{ color: theme.warning, fontSize: 12, fontWeight: '600' }}>
                      Masih ada {unpaidOrders.length} tagihan terbuka. Selesaikan pembayaran sebelum menutup shift.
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
              <View style={{ gap: 8 }}>
                <Text style={ds.sectionTitle}>Riwayat Shift ({snapshot.shifts.length})</Text>
                {snapshot.shifts.map(sh => (
                  <View key={sh.id} style={[ds.surface, { gap: 4 }]}>
                    <View style={ds.rowBetween}>
                      <Text style={{ fontWeight: '700', color: theme.ink }}>{sh.shiftCode}</Text>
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
          <Pressable onPress={() => setCartSheetOpen(true)} style={[ds.btnPrimary, { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 }]}>
            <Text style={ds.btnPrimaryText}>Keranjang ({cartQty} item)</Text>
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
              <View key={`${line.itemId}-${idx}`} style={[ds.surface, ds.rowBetween]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: theme.ink }}>
                    {line.name}
                    {line.variantName ? ` (${line.variantName})` : ''}
                  </Text>
                  {line.optionNames.length > 0 && <Text style={ds.muted}>+ {line.optionNames.join(', ')}</Text>}
                  {!!line.note && <Text style={[ds.muted, { fontStyle: 'italic' }]}>{line.note}</Text>}
                  <Text style={[ds.money, { color: theme.brand, marginTop: 2 }]}>{formatRupiah(line.lineTotal)}</Text>
                </View>
                <View style={ds.row}>
                  <ActionButton label="−" variant="secondary" compact onPress={() => adjustCartQty(idx, -1)} />
                  <Text style={[ds.money, { minWidth: 22, textAlign: 'center' }]}>{line.qty}</Text>
                  <ActionButton label="+" variant="secondary" compact onPress={() => adjustCartQty(idx, 1)} />
                </View>
              </View>
            ))}

            <InputField label="Catatan Pesanan" value={orderNote} onChangeText={setOrderNote} placeholder="Catatan umum untuk dapur…" />

            {cartTotals && (
              <View style={ds.surface}>
                <TotalsBreakdown totals={cartTotals} />
              </View>
            )}

            <ActionButton label="Bayar Langsung (Tunai)" variant="accent" onPress={() => void submitPosOrder(true)} />
            <ActionButton label="Kirim ke Dapur (Buka Tagihan)" onPress={() => void submitPosOrder(false)} />

            <View style={ds.divider} />
            <InputField label="Tahan Keranjang (Nama Referensi)" value={holdLabel} onChangeText={setHoldLabel} placeholder="Contoh: Tamu Meja 02" />
            <View style={ds.rowBetween}>
              <ActionButton label="Tahan Keranjang" variant="secondary" onPress={() => void handleHoldCart()} style={{ flex: 1 }} />
              <ActionButton label="Kosongkan" variant="danger" onPress={() => { setCart([]); setCartSheetOpen(false); }} />
            </View>
          </>
        )}
      </SheetModal>

      <SheetModal visible={!!payingOrder} title={payingOrder ? `Pembayaran ${payingOrder.orderCode}` : ''} onClose={() => setPayingOrder(null)}>
        {payingOrder && (
          <>
            <View style={ds.surface}>
              <TotalsBreakdown totals={payingOrder.totals} />
            </View>
            <InputField
              label="Uang Tunai Diterima (Rp)"
              keyboardType="number-pad"
              value={cashInput}
              onChangeText={setCashInput}
              error={cashInput && cashCheck && !cashCheck.ok ? cashCheck.error : undefined}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {quickCashDenominations(payingOrder.totals.total).map(amt => (
                <ActionButton
                  key={amt}
                  label={amt === payingOrder.totals.total ? `Uang Pas (${formatRupiah(amt)})` : formatRupiah(amt)}
                  variant="secondary"
                  compact
                  onPress={() => setCashInput(String(amt))}
                />
              ))}
            </View>
            {cashCheck?.ok && (
              <View style={ds.bannerSuccess}>
                <Text style={{ color: theme.success, fontSize: 15, fontWeight: '800' }}>
                  Kembalian: {formatRupiah(cashCheck.value - payingOrder.totals.total)}
                </Text>
              </View>
            )}
            <ActionButton label="Konfirmasi Pembayaran Tunai" disabled={!cashCheck?.ok} onPress={() => void handleCompletePayment()} />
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
                    setNotice(`Pesanan ${res.orderCode} dibatalkan.`);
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
