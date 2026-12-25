// CP17: Faithful native reconstruction of the Dapur by TAVORA Customer Self-Ordering experience.
// Mirrors rc114/app/apps/unified-lab/customer.html + customer.css (EA25 / EA32 / EA178):
// - Alabaster #F8F7F3 canvas, Dapur by TAVORA header + pill cart button
// - Deep forest #233D32 hero banner with floating nasi goreng photography & concentric rings
// - Pill category tabs with circular food thumbnails + item counts
// - Visual 2-col (phone) / 3-col (tablet) photo-led menu cards with in-cart badges & circular + CTA
// - Floating dark #294A39 cart jump pill, bottom-sheet cart with item thumbnails & checkout breakdown
// - EA32 order tracking card, table/QR selector sheet, assistance request, bill request, digital receipt

import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  SheetModal,
  StatusPill,
  StickyFooter,
  ToastBanner,
  TotalsBreakdown,
  webTokens,
} from './design-system';
import { ItemConfigModal } from './sim-item-modal';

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
  qaTrigger,
}: {
  snapshot: SimSnapshot;
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
  qaTrigger: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 760;
  const cols = width >= 960 ? 3 : 2;
  const cardWidth = cols === 3 ? '31.7%' : '48.2%';

  const [tableId, setTableId] = useState<string>(snapshot.tables[0]?.id ?? 't1');
  const [customerName, setCustomerName] = useState<string>('');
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

  const selectedTable = snapshot.tables.find(t => t.id === tableId) ?? snapshot.tables[0]!;
  const tableOrders = useMemo(
    () => snapshot.orders.filter(o => o.tableId === selectedTable.id && o.status !== 'CANCELLED'),
    [snapshot.orders, selectedTable.id],
  );
  const activeOrders = tableOrders.filter(o => o.status !== 'PAID');
  const latestOrder = tableOrders[0] ?? null;

  const filteredMenu = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIM_MENU.filter(item => {
      if (categoryId !== 'all' && item.categoryId !== categoryId) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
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

  function addSelection(sel: CartSelectionInput, itemName: string) {
    setCart(prev => [...prev, sel]);
    setToast(`${itemName} ditambahkan ke keranjang.`);
  }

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
    if (!cart.length) return;
    const order = await act(e =>
      e.createOrder({
        actorRole: 'customer',
        source: 'CUSTOMER',
        tableId: selectedTable.id,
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
      setToast(`Pesanan ${order.orderCode} terkirim ke pelayan.`);
    }
  }

  async function handleRequestAssistance() {
    const res = await act(e =>
      e.requestAssistance({
        actorRole: 'customer',
        tableId: selectedTable.id,
        orderId: activeOrders[0]?.id ?? null,
        note: assistNote.trim() || 'Mohon bantuan pelayan di meja',
      }),
    );
    if (res) {
      setAssistNote('');
      setAssistOpen(false);
      setToast(`Permintaan bantuan dari ${selectedTable.name} dikirim.`);
    }
  }

  const categoryCounts: Record<string, number> = {
    all: SIM_MENU.length,
    food: SIM_MENU.filter(m => m.categoryId === 'food').length,
    drink: SIM_MENU.filter(m => m.categoryId === 'drink').length,
    snack: SIM_MENU.filter(m => m.categoryId === 'snack').length,
  };

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.customer.canvas }}>
      {/* Clean Dapur by TAVORA header (customer.html .bar) */}
      <View
        style={{
          paddingTop: Math.max(insets.top + 8, 14),
          paddingBottom: 10,
          paddingHorizontal: 18,
          backgroundColor: webTokens.customer.canvas,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <DapurBrandMark subtitle="BY TAVORA" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {qaTrigger}
          <Pressable
            onPress={() => setCartOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Buka keranjang, ${cartQty} item`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#D8DED3',
              borderRadius: 40,
              paddingVertical: 6,
              paddingHorizontal: 10,
              minHeight: 42,
            }}
          >
            {isTablet && (
              <Text style={{ fontSize: 13, fontWeight: '600', color: webTokens.customer.ink }}>Pesanan</Text>
            )}
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: webTokens.customer.brandMark,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {cartQty}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 4, gap: 16 }}>
        {/* Deep forest hero banner matching customer_mixed_mobile.png (.welcome) */}
        <View
          style={{
            backgroundColor: webTokens.customer.heroBg,
            borderRadius: 20,
            paddingVertical: 20,
            paddingHorizontal: 18,
            minHeight: 152,
            overflow: 'hidden',
            justifyContent: 'center',
          }}
        >
          {/* Decorative concentric rings behind hero dish */}
          <View
            style={{
              position: 'absolute',
              right: -24,
              top: -18,
              width: 190,
              height: 190,
              borderRadius: 95,
              borderWidth: 1,
              borderColor: 'rgba(211, 226, 206, 0.22)',
              backgroundColor: 'rgba(211, 226, 206, 0.05)',
            }}
          />
          <Image
            source={HERO_FOOD_IMAGE}
            style={{
              position: 'absolute',
              right: -6,
              bottom: 6,
              width: isTablet ? 185 : 138,
              height: isTablet ? 160 : 126,
            }}
            resizeMode="contain"
          />
          <View style={{ maxWidth: isTablet ? '64%' : '62%', gap: 6 }}>
            <Text style={{ color: webTokens.customer.heroEyebrow, fontSize: 10, fontWeight: '700', letterSpacing: 1.5 }}>
              MENU DINE-IN · {selectedTable.name.toUpperCase()}
            </Text>
            <Text style={{ color: '#FFFFFF', fontSize: isTablet ? 34 : 26, fontWeight: '800', lineHeight: isTablet ? 36 : 29, letterSpacing: -0.9 }}>
              Makan enak,{'\n'}pilih sesukamu<Text style={{ color: webTokens.customer.heroDot }}>.</Text>
            </Text>
            <Text style={{ color: webTokens.customer.heroSub, fontSize: 12, lineHeight: 17 }}>
              Pilih hidangan, pesan langsung dari meja.
            </Text>
          </View>
        </View>

        {/* Compact table identity & assistance bar */}
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: webTokens.customer.cardBorder,
            borderRadius: 14,
            paddingVertical: 10,
            paddingHorizontal: 13,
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
              {customerName ? `Tamu: ${customerName} · ` : ''}Ketuk untuk ganti meja / pindai QR
            </Text>
          </Pressable>
          <View style={ds.row}>
            <ActionButton label="Bantuan" variant="secondary" compact onPress={() => setAssistOpen(true)} />
            {tableOrders.length > 0 && (
              <ActionButton
                label={`Status (${activeOrders.length || tableOrders.length})`}
                variant="primary"
                compact
                onPress={() => setTrackingOpen(true)}
              />
            )}
          </View>
        </View>

        {!snapshot.activeShift && (
          <View style={ds.bannerWarn}>
            <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '600' }}>
              Shift kasir belum dibuka. Anda dapat menelusuri menu; buka shift di peran Kasir untuk mengirim pesanan.
            </Text>
          </View>
        )}

        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {/* Live EA32 Order Status Card inline if an active order exists */}
        {latestOrder && latestOrder.status !== 'PAID' && (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#D8E2D7',
              borderRadius: 18,
              padding: 16,
              gap: 12,
            }}
          >
            <View style={ds.rowBetween}>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.3, color: '#52695C' }}>STATUS PESANAN AKTIF</Text>
                <Text style={{ fontSize: 20, fontWeight: '800', color: '#203A30', letterSpacing: -0.4 }}>
                  {latestOrder.orderCode}
                </Text>
              </View>
              <StatusPill label={orderStatusMeta(latestOrder.status).label} tone={orderStatusMeta(latestOrder.status).tone} />
            </View>

            <View style={{ flexDirection: 'row', gap: 6 }}>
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
              <View style={{ flex: 1, backgroundColor: '#F3F5EF', borderRadius: 10, padding: 10 }}>
                <Text style={{ fontSize: 11, color: '#52695C' }}>Meja</Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: webTokens.customer.ink }}>{latestOrder.tableName}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F3F5EF', borderRadius: 10, padding: 10 }}>
                <Text style={{ fontSize: 11, color: '#52695C' }}>Total Tagihan</Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: webTokens.customer.primary, fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(latestOrder.totals.total)}
                </Text>
              </View>
            </View>

            {['IN_KITCHEN', 'READY_TO_SERVE', 'SERVED'].includes(latestOrder.status) && (
              <ActionButton
                label="Minta Tagihan ke Kasir"
                variant="accent"
                compact
                onPress={() => {
                  void act(e => e.requestBill({ actorRole: 'customer', orderId: latestOrder.id })).then(u => {
                    if (u) setToast(`Permintaan tagihan ${u.orderCode} dikirim ke kasir.`);
                  });
                }}
              />
            )}
          </View>
        )}

        {/* Section head: PILIH HIDANGAN / Menu kami + rounded Search (customer_mixed_mobile.png) */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View>
            <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.5, color: '#77796F' }}>PILIH HIDANGAN</Text>
            <Text style={{ fontSize: 22, fontWeight: '800', color: webTokens.customer.ink, letterSpacing: -0.6 }}>Menu kami</Text>
          </View>
          <View
            style={{
              flex: 1,
              maxWidth: 230,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#DFE3D9',
              borderRadius: 14,
              paddingHorizontal: 12,
              minHeight: 44,
            }}
          >
            <Text style={{ color: webTokens.customer.muted, marginRight: 6, fontSize: 14 }}>⌕</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Cari hidangan"
              placeholderTextColor="#7F8A83"
              style={{ flex: 1, fontSize: 13, color: webTokens.customer.ink, paddingVertical: 8 }}
            />
          </View>
        </View>

        {/* Pill Category Tabs with circular food thumbnails & item counts (customer.css EA25 .category-tab) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {[{ id: 'all', name: 'Semua' }, ...SIM_CATEGORIES].map(cat => {
            const active = categoryId === cat.id;
            const thumb = cat.id === 'all' ? null : CATEGORY_IMAGES[cat.id];
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategoryId(cat.id)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7,
                  paddingVertical: 6,
                  paddingLeft: 7,
                  paddingRight: 13,
                  minHeight: 46,
                  borderRadius: 30,
                  backgroundColor: active ? webTokens.customer.primary : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: active ? webTokens.customer.primary : '#DFE3D9',
                }}
              >
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: '#F4F3EE',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {thumb ? (
                    <Image source={thumb} style={{ width: 26, height: 26 }} resizeMode="contain" />
                  ) : (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 14, gap: 2 }}>
                      {[0, 1, 2, 3].map(d => (
                        <View key={d} style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#314239' }} />
                      ))}
                    </View>
                  )}
                </View>
                <Text style={{ fontSize: 13, fontWeight: '700', color: active ? '#FFFFFF' : '#3D4E43' }}>{cat.name}</Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: active ? '#E0EBDE' : '#69736A',
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {categoryCounts[cat.id] ?? 0}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={ds.rowBetween}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: webTokens.customer.ink, letterSpacing: -0.4 }}>
            {categoryId === 'all' ? 'Semua hidangan' : SIM_CATEGORIES.find(c => c.id === categoryId)?.name}
          </Text>
          <Text style={ds.muted}>{filteredMenu.length} menu</Text>
        </View>

        {/* Visual Product Grid (customer.css EA25 .menu .item) */}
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {filteredMenu.map(item => {
              const inCart = itemCountInCart[item.id] ?? 0;
              const catLabel = SIM_CATEGORIES.find(c => c.id === item.categoryId)?.name ?? '';
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setConfigItem(item)}
                  style={{
                    width: cardWidth,
                    backgroundColor: '#FFFFFF',
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: inCart > 0 ? webTokens.customer.pickedBorder : webTokens.customer.cardBorder,
                    padding: 9,
                    gap: 6,
                    justifyContent: 'space-between',
                  }}
                >
                  <View
                    style={{
                      width: '100%',
                      aspectRatio: 1.15,
                      borderRadius: 12,
                      backgroundColor: getCategoryStageBg(item.categoryId),
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 8,
                      position: 'relative',
                    }}
                  >
                    {inCart > 0 && (
                      <View
                        style={{
                          position: 'absolute',
                          top: 6,
                          left: 6,
                          zIndex: 2,
                          backgroundColor: '#244B36',
                          borderRadius: 6,
                          paddingHorizontal: 7,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{inCart} di keranjang</Text>
                      </View>
                    )}
                    <Image source={getMenuImage(item.id)} style={{ width: '92%', height: '92%' }} resizeMode="contain" />
                  </View>

                  <View style={{ gap: 2, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 9, fontWeight: '700', letterSpacing: 0.7, color: '#627167', textTransform: 'uppercase' }}>
                      {catLabel}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: webTokens.customer.ink, letterSpacing: -0.3 }} numberOfLines={1}>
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
                      paddingTop: 7,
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
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: webTokens.customer.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 22, lineHeight: 24, fontWeight: '400' }}>+</Text>
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <SafeBottomSpacer extra={cartQty > 0 ? 84 : 24} />
      </ScrollView>

      {/* Floating pill cart bar matching customer.css .cart-jump */}
      {cartQty > 0 && cartTotals && (
        <StickyFooter transparent>
          <Pressable
            onPress={() => setCartOpen(true)}
            style={{
              backgroundColor: webTokens.customer.primary,
              borderRadius: 50,
              minHeight: 56,
              paddingLeft: 20,
              paddingRight: 8,
              paddingVertical: 7,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View>
              <Text style={{ color: '#D7E5DC', fontSize: 11, fontWeight: '600' }}>Keranjang · {cartQty} item</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {formatRupiah(cartTotals.total)}
              </Text>
            </View>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: webTokens.customer.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700' }}>→</Text>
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
          <EmptyState title="Keranjang masih kosong" subtitle="Tambahkan hidangan dari menu untuk mulai memesan dari meja Anda." />
        ) : (
          <>
            {pricedCart.map((line, idx) => (
              <View
                key={`${line.itemId}-${idx}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderColor: webTokens.customer.line,
                }}
              >
                <FoodPhoto itemId={line.itemId} size={48} radius={10} />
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

            {cartTotals && <TotalsBreakdown totals={cartTotals} />}

            <ActionButton
              label={snapshot.activeShift ? 'Kirim Pesanan →' : 'Shift Kasir Belum Dibuka'}
              disabled={!snapshot.activeShift}
              onPress={() => void handleSubmitOrder()}
              style={{ borderRadius: 16, minHeight: 50 }}
            />
            <Text style={[ds.muted, { textAlign: 'center' }]}>
              Bayar di kasir. Harga akhir termasuk biaya layanan 5% dan PB1 10%.
            </Text>
          </>
        )}
      </SheetModal>

      {/* Table / QR Selector Sheet */}
      <SheetModal visible={tableSheetOpen} title="Pilih Meja / Simulasi QR" onClose={() => setTableSheetOpen(false)}>
        <InputField
          label="Nama Pemesan (opsional)"
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Contoh: Fauzan"
          maxLength={60}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {snapshot.tables.map(table => {
            const active = table.id === selectedTable.id;
            return (
              <Pressable
                key={table.id}
                onPress={() => {
                  setTableId(table.id);
                  setTableSheetOpen(false);
                }}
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
                <Text style={{ fontSize: 10, fontWeight: '700', color: webTokens.customer.primary }}>{table.qrCode}</Text>
              </Pressable>
            );
          })}
        </View>
      </SheetModal>

      {/* Order Tracking & History Sheet */}
      <SheetModal visible={trackingOpen} title={`Pesanan · ${selectedTable.name}`} onClose={() => setTrackingOpen(false)}>
        {tableOrders.map(order => {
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
              <TotalsBreakdown totals={order.totals} />
              {['IN_KITCHEN', 'READY_TO_SERVE', 'SERVED'].includes(order.status) && (
                <ActionButton
                  label="Minta Tagihan"
                  variant="accent"
                  onPress={() => {
                    void act(e => e.requestBill({ actorRole: 'customer', orderId: order.id })).then(u => {
                      if (u) setToast(`Permintaan tagihan ${u.orderCode} dikirim.`);
                    });
                  }}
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
        <ActionButton label="Kirim Permintaan Bantuan" onPress={() => void handleRequestAssistance()} />
      </SheetModal>

      <SheetModal visible={!!receiptOrder} title="Struk Digital" onClose={() => setReceiptOrder(null)}>
        {receiptOrder && <ReceiptPreview order={receiptOrder} />}
      </SheetModal>
    </View>
  );
}
