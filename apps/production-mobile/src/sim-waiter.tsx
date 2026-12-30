// CP18b + CP21 + CP24: Refined TAVORA Operations Waiter & Floor Plan workspace.
// - Non-clipping 3-tab bar (Pesanan / Denah / Permintaan)
// - Accurate capacity-matched table illustrations (2, 4, and 6 chairs)
// - Live waiting duration indicators from persisted timestamps, reduced nested borders

import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { formatRupiah, type SimMenuItem } from './sim-catalog';
import type { RestaurantSimEngine, SimOrder, SimSnapshot, SimTableStatus } from './sim-engine';
import {
  ActionButton,
  ds,
  EmptyState,
  FoodPhoto,
  OpsHeaderBar,
  orderStatusMeta,
  SafeBottomSpacer,
  SegmentedTabs,
  SheetModal,
  StatusPill,
  ToastBanner,
  TotalsBreakdown,
  webTokens,
} from './design-system';
import { ItemConfigModal } from './sim-item-modal';

type WaiterTab = 'orders' | 'floor' | 'requests';
type FloorFilter = 'all' | 'free' | 'occupied' | 'pending';

function formatWaitMinutes(createdAt: number, nowMs: number): string {
  const min = Math.max(0, Math.floor((nowMs - createdAt) / 60000));
  return min < 1 ? 'Baru saja' : `${min} mnt`;
}

// Capacity-accurate top-down table illustration (2, 4, or 6 seats — CP24).
function TableGraphic({ state, capacity }: { state: 'free' | 'open' | 'waiting'; capacity: number }) {
  const fill =
    state === 'open'
      ? webTokens.ops.tableOpenBg
      : state === 'waiting'
        ? webTokens.ops.tableWaitBg
        : webTokens.ops.tableFreeBg;
  const border =
    state === 'open'
      ? webTokens.ops.tableOpenBorder
      : state === 'waiting'
        ? webTokens.ops.tableWaitBorder
        : webTokens.ops.tableFreeBorder;

  const chairsPerSide = capacity >= 6 ? 3 : capacity >= 4 ? 2 : 1;
  const tableWidth = capacity >= 6 ? 72 : capacity >= 4 ? 58 : 42;

  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ height: 54, alignItems: 'center', justifyContent: 'center', marginVertical: 4 }}>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
        {Array.from({ length: chairsPerSide }).map((_, i) => (
          <View key={`t-${i}`} style={{ width: 16, height: 6, borderRadius: 3, backgroundColor: border }} />
        ))}
      </View>
      <View style={{ width: tableWidth, height: 28, borderRadius: 9, backgroundColor: fill, borderWidth: 1.5, borderColor: border, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: tableWidth - 14, height: 2, borderRadius: 1, backgroundColor: border, opacity: 0.45 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
        {Array.from({ length: chairsPerSide }).map((_, i) => (
          <View key={`b-${i}`} style={{ width: 16, height: 6, borderRadius: 3, backgroundColor: border }} />
        ))}
      </View>
    </View>
  );
}

export function WaiterWorkspace({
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
  const cols = width >= 900 ? 3 : 2;
  const tileWidth = cols === 3 ? '31.5%' : '47.8%';

  const [tab, setTab] = useState<WaiterTab>('orders');
  const [floorFilter, setFloorFilter] = useState<FloorFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<string>('');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') setNowMs(Date.now());
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const activeOrders = useMemo(
    () => snapshot.orders.filter(o => !['PAID', 'CANCELLED'].includes(o.status)),
    [snapshot.orders],
  );
  const needsActionCount = activeOrders.filter(
    o => o.status === 'PENDING_CONFIRMATION' || o.status === 'READY_TO_SERVE',
  ).length;
  const openRequests = useMemo(
    () => snapshot.serviceRequests.filter(r => r.status === 'OPEN'),
    [snapshot.serviceRequests],
  );
  const selectedOrder: SimOrder | null = snapshot.orders.find(o => o.id === selectedOrderId) ?? null;

  function tableState(table: SimTableStatus): 'free' | 'open' | 'waiting' {
    const tOrders = activeOrders.filter(o => o.tableId === table.id);
    if (tOrders.some(o => o.status === 'PENDING_CONFIRMATION' || o.status === 'BILL_REQUESTED') || table.pendingRequests > 0) {
      return 'waiting';
    }
    return table.occupied ? 'open' : 'free';
  }

  const areas = useMemo(() => {
    const names = Array.from(new Set(snapshot.tables.map(t => t.areaName)));
    return names.map(name => ({
      name,
      tables: snapshot.tables.filter(t => {
        if (t.areaName !== name) return false;
        const st = tableState(t);
        if (floorFilter === 'free') return st === 'free';
        if (floorFilter === 'occupied') return st === 'open';
        if (floorFilter === 'pending') return st === 'waiting';
        return true;
      }),
    }));
  }, [snapshot.tables, activeOrders, floorFilter]);

  const counts = {
    all: snapshot.tables.length,
    free: snapshot.tables.filter(t => tableState(t) === 'free').length,
    occupied: snapshot.tables.filter(t => tableState(t) === 'open').length,
    pending: snapshot.tables.filter(t => tableState(t) === 'waiting').length,
  };

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.ops.canvas }}>
      <OpsHeaderBar
        workspaceLabel="OPERATIONS"
        roleLabel="Pelayan · Meja, Konfirmasi & Pengantaran"
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'orders', label: 'Pesanan', count: needsActionCount || activeOrders.length },
          { key: 'floor', label: 'Denah', count: snapshot.tables.filter(t => t.occupied).length },
          { key: 'requests', label: 'Permintaan', count: openRequests.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 12, gap: 11 }}>
        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {tab === 'orders' && (
          <>
            {activeOrders.length === 0 ? (
              <EmptyState
                title="Belum Ada Pesanan Aktif"
                subtitle="Pesanan dari pelanggan meja akan masuk ke sini untuk dikonfirmasi ke dapur dan diantar saat siap."
              />
            ) : (
              activeOrders.map(order => {
                const st = orderStatusMeta(order.status);
                const borderAccent =
                  order.status === 'PENDING_CONFIRMATION'
                    ? webTokens.ops.inboxAccent
                    : order.status === 'READY_TO_SERVE'
                      ? webTokens.ops.billsAccent
                      : '#CBD4CE';
                return (
                  <View key={order.id} style={[ds.panel, { borderLeftWidth: 4, borderLeftColor: borderAccent, gap: 9 }]}>
                    <View style={ds.rowBetween}>
                      <View style={{ flex: 1 }}>
                        <Text style={ds.sectionTitle}>
                          {order.tableName ?? 'Bawa Pulang'} · {order.orderCode}
                        </Text>
                        <Text style={ds.muted}>
                          {formatWaitMinutes(order.createdAt, nowMs)} · {order.items.reduce((s, i) => s + i.qty, 0)} item ·{' '}
                          {formatRupiah(order.totals.total)}
                        </Text>
                      </View>
                      <StatusPill label={st.label} tone={st.tone} />
                    </View>

                    <View style={{ gap: 3 }}>
                      {order.items.map(i => (
                        <View key={i.id} style={ds.rowBetween}>
                          <Text style={ds.body}>
                            {i.qty}× {i.name}
                            {i.variantName ? ` (${i.variantName})` : ''}
                            {i.optionNames.length ? ` + ${i.optionNames.join(', ')}` : ''}
                          </Text>
                          <Text style={ds.muted}>{formatRupiah(i.lineTotal)}</Text>
                        </View>
                      ))}
                      {!!order.note && <Text style={[ds.muted, { fontStyle: 'italic' }]}>Catatan: {order.note}</Text>}
                    </View>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {order.status === 'PENDING_CONFIRMATION' && (
                        <ActionButton
                          label="Terima & Kirim Dapur"
                          variant="accent"
                          onPress={() => {
                            void act(e => e.confirmOrder({ actorRole: 'waiter', orderId: order.id })).then(o => {
                              if (o) setToast(`Pesanan ${o.orderCode} dikirim ke dapur.`);
                            });
                          }}
                          style={{ flex: 1 }}
                        />
                      )}
                      {order.status === 'READY_TO_SERVE' && (
                        <ActionButton
                          label="Antar & Tandai Disajikan"
                          variant="primary"
                          onPress={() => {
                            void act(e => e.markOrderServed({ actorRole: 'waiter', orderId: order.id })).then(o => {
                              if (o) setToast(`Pesanan ${o.orderCode} disajikan ke ${o.tableName ?? 'tamu'}.`);
                            });
                          }}
                          style={{ flex: 1 }}
                        />
                      )}
                      {order.status === 'SERVED' && (
                        <ActionButton
                          label="Ajukan Tagihan"
                          variant="secondary"
                          compact
                          onPress={() => {
                            void act(e => e.requestBill({ actorRole: 'waiter', orderId: order.id })).then(o => {
                              if (o) setToast(`Tagihan ${o.orderCode} diteruskan ke kasir.`);
                            });
                          }}
                        />
                      )}
                      <ActionButton label="Detail / Tambah" variant="secondary" compact onPress={() => setSelectedOrderId(order.id)} />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {tab === 'floor' && (
          <View style={{ gap: 12 }}>
            {/* Compact floor filters without extra outer card */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  ['all', 'Semua', counts.all],
                  ['free', 'Tersedia', counts.free],
                  ['occupied', 'Terisi', counts.occupied],
                  ['pending', 'Perlu Aksi', counts.pending],
                ] as const
              ).map(([key, label, count]) => {
                const active = floorFilter === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${label}, ${count} meja`}
                    onPress={() => setFloorFilter(key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 12,
                      minHeight: 44,
                      borderRadius: 9,
                      backgroundColor: active ? '#282B26' : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: active ? '#282B26' : '#DFE3DC',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#383A35' }}>{label}</Text>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#D5DDD7' : webTokens.ops.muted }}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>

            {areas.map(area => (
              <View key={area.name} style={{ gap: 8 }}>
                <View style={ds.rowBetween}>
                  <Text style={ds.sectionTitle}>{area.name}</Text>
                  <Text style={ds.muted}>{area.tables.length} meja</Text>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  {area.tables.map(table => {
                    const st = tableState(table);
                    const dotColor =
                      st === 'open'
                        ? webTokens.ops.tableOpenDot
                        : st === 'waiting'
                          ? webTokens.ops.tableWaitDot
                          : webTokens.ops.tableFreeDot;
                    const labelColor = st === 'open' ? '#973B28' : st === 'waiting' ? '#8A5B1E' : '#46584A';
                    const stateText = st === 'open' ? 'Tagihan aktif' : st === 'waiting' ? 'Perlu tindakan' : 'Tersedia';
                    const tableOrder = activeOrders.find(o => o.tableId === table.id);

                    return (
                      <Pressable
                        key={table.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${table.name}, ${table.capacity} kursi, ${stateText}${table.occupied ? `, ${formatRupiah(table.activeTotal)}` : ''}`}
                        accessibilityHint={tableOrder ? 'Ketuk untuk membuka detail pesanan meja' : undefined}
                        onPress={() => {
                          if (tableOrder) setSelectedOrderId(tableOrder.id);
                        }}
                        style={{
                          width: tileWidth,
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1,
                          borderColor: st === 'waiting' ? webTokens.ops.tableWaitBorder : '#E2E3DA',
                          borderRadius: 13,
                          padding: 11,
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <View style={[ds.rowBetween, { alignSelf: 'stretch' }]}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: webTokens.ops.ink }}>{table.name}</Text>
                          <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: dotColor }} />
                        </View>
                        <TableGraphic state={st} capacity={table.capacity} />
                        <Text style={ds.muted}>
                          {table.capacity} kursi{table.oldestActiveOrderAt ? ` · ${formatWaitMinutes(table.oldestActiveOrderAt, nowMs)}` : ''}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: labelColor }}>{stateText}</Text>
                        {table.occupied && (
                          <Text style={{ fontSize: 13, fontWeight: '800', color: webTokens.ops.ink, fontVariant: ['tabular-nums'] }}>
                            {formatRupiah(table.activeTotal)}
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'requests' && (
          <>
            {openRequests.length === 0 ? (
              <EmptyState title="Tidak Ada Permintaan Terbuka" subtitle="Permintaan bantuan meja dan permintaan tagihan pelanggan akan muncul di sini." />
            ) : (
              openRequests.map(req => (
                <View key={req.id} style={[ds.panel, { borderLeftWidth: 4, borderLeftColor: webTokens.ops.inboxAccent, gap: 8 }]}>
                  <View style={ds.rowBetween}>
                    <View>
                      <Text style={ds.sectionTitle}>{req.tableName}</Text>
                      <Text style={ds.muted}>{formatWaitMinutes(req.createdAt, nowMs)}</Text>
                    </View>
                    <StatusPill label={req.kind === 'BILL' ? 'Minta Tagihan' : 'Bantuan Meja'} tone={req.kind === 'BILL' ? 'warning' : 'accent'} />
                  </View>
                  <Text style={ds.body}>{req.note}</Text>
                  {req.orderCode && <Text style={ds.muted}>Pesanan: {req.orderCode}</Text>}
                  <ActionButton
                    label="Tandai Selesai"
                    variant="secondary"
                    compact
                    onPress={() => {
                      void act(e => e.resolveServiceRequest({ actorRole: 'waiter', requestId: req.id })).then(() => {
                        setToast(`Permintaan di ${req.tableName} diselesaikan.`);
                      });
                    }}
                  />
                </View>
              ))
            )}
          </>
        )}

        <SafeBottomSpacer />
      </ScrollView>

      <SheetModal visible={!!selectedOrder} title={selectedOrder ? `Detail ${selectedOrder.orderCode}` : ''} onClose={() => setSelectedOrderId(null)}>
        {selectedOrder && (
          <>
            <View style={ds.rowBetween}>
              <Text style={ds.sectionTitle}>{selectedOrder.tableName ?? 'Bawa Pulang'}</Text>
              <StatusPill label={orderStatusMeta(selectedOrder.status).label} tone={orderStatusMeta(selectedOrder.status).tone} />
            </View>
            <View style={{ gap: 8 }}>
              {selectedOrder.items.map(item => (
                <View key={item.id} style={ds.rowBetween}>
                  <FoodPhoto itemId={item.itemId} size={40} radius={8} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '600', color: webTokens.ops.ink }}>
                      {item.qty}× {item.name}
                    </Text>
                    {item.optionNames.length > 0 && <Text style={ds.muted}>+ {item.optionNames.join(', ')}</Text>}
                  </View>
                  <Text style={ds.money}>{formatRupiah(item.lineTotal)}</Text>
                </View>
              ))}
              <TotalsBreakdown totals={selectedOrder.totals} finalLabel="Total Tagihan" />
            </View>
            {!['PAID', 'CANCELLED'].includes(selectedOrder.status) && (
              <ActionButton label="+ Tambah Menu ke Pesanan Ini" onPress={() => setAddMenuOpen(true)} />
            )}
          </>
        )}
      </SheetModal>

      <SheetModal visible={addMenuOpen} title="Pilih Menu Tambahan" onClose={() => setAddMenuOpen(false)}>
        {snapshot.catalog.items.map(item => (
          <Pressable
            key={item.id}
            onPress={() => {
              setAddMenuOpen(false);
              setConfigItem(item);
            }}
            style={[ds.panel, ds.rowBetween, { padding: 10 }]}
          >
            <View style={ds.row}>
              <FoodPhoto itemId={item.id} categoryId={item.categoryId} size={44} radius={9} />
              <View>
                <Text style={{ fontWeight: '700', color: webTokens.ops.ink }}>{item.name}</Text>
                <Text style={ds.muted}>{formatRupiah(item.price)}</Text>
              </View>
            </View>
            <Text style={{ color: webTokens.ops.primary, fontWeight: '700' }}>Tambah →</Text>
          </Pressable>
        ))}
      </SheetModal>

      <ItemConfigModal
        item={configItem}
        onClose={() => setConfigItem(null)}
        onAdd={sel => {
          if (!selectedOrder) return;
          void act(e => e.addItemsToOrder({ actorRole: 'waiter', orderId: selectedOrder.id, selections: [sel] })).then(o => {
            if (o) setToast(`Menu tambahan dikirim ke dapur untuk ${o.orderCode}.`);
          });
        }}
      />
    </View>
  );
}
