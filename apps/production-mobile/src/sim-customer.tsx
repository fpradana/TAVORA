// CP17 + CP21 + CP23 + CP24: Refined Dapur by TAVORA Customer Self-Ordering experience.
// - Per-session customer isolation (customerSessionId): new customer on same table cannot view prior orders/receipts
// - Compact hero banner & reduced vertical space above catalog
// - Zero cashier-shift technical jargon on customer screens
// - Recognizable shopping-bag floating cart control, improved empty-cart state, and safe-area compliance

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import {
  formatRupiah,
  type CartSelectionInput,
  type SimMenuItem,
} from './sim-catalog';
import type { RestaurantSimEngine, SimOrder, SimSnapshot } from './sim-engine';
import { CATEGORY_IMAGES, getCategoryStageBg, getMenuImage, HERO_FOOD_IMAGE } from './menu-assets';
import {
  ActionButton,
  DapurBrandMark,
  ds,
  EmptyState,
  FoodPhoto,
  InputField,
  orderStatusMeta,
  ReceiptPreview,
  SafeBottomSpacer,
  SearchIcon,
  SheetModal,
  StatusPill,
  StickyFooter,
  ToastBanner,
  TotalsBreakdown,
  webTokens,
} from './design-system';
import { useCartQuote } from './use-cart-quote';
import { ItemConfigModal } from './sim-item-modal';

// Decorative bag mark; the enclosing controls provide accessible labels.
function CartBagIcon({ color }: { color: string }) {
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: 20, height: 22, alignItems: 'center', justifyContent: 'flex-end' }}>
      <View style={{ position: 'absolute', top: 1, width: 9, height: 9, borderWidth: 1.5, borderColor: color, borderRadius: 5 }} />
      <View style={{ width: 18, height: 15, borderWidth: 1.5, borderColor: color, borderRadius: 3 }} />
    </View>
  );
}

const ORDER_STEPS = [
  { key: 'PENDING_CONFIRMATION', label: 'Menunggu konfirmasi' },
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
  qaTrigger,
  quoteCart,
}: {
  snapshot: SimSnapshot;
  quoteCart: RestaurantSimEngine['quoteCart'];
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
  qaTrigger: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;
  const cols = width >= 960 ? 3 : 2;
  const cardWidth = cols === 3 ? '31.7%' : '48.2%';

  // CP26: Durable customer session persisted in SQLite survives QA role switching & app restart.
  const customerSession = snapshot.customerSession;
  const customerSessionId = customerSession.sessionId;
  const tableId = customerSession.tableId;
  const customerName = customerSession.customerName;

  const [customerNameDraft, setCustomerNameDraft] = useState<string>(customerName);
  const [tableSheetOpen, setTableSheetOpen] = useState<boolean>(false);
  const [categoryId, setCategoryId] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [cart, setCart] = useState<CartSelectionInput[]>([]);
  const [orderNote, setOrderNote] = useState<string>('');
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [trackingOpen, setTrackingOpen] = useState<boolean>(false);
  const [assistOpen, setAssistOpen] = useState<boolean>(false);
  const [assistNote, setAssistNote] = useState<string>('');
  const [receiptOrder, setReceiptOrder] = useState<SimOrder | null>(null);
  const [toast, setToast] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // CP27/CP29: Stable commandId across retries for the current cart draft & in-flight lock.
  const submitCmdRef = useRef<string | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const prevSessionRef = useRef<string>(customerSessionId);

  useEffect(() => {
    setCustomerNameDraft(customerName);
  }, [customerName]);

  useEffect(() => {
    if (prevSessionRef.current !== customerSessionId) {
      prevSessionRef.current = customerSessionId;
      setCart([]);
      setOrderNote('');
      setReceiptOrder(null);
      setTrackingOpen(false);
      submitCmdRef.current = null;
    }
  }, [customerSessionId]);

  const selectedTable = snapshot.tables.find(t => t.id === tableId) ?? {id:'',name:'Pilih meja',areaName:'',capacity:0};

  // Strictly scoped to this durable customer session on the selected table (CP23/CP26 session isolation).
  // Cancelled orders stay listed so the guest sees the outcome (web parity), but are never "active".
  const myOrders = useMemo(
    () =>
      snapshot.orders.filter(
        o =>
          Boolean(customerSessionId) && o.tableId === selectedTable.id &&
          o.customerSessionId === customerSessionId,
      ),
    [snapshot.orders, selectedTable.id, customerSessionId],
  );
  const activeOrders = myOrders.filter(o => o.status !== 'PAID' && o.status !== 'CANCELLED');
  // Newest unfinished order: a newer paid order must not hide an older one still in service.
  const latestOrder = activeOrders[0] ?? null;

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.catalog.items.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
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

  function addSelection(sel: CartSelectionInput, itemName: string) {
    submitCmdRef.current = null;
    setCart(prev => [...prev, sel]);
    setToast(`${itemName} ditambahkan ke keranjang.`);
  }

  function adjustQty(idx: number, delta: number) {
    submitCmdRef.current = null;
    setCart(prev => {
      const target = prev[idx];
      if (!target) return prev;
      const nextQty = target.qty + delta;
      if (nextQty <= 0) return prev.filter((_, i) => i !== idx);
      return prev.map((line, i) => (i === idx ? { ...line, qty: nextQty } : line));
    });
  }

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

  async function handleSubmitOrder() {
    if(!cartTotals || !selectedTable.id || !customerSessionId) {setToast('Pilih meja dan mulai sesi sebelum memesan.');return;}
    if (!cart.length) return;
    await runGuarded('submit-order', async () => {
      if (!submitCmdRef.current) {
        submitCmdRef.current = Crypto.randomUUID();
      }
      const order = await act(e =>
        e.createOrder({
          actorRole: 'customer',
          source: 'CUSTOMER',
          tableId: selectedTable.id,
          customerName: customerName.trim() || null,
          customerSessionId,
          note: orderNote,
          selections: cart,
          commandId: submitCmdRef.current!,
        }),
      );
      if (order) {
        submitCmdRef.current = null;
        setCart([]);
        setOrderNote('');
        setCartOpen(false);
        setToast(`Pesanan ${order.orderCode} terkirim. Pelayan akan segera mengonfirmasi.`);
      }
    });
  }

  async function handleRequestAssistance() {
    await runGuarded('assist', async () => {
      const res = await act(e =>
        e.requestAssistance({
          actorRole: 'customer',
          tableId: selectedTable.id,
          orderId: activeOrders[0]?.id ?? null,
          customerSessionId,
          note: assistNote.trim() || 'Mohon bantuan pelayan di meja',
        }),
      );
      if (res) {
        setAssistNote('');
        setAssistOpen(false);
        setToast(`Permintaan bantuan dari ${selectedTable.name} dikirim.`);
      }
    });
  }

  async function handleRequestBill(orderId: string) {
    await runGuarded(`bill-${orderId}`, async () => {
      const updated = await act(e =>
        e.requestBill({ actorRole: 'customer', orderId, customerSessionId }),
      );
      if (updated) {
        setToast(`Permintaan tagihan ${updated.orderCode} dikirim.`);
      }
    });
  }

  async function handleSaveSessionName() {
    const trimmed = customerNameDraft.trim();
    if (trimmed === customerName) {
      setTableSheetOpen(false);
      return;
    }
    await runGuarded('save-name', async () => {
      const updated = await act(e => e.updateCustomerSession({ customerName: trimmed }));
      if (updated) {
        setTableSheetOpen(false);
        setToast('Sesi aktif diperbarui.');
      }
    });
  }

  async function handleSelectTable(nextTableId: string) {
    if (nextTableId === tableId) {
      await handleSaveSessionName();
      return;
    }
    await runGuarded('switch-table', async () => {
      const updated = await act(e =>
        e.updateCustomerSession({
          tableId: nextTableId,
          customerName: customerNameDraft.trim(),
        }),
      );
      if (updated) {
        setTableSheetOpen(false);
        const nextName = snapshot.tables.find(t => t.id === nextTableId)?.name ?? 'meja baru';
        setToast(`Sesi tamu baru dimulai di ${nextName}. Riwayat tamu sebelumnya terisolasi.`);
      }
    });
  }

  async function handleStartNewSession() {
    await runGuarded('new-session', async () => {
      const updated = await act(e => e.updateCustomerSession({ startNewSession: true }));
      if (updated) {
        setTableSheetOpen(false);
        setToast('Sesi tamu baru dimulai. Riwayat tamu sebelumnya terisolasi.');
      }
    });
  }

  const categoryCounts: Record<string, number> = {all:snapshot.catalog.items.length,...Object.fromEntries(snapshot.catalog.categories.map(c=>[c.id,snapshot.catalog.items.filter(i=>i.categoryId===c.id).length]))};

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.customer.canvas }}>
      {/* Clean Dapur by TAVORA header */}
      <View
        style={{
          paddingTop: Math.max(insets.top + 6, 12),
          paddingBottom: 8,
          paddingHorizontal: 16,
          backgroundColor: webTokens.customer.canvas,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <DapurBrandMark subtitle={snapshot.catalog.qa?"BY TAVORA":snapshot.catalog.name} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {qaTrigger}
          <Pressable
            onPress={() => setCartOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Buka keranjang, ${cartQty} item`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#D8DED3',
              borderRadius: 40,
              paddingVertical: 5,
              paddingHorizontal: 10,
              minHeight: 44,
            }}
          >
            <CartBagIcon color={webTokens.customer.ink} />
            {isTablet && (
              <Text style={{ fontSize: 13, fontWeight: '600', color: webTokens.customer.ink }}>Pesanan</Text>
            )}
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: webTokens.customer.brandMark,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {cartQty}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 2, gap: 12 }}>
        {/* Compact deep forest hero banner (CP24: reduced height so catalog appears higher) */}
        <View
          style={{
            backgroundColor: webTokens.customer.heroBg,
            borderRadius: 18,
            paddingVertical: 15,
            paddingHorizontal: 16,
            minHeight: 128,
            overflow: 'hidden',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              position: 'absolute',
              right: -20,
              top: -22,
              width: 170,
              height: 170,
              borderRadius: 85,
              borderWidth: 1,
              borderColor: 'rgba(211, 226, 206, 0.22)',
              backgroundColor: 'rgba(211, 226, 206, 0.05)',
            }}
          />
          <Image
            source={snapshot.catalog.qa ? HERO_FOOD_IMAGE : snapshot.catalog.logo}
            style={{
              position: 'absolute',
              right: -4,
              bottom: 4,
              width: isTablet ? 168 : 124,
              height: isTablet ? 144 : 112,
            }}
            resizeMode="contain"
          />
          <View style={{ maxWidth: isTablet ? '64%' : '62%', gap: 4 }}>
            <Text style={{ color: webTokens.customer.heroEyebrow, fontSize: 10, fontWeight: '700', letterSpacing: 1.4 }}>
              MENU DINE-IN · {selectedTable.name.toUpperCase()}
            </Text>
            <Text style={{ color: '#FFFFFF', fontSize: isTablet ? 30 : 24, fontWeight: '800', lineHeight: isTablet ? 33 : 27, letterSpacing: -0.8 }}>
              {snapshot.catalog.qa?'Makan enak,':snapshot.catalog.name}{'\n'}pilih sesukamu<Text style={{ color: webTokens.customer.heroDot }}>.</Text>
            </Text>
            <Text style={{ color: webTokens.customer.heroSub, fontSize: 12, lineHeight: 16 }}>
              Pesan langsung dari meja Anda.
            </Text>
          </View>
        </View>

        {/* Compact table bar */}
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: webTokens.customer.cardBorder,
            borderRadius: 12,
            paddingVertical: 8,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Pressable onPress={() => setTableSheetOpen(true)} style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: webTokens.customer.ink }}>
              {selectedTable.name} · {selectedTable.areaName}
            </Text>
            <Text style={{ fontSize: 11, color: webTokens.customer.muted }}>
              {customerName ? `${customerName} · ` : ''}Ketuk untuk ganti meja
            </Text>
          </Pressable>
          <View style={ds.row}>
            <ActionButton label="Bantuan" variant="secondary" compact onPress={() => setAssistOpen(true)} />
            {myOrders.length > 0 && (
              <ActionButton
                label={`Pesanan (${activeOrders.length || myOrders.length})`}
                variant="primary"
                compact
                onPress={() => setTrackingOpen(true)}
              />
            )}
          </View>
        </View>

        {!snapshot.activeShift && (
          <View style={{ backgroundColor: '#EEF2E8', borderWidth: 1, borderColor: '#D4DCD0', borderRadius: 10, padding: 10 }}>
            <Text style={{ color: '#304D38', fontSize: 12, fontWeight: '600' }}>
              Mode lihat menu · Layanan pemesanan sedang bersiap dibuka oleh restoran.
            </Text>
          </View>
        )}

        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {/* Live Order Status Card for this customer session */}
        {latestOrder && (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#D8E2D7',
              borderRadius: 16,
              padding: 14,
              gap: 10,
            }}
          >
            <View style={ds.rowBetween}>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2, color: '#52695C' }}>PESANAN AKTIF ANDA</Text>
                <Text style={{ fontSize: 19, fontWeight: '800', color: '#203A30', letterSpacing: -0.4 }}>
                  {latestOrder.orderCode}
                </Text>
              </View>
              <StatusPill label={orderStatusMeta(latestOrder.status).label} tone={orderStatusMeta(latestOrder.status).tone} />
            </View>

            <View style={{ flexDirection: 'row', gap: 5 }}>
              {ORDER_STEPS.map((s, i) => {
                const reached = stepIndex(latestOrder.status) >= i;
                return (
                  <View key={s.key} style={{ flex: 1, gap: 4 }}>
                    <View style={{ height: 4, borderRadius: 2, backgroundColor: reached ? '#3B7252' : webTokens.customer.line }} />
                    <Text style={{ fontSize: 10, fontWeight: reached ? '700' : '500', color: reached ? '#245539' : webTokens.customer.muted }}>
                      {s.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: '#F3F5EF', borderRadius: 9, padding: 9 }}>
                <Text style={{ fontSize: 11, color: '#52695C' }}>Meja</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: webTokens.customer.ink }}>{latestOrder.tableName}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F3F5EF', borderRadius: 9, padding: 9 }}>
                <Text style={{ fontSize: 11, color: '#52695C' }}>Total Tagihan</Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: webTokens.customer.primary, fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(latestOrder.totals.total)}
                </Text>
              </View>
            </View>

            {['IN_KITCHEN', 'READY_TO_SERVE', 'SERVED'].includes(latestOrder.status) && (
              <ActionButton
                label={busyAction === `bill-${latestOrder.id}` ? 'Mengirim Tagihan…' : 'Minta Tagihan'}
                variant="accent"
                compact
                disabled={busyAction !== null}
                onPress={() => void handleRequestBill(latestOrder.id)}
              />
            )}
          </View>
        )}

        {/* Section head + Search */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <View>
            <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.4, color: '#77796F' }}>PILIH HIDANGAN</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: webTokens.customer.ink, letterSpacing: -0.5 }}>Menu kami</Text>
          </View>
          <View
            style={{
              flex: 1,
              maxWidth: 220,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#DFE3D9',
              borderRadius: 12,
              paddingHorizontal: 11,
              minHeight: 42,
            }}
          >
            <SearchIcon color={webTokens.customer.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari hidangan"
              placeholderTextColor="#7F8A83"
              accessibilityLabel="Cari hidangan"
              style={{ flex: 1, fontSize: 13, color: webTokens.customer.ink, paddingVertical: 6 }}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
                style={{ width: 44, height: 44, marginRight: -11, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: webTokens.customer.muted, fontSize: 16, fontWeight: '700' }}>×</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Pill Category Tabs with circular food thumbnails */}
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 7, paddingVertical: 2, paddingRight: 16 }}>
          {[{ id: 'all', name: 'Semua' }, ...snapshot.catalog.categories].map(cat => {
            const active = categoryId === cat.id;
            const thumb = cat.id === 'all' || !snapshot.catalog.qa ? null : CATEGORY_IMAGES[cat.id];
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${cat.name}, ${categoryCounts[cat.id] ?? 0} menu`}
                onPress={() => setCategoryId(cat.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingVertical: 5,
                  paddingLeft: 6,
                  paddingRight: 12,
                  minHeight: 44,
                  borderRadius: 30,
                  backgroundColor: active ? webTokens.customer.primary : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: active ? webTokens.customer.primary : '#DFE3D9',
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: '#F4F3EE',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {thumb ? (
                    <Image source={thumb} style={{ width: 24, height: 24 }} resizeMode="contain" />
                  ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 12, gap: 2 }}>
                      {[0, 1, 2, 3].map(d => (
                        <View key={d} style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#314239' }} />
                      ))}
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#3D4E43' }}>{cat.name}</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#E0EBDE' : '#69736A', fontVariant: ['tabular-nums'] }}>
                  {categoryCounts[cat.id] ?? 0}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Visual Product Grid */}
        {filteredMenu.length === 0 ? (
          <EmptyState
            title="Hidangan tidak ditemukan"
            subtitle="Coba kata kunci lain atau lihat semua kategori menu kami."
            actionLabel="Reset Pencarian"
            onAction={() => {
              setQuery('');
              setCategoryId('all');
            }}
          />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {filteredMenu.map(item => {
              const inCart = itemCountInCart[item.id] ?? 0;
              const catLabel = snapshot.catalog.categories.find(c => c.id === item.categoryId)?.name ?? '';
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setConfigItem(item)}
                  style={{
                    width: cardWidth,
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: inCart > 0 ? webTokens.customer.pickedBorder : webTokens.customer.cardBorder,
                    padding: 8,
                    gap: 5,
                    justifyContent: 'space-between',
                  }}
                >
                  <View
                    style={{
                      width: '100%',
                      aspectRatio: 1.18,
                      borderRadius: 11,
                      backgroundColor: getCategoryStageBg(item.categoryId),
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 7,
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
                          backgroundColor: '#244B36',
                          borderRadius: 6,
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{inCart}×</Text>
                      </View>
                    )}
                    <Image source={snapshot.catalog.qa ? getMenuImage(item.id) : item.image} style={{ width: '92%', height: '92%' }} resizeMode="contain" />
                  </View>

                  <View style={{ gap: 2, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 9, fontWeight: '700', letterSpacing: 0.7, color: '#627167', textTransform: 'uppercase' }}>
                      {catLabel}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: webTokens.customer.ink, letterSpacing: -0.3 }} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: webTokens.customer.muted, lineHeight: 15 }} numberOfLines={2}>
                      {item.description}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 6,
                      paddingHorizontal: 2,
                      borderTopWidth: 1,
                      borderColor: '#ECEEE7',
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#273D30', fontVariant: ['tabular-nums'], letterSpacing: -0.3 }}>
                      {formatRupiah(item.price)}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (item.variants.length > 0 || item.modifierGroups.length > 0) {
                          setConfigItem(item);
                        } else {
                          addSelection({ itemId: item.id, qty: 1, variantId: null, optionIds: [] }, item.name);
                        }
                      }}
                      accessibilityLabel={`Tambah ${item.name}`}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        backgroundColor: webTokens.customer.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 21, lineHeight: 23, fontWeight: '400' }}>+</Text>
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <SafeBottomSpacer extra={cartQty > 0 ? 84 : 24} />
      </ScrollView>

      {/* Recognizable Shopping Bag Floating Cart Pill (CP24) */}
      {cartQty > 0 && quote.error ? <Text accessibilityRole="alert" style={ds.muted}>{quote.error}</Text> : null}
      {cartQty > 0 && cartTotals && (
        <StickyFooter transparent>
          <Pressable
            onPress={() => setCartOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Lihat keranjang ${cartQty} item, total ${formatRupiah(cartTotals.total)}`}
            style={{
              backgroundColor: webTokens.customer.primary,
              borderRadius: 50,
              minHeight: 54,
              paddingLeft: 14,
              paddingRight: 8,
              paddingVertical: 6,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CartBagIcon color="#FFFFFF" />
              </View>
              <View>
                <Text style={{ color: '#D7E5DC', fontSize: 11, fontWeight: '600' }}>Keranjang · {cartQty} item</Text>
                <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(cartTotals.total)}
                </Text>
              </View>
            </View>
            <View
              style={{
                paddingHorizontal: 14,
                height: 40,
                borderRadius: 20,
                backgroundColor: webTokens.customer.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Pesan →</Text>
            </View>
          </Pressable>
        </StickyFooter>
      )}

      <ItemConfigModal
        item={configItem}
        onClose={() => setConfigItem(null)}
        onAdd={sel => addSelection(sel, configItem?.name ?? 'Menu')}
      />

      {/* Cart Bottom Sheet */}
      <SheetModal visible={cartOpen} title={`Pesananmu · ${selectedTable.name}`} onClose={() => setCartOpen(false)}>
        {pricedCart.length === 0 ? (
          <EmptyState
            title="Keranjang masih kosong"
            subtitle="Tambahkan hidangan favorit Anda dari menu untuk mulai memesan langsung dari meja."
            actionLabel="Telusuri Menu"
            onAction={() => setCartOpen(false)}
          />
        ) : (
          <>
            {pricedCart.map((line, idx) => (
              <View
                key={`${line.itemId}-${idx}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 9,
                  borderBottomWidth: 1,
                  borderColor: webTokens.customer.line,
                }}
              >
                <FoodPhoto itemId={line.itemId} size={46} radius={10} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: webTokens.customer.ink, fontSize: 14 }}>
                    {line.name}
                    {line.variantName ? ` (${line.variantName})` : ''}
                  </Text>
                  {line.optionNames.length > 0 && <Text style={ds.muted}>+ {line.optionNames.join(', ')}</Text>}
                  {!!line.note && <Text style={[ds.muted, { fontStyle: 'italic' }]}>{line.note}</Text>}
                  <Text style={[ds.money, { color: webTokens.customer.primary, marginTop: 2, fontSize: 13 }]}>
                    {formatRupiah(line.lineTotal)}
                  </Text>
                </View>
                <View style={ds.row}>
                  <ActionButton label="−" variant="secondary" compact onPress={() => adjustQty(idx, -1)} />
                  <Text style={[ds.money, { minWidth: 20, textAlign: 'center' }]}>{line.qty}</Text>
                  <ActionButton label="+" variant="secondary" compact onPress={() => adjustQty(idx, 1)} />
                </View>
              </View>
            ))}

            <InputField
              label="Catatan untuk Restoran (opsional)"
              value={orderNote}
              onChangeText={setOrderNote}
              placeholder="Contoh: minuman disajikan duluan"
            />

            {cartTotals && <TotalsBreakdown totals={cartTotals} finalLabel="Estimasi Total" />}

            <ActionButton
              label={
                busyAction === 'submit-order'
                  ? 'Mengirim Pesanan…'
                  : snapshot.activeShift
                    ? 'Kirim Pesanan →'
                    : 'Pemesanan Belum Tersedia'
              }
              disabled={!snapshot.activeShift || busyAction !== null}
              onPress={() => void handleSubmitOrder()}
              style={{ borderRadius: 14, minHeight: 50 }}
            />
            <Text style={[ds.muted, { textAlign: 'center' }]}>
              Bayar di kasir. Harga akhir dikonfirmasi oleh restoran.
            </Text>
          </>
        )}
      </SheetModal>

      {/* Table / Session Sheet — clear distinction between active session and new guest session (CP26/CP29) */}
      <SheetModal visible={tableSheetOpen} title="Meja & Sesi Tamu" onClose={() => setTableSheetOpen(false)}>
        <View style={[ds.panel, { backgroundColor: '#F3F7F1', borderColor: '#CFE0CE', gap: 6 }]}>
          <View style={ds.rowBetween}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: webTokens.customer.primary }}>
              SESI AKTIF · {selectedTable.name.toUpperCase()}
            </Text>
            <StatusPill label={myOrders.length > 0 ? `${myOrders.length} pesanan` : 'Belum memesan'} tone="success" />
          </View>
          <Text style={ds.muted}>
            {snapshot.catalog.qa?'Sesi ini tetap aktif saat berpindah peran QA atau setelah aplikasi dimulai ulang.':'Sesi tersimpan pada Local Hub.'}
          </Text>
          <InputField
            label="Nama Pemesan (opsional)"
            value={customerNameDraft}
            onChangeText={setCustomerNameDraft}
            placeholder="Contoh: Fauzan"
            maxLength={60}
          />
          <ActionButton
            label={busyAction === 'save-name' ? 'Menyimpan…' : 'Lanjutkan Sesi Ini'}
            variant="primary"
            compact
            disabled={busyAction !== null}
            onPress={() => void handleSaveSessionName()}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={[ds.sectionTitle, { fontSize: 14 }]}>Pindah Meja (Memulai Sesi Baru)</Text>
          <Text style={ds.muted}>
            Memilih meja lain otomatis memulai sesi tamu baru agar riwayat tamu sebelumnya tetap terisolasi.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {snapshot.tables.map(table => {
            const active = table.id === selectedTable.id;
            return (
              <Pressable
                key={table.id}
                disabled={busyAction !== null}
                onPress={() => void handleSelectTable(table.id)}
                style={[
                  ds.panel,
                  { width: '48%', gap: 4, padding: 12 },
                  active && { borderColor: webTokens.customer.primary, backgroundColor: '#EAF1E8' },
                ]}
              >
                <View style={ds.rowBetween}>
                  <Text style={{ fontWeight: '700', color: webTokens.customer.ink }}>{table.name}</Text>
                  <StatusPill label={table.occupied ? 'Terisi' : 'Kosong'} tone={table.occupied ? 'accent' : 'success'} />
                </View>
                <Text style={ds.muted}>
                  {table.areaName} · {table.capacity} kursi
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={ds.divider} />
        <ActionButton
          label={busyAction === 'new-session' ? 'Memulai Sesi Baru…' : 'Mulai Sesi Tamu Baru di Meja Ini'}
          variant="secondary"
          compact
          disabled={busyAction !== null}
          onPress={() => void handleStartNewSession()}
        />
      </SheetModal>

      {/* Order Tracking & Paid Receipt Sheet */}
      <SheetModal visible={trackingOpen} title={`Pesanan Saya · ${selectedTable.name}`} onClose={() => setTrackingOpen(false)}>
        {myOrders.map(order => {
          const st = orderStatusMeta(order.status);
          return (
            <View key={order.id} style={[ds.panel, { gap: 10 }]}>
              <View style={ds.rowBetween}>
                <Text style={ds.sectionTitle}>{order.orderCode}</Text>
                <StatusPill label={st.label} tone={st.tone} />
              </View>
              {order.items.map(i => (
                <View key={i.id} style={ds.rowBetween}>
                  <Text style={ds.body}>
                    {i.qty}× {i.name}
                  </Text>
                  <Text style={ds.muted}>{formatRupiah(i.lineTotal)}</Text>
                </View>
              ))}
              <TotalsBreakdown totals={order.totals} finalLabel={order.payment ? 'Total Pembayaran' : order.status === 'CANCELLED' ? 'Total Dibatalkan' : 'Total Tagihan'} />
              {['IN_KITCHEN', 'READY_TO_SERVE', 'SERVED'].includes(order.status) && (
                <ActionButton
                  label={busyAction === `bill-${order.id}` ? 'Mengirim Tagihan…' : 'Minta Tagihan'}
                  variant="accent"
                  disabled={busyAction !== null}
                  onPress={() => void handleRequestBill(order.id)}
                />
              )}
              {order.status === 'PAID' && (
                <ActionButton
                  label="Lihat Struk Digital"
                  variant="secondary"
                  onPress={() => {
                    setTrackingOpen(false);
                    setReceiptOrder(order);
                  }}
                />
              )}
            </View>
          );
        })}
      </SheetModal>

      {/* Assistance Sheet */}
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
        <ActionButton
          label={busyAction === 'assist' ? 'Mengirim Permintaan…' : 'Kirim Permintaan Bantuan'}
          disabled={busyAction !== null}
          onPress={() => void handleRequestAssistance()}
        />
      </SheetModal>

      <SheetModal visible={!!receiptOrder} title="Struk Digital" onClose={() => setReceiptOrder(null)}>
        {receiptOrder && <ReceiptPreview order={receiptOrder} />}
      </SheetModal>
    </View>
  );
}
