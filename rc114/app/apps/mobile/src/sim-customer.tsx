// CP12: Polished Customer Self-Ordering experience for TAVORA Product Experience Alpha.
// Welcome + table/QR entry, visual menu with category tabs & search, item customization, sticky cart,
// itemized checkout, order confirmation, live status tracker, request assistance, and request bill.

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import {
  calculateOrderTotals,
  formatRupiah,
  priceSelection,
  SIM_CATEGORIES,
  SIM_MENU,
  SIM_RESTAURANT,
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

type CustomerStep = 'welcome' | 'menu' | 'tracking';

const ORDER_STEPS = [
  { key: 'PENDING_CONFIRMATION', label: 'Diterima' },
  { key: 'IN_KITCHEN', label: 'Dimasak' },
  { key: 'READY_TO_SERVE', label: 'Siap' },
  { key: 'SERVED', label: 'Disajikan' },
  { key: 'PAID', label: 'Lunas' },
] as const;

function stepIndex(status: SimOrder['status']): number {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return 0;
    case 'IN_KITCHEN':
      return 1;
    case 'READY_TO_SERVE':
      return 2;
    case 'SERVED':
    case 'BILL_REQUESTED':
      return 3;
    case 'PAID':
      return 4;
    case 'CANCELLED':
      return -1;
  }
}

export function CustomerWorkspace({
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

  const [tableId, setTableId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [step, setStep] = useState<CustomerStep>('welcome');
  const [categoryId, setCategoryId] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [cart, setCart] = useState<CartSelectionInput[]>([]);
  const [orderNote, setOrderNote] = useState<string>('');
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [assistOpen, setAssistOpen] = useState<boolean>(false);
  const [assistNote, setAssistNote] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<SimOrder | null>(null);
  const [notice, setNotice] = useState<string>('');

  const selectedTable = snapshot.tables.find(t => t.id === tableId) ?? null;

  const tableOrders = useMemo(
    () => (tableId ? snapshot.orders.filter(o => o.tableId === tableId && o.status !== 'CANCELLED') : []),
    [snapshot.orders, tableId],
  );
  const activeTableOrders = tableOrders.filter(o => o.status !== 'PAID');

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIM_MENU.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
    });
  }, [categoryId, query]);

  const pricedCart = useMemo(() => cart.map(priceSelection), [cart]);
  const cartTotals = useMemo(
    () => (pricedCart.length > 0 ? calculateOrderTotals(pricedCart, 0, SIM_RESTAURANT.serviceBps, SIM_RESTAURANT.taxBps) : null),
    [pricedCart],
  );
  const cartQty = cart.reduce((s, l) => s + l.qty, 0);

  function adjustQty(idx: number, delta: number) {
    setCart(prev => {
      const target = prev[idx];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line));
    });
  }

  async function handleSubmitOrder() {
    if (!tableId || !cart.length) return;
    const order = await act(e =>
      e.createOrder({
        actorRole: 'customer',
        source: 'CUSTOMER',
        tableId,
        customerName: customerName.trim() || null,
        note: orderNote,
        selections: cart,
        commandId: Crypto.randomUUID(),
      }),
    );
    if (order) {
      setCart([]);
      setOrderNote('');
      setCartOpen(false);
      setNotice(`Pesanan ${order.orderCode} terkirim! Pelayan akan segera mengonfirmasi pesanan Anda.`);
      setStep('tracking');
    }
  }

  async function handleRequestAssistance() {
    if (!tableId) return;
    const res = await act(e =>
      e.requestAssistance({
        actorRole: 'customer',
        tableId,
        orderId: activeTableOrders[0]?.id ?? null,
        note: assistNote.trim() || 'Mohon bantuan pelayan di meja',
      }),
    );
    if (res) {
      setAssistNote('');
      setAssistOpen(false);
      setNotice('Permintaan bantuan dikirim ke pelayan.');
    }
  }

  if (step === 'welcome' || !selectedTable) {
    return (
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16 }}>
        <View style={[ds.surface, { backgroundColor: theme.brand, borderColor: theme.brand, padding: 20, gap: 6 }]}>
          <Text style={{ color: '#C6DBD3', fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>SELAMAT DATANG DI</Text>
          <Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '800' }}>{SIM_RESTAURANT.name}</Text>
          <Text style={{ color: '#DCEAE4', fontSize: 13, lineHeight: 19 }}>
            Pilih meja atau simulasi pindai QR meja Anda untuk melihat menu, memesan langsung, dan memantau status masakan secara real-time.
          </Text>
        </View>

        {!snapshot.activeShift && (
          <View style={ds.bannerWarn}>
            <Text style={{ color: theme.warning, fontSize: 13, fontWeight: '700' }}>
              Restoran belum membuka shift kasir. Anda tetap dapat melihat menu, tetapi pengiriman pesanan memerlukan shift aktif (buka di peran Kasir).
            </Text>
          </View>
        )}

        <InputField
          label="Nama Pemesan (opsional)"
          placeholder="Contoh: Fauzan"
          value={customerName}
          onChangeText={setCustomerName}
          maxLength={60}
        />

        <View style={{ gap: 8 }}>
          <Text style={ds.sectionTitle}>Pilih Meja / Simulasi QR</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {snapshot.tables.map(table => (
              <Pressable
                key={table.id}
                onPress={() => {
                  setTableId(table.id);
                  setStep('menu');
                  setNotice('');
                }}
                style={[
                  ds.surface,
                  { width: isTablet ? '31.8%' : '48.2%', gap: 6 },
                  table.occupied && { borderColor: theme.accent },
                ]}
              >
                <View style={ds.rowBetween}>
                  <Text style={ds.sectionTitle}>{table.name}</Text>
                  <StatusPill label={table.occupied ? 'Terisi' : 'Tersedia'} tone={table.occupied ? 'accent' : 'success'} />
                </View>
                <Text style={ds.muted}>
                  {table.areaName} · {table.capacity} kursi
                </Text>
                <Text style={[ds.muted, { fontSize: 11, color: theme.brand, fontWeight: '700' }]}>QR: {table.qrCode}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <SafeBottomSpacer />
      </ScrollView>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={step === 'tracking' ? 'tracking' : 'menu'}
        onChange={next => setStep(next)}
        tabs={[
          { key: 'menu', label: `Menu · ${selectedTable.name}` },
          { key: 'tracking', label: 'Pesanan Saya', count: activeTableOrders.length },
        ]}
      />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, gap: 12 }}>
        <View style={[ds.surface, ds.rowBetween, { paddingVertical: 10 }]}>
          <View>
            <Text style={{ fontWeight: '700', color: theme.ink }}>
              {selectedTable.name} · {selectedTable.areaName}
            </Text>
            <Text style={ds.muted}>{customerName ? `Tamu: ${customerName}` : `QR ${selectedTable.qrCode}`}</Text>
          </View>
          <View style={ds.row}>
            <ActionButton label="Bantuan" variant="secondary" compact onPress={() => setAssistOpen(true)} />
            <ActionButton label="Ganti Meja" variant="secondary" compact onPress={() => setStep('welcome')} />
          </View>
        </View>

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

        {step === 'menu' && (
          <>
            <InputField label="" placeholder="Cari makanan atau minuman…" value={query} onChangeText={setQuery} style={{ marginTop: -5 }} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {[{ id: 'all', name: 'Semua Menu' }, ...SIM_CATEGORIES].map(cat => {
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

            <View style={{ gap: 10 }}>
              {filteredMenu.map(item => (
                <Pressable
                  key={item.id}
                  onPress={() => setConfigItem(item)}
                  style={[ds.surface, { flexDirection: 'row', gap: 12, alignItems: 'center' }]}
                >
                  <DishThumb monogram={item.monogram} accentBg={item.accentBg} accentFg={item.accentFg} badge={item.badge} size={62} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={ds.sectionTitle}>{item.name}</Text>
                    <Text style={ds.muted} numberOfLines={2}>
                      {item.description}
                    </Text>
                    <View style={[ds.rowBetween, { marginTop: 4 }]}>
                      <Text style={[ds.money, { color: theme.brand }]}>{formatRupiah(item.price)}</Text>
                      <View style={{ backgroundColor: theme.brandSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                        <Text style={{ color: theme.brand, fontSize: 12, fontWeight: '700' }}>Pilih</Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step === 'tracking' && (
          <>
            {tableOrders.length === 0 ? (
              <EmptyState
                title="Belum Ada Pesanan"
                subtitle="Pilih hidangan dari menu untuk mulai memesan dari meja Anda."
                actionLabel="Lihat Menu"
                onAction={() => setStep('menu')}
              />
            ) : (
              tableOrders.map(order => {
                const st = orderStatusMeta(order.status);
                const idx = stepIndex(order.status);
                const canRequestBill = ['IN_KITCHEN', 'READY_TO_SERVE', 'SERVED'].includes(order.status);
                return (
                  <View key={order.id} style={[ds.surface, { gap: 12 }]}>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.sectionTitle}>{order.orderCode}</Text>
                        <Text style={ds.muted}>{new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</Text>
                      </View>
                      <StatusPill label={st.label} tone={st.tone} />
                    </View>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
                      {ORDER_STEPS.map((s, i) => {
                        const reached = idx >= i;
                        return (
                          <View key={s.key} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                            <View style={{ height: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: reached ? theme.brand : theme.hairline }} />
                            <Text style={{ fontSize: 10, fontWeight: reached ? '700' : '500', color: reached ? theme.brand : theme.inkSubtle }}>
                              {s.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>

                    <View style={{ gap: 4 }}>
                      {order.items.map(i => (
                        <View key={i.id} style={ds.rowBetween}>
                          <Text style={ds.body}>
                            {i.qty}× {i.name}
                            {i.variantName ? ` (${i.variantName})` : ''}
                          </Text>
                          <Text style={ds.muted}>{formatRupiah(i.lineTotal)}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={ds.divider} />
                    <TotalsBreakdown totals={order.totals} />

                    {canRequestBill && (
                      <ActionButton
                        label="Minta Tagihan ke Kasir"
                        variant="accent"
                        onPress={() => {
                          void act(e => e.requestBill({ actorRole: 'customer', orderId: order.id })).then(updated => {
                            if (updated) setNotice(`Permintaan tagihan untuk ${updated.orderCode} dikirim ke kasir & pelayan.`);
                          });
                        }}
                      />
                    )}
                    {order.status === 'BILL_REQUESTED' && (
                      <View style={ds.bannerWarn}>
                        <Text style={{ color: theme.warning, fontSize: 12, fontWeight: '700' }}>
                          Tagihan sedang disiapkan. Silakan selesaikan pembayaran di Kasir.
                        </Text>
                      </View>
                    )}
                    {order.status === 'PAID' && (
                      <ActionButton label="Lihat Struk Digital" variant="secondary" onPress={() => setReceiptOrder(order)} />
                    )}
                  </View>
                );
              })
            )}
          </>
        )}

        <SafeBottomSpacer extra={cartQty > 0 && step === 'menu' ? 76 : 16} />
      </ScrollView>

      {step === 'menu' && cartQty > 0 && cartTotals && (
        <StickyFooter>
          <Pressable onPress={() => setCartOpen(true)} style={[ds.btnAccent, { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 }]}>
            <Text style={ds.btnPrimaryText}>Lihat Keranjang ({cartQty})</Text>
            <Text style={ds.btnPrimaryText}>{formatRupiah(cartTotals.total)} →</Text>
          </Pressable>
        </StickyFooter>
      )}

      <ItemConfigModal
        item={configItem}
        onClose={() => setConfigItem(null)}
        onAdd={sel => {
          setCart(prev => [...prev, sel]);
          setNotice('');
        }}
      />

      <SheetModal visible={cartOpen} title={`Keranjang · ${selectedTable.name}`} onClose={() => setCartOpen(false)}>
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
              <ActionButton label="−" variant="secondary" compact onPress={() => adjustQty(idx, -1)} />
              <Text style={[ds.money, { minWidth: 22, textAlign: 'center' }]}>{line.qty}</Text>
              <ActionButton label="+" variant="secondary" compact onPress={() => adjustQty(idx, 1)} />
            </View>
          </View>
        ))}

        <InputField label="Catatan untuk Restoran (opsional)" value={orderNote} onChangeText={setOrderNote} placeholder="Contoh: sajikan minuman lebih dulu" />

        {cartTotals && (
          <View style={ds.surface}>
            <TotalsBreakdown totals={cartTotals} />
          </View>
        )}

        <ActionButton
          label={snapshot.activeShift ? 'Kirim Pesanan Sekarang' : 'Shift Kasir Belum Dibuka'}
          variant="accent"
          disabled={!snapshot.activeShift || !cart.length}
          onPress={() => void handleSubmitOrder()}
        />
      </SheetModal>

      <SheetModal visible={assistOpen} title={`Panggil Pelayan · ${selectedTable.name}`} onClose={() => setAssistOpen(false)}>
        <InputField
          label="Kebutuhan Anda"
          value={assistNote}
          onChangeText={setAssistNote}
          placeholder="Contoh: minta tambah sendok atau tisu"
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['Minta alat makan', 'Minta tisu / air', 'Tanya menu'].map(preset => (
            <ActionButton key={preset} label={preset} variant="secondary" compact onPress={() => setAssistNote(preset)} />
          ))}
        </View>
        <ActionButton label="Kirim Permintaan Bantuan" onPress={() => void handleRequestAssistance()} />
      </SheetModal>

      <SheetModal visible={!!receiptOrder} title="Struk Digital" onClose={() => setReceiptOrder(null)}>
        {receiptOrder && <ReceiptPreview order={receiptOrder} />}
      </SheetModal>
    </View>
  );
}
