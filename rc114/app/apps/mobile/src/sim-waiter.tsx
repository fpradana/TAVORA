// CP13a: Waiter operations workspace for TAVORA Product Experience Alpha.
// Floor/table overview, occupancy, incoming customer orders, order confirmation, order additions,
// service requests, food delivery status, and bill requests.

import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { formatRupiah, SIM_MENU, type SimMenuItem } from './sim-catalog';
import type { RestaurantSimEngine, SimOrder, SimSnapshot } from './sim-engine';
import {
  ActionButton,
  ds,
  EmptyState,
  orderStatusMeta,
  SafeBottomSpacer,
  SegmentedTabs,
  SheetModal,
  StatusPill,
  theme,
  TotalsBreakdown,
} from './design-system';
import { ItemConfigModal } from './sim-item-modal';

type WaiterTab = 'incoming' | 'floor' | 'requests';

export function WaiterWorkspace({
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

  const [tab, setTab] = useState<WaiterTab>('incoming');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [configItem, setConfigItem] = useState<SimMenuItem | null>(null);
  const [notice, setNotice] = useState<string>('');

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

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'incoming', label: 'Pesanan', count: needsActionCount },
          { key: 'floor', label: 'Denah Meja', count: snapshot.tables.filter(t => t.occupied).length },
          { key: 'requests', label: 'Permintaan', count: openRequests.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }}>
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

        {tab === 'incoming' && (
          <>
            {activeOrders.length === 0 ? (
              <EmptyState
                title="Belum Ada Pesanan Aktif"
                subtitle="Pesanan dari pelanggan meja akan masuk ke sini untuk dikonfirmasi ke dapur dan diantar saat siap."
              />
            ) : (
              activeOrders.map(order => {
                const st = orderStatusMeta(order.status);
                return (
                  <View key={order.id} style={[ds.surface, { gap: 10 }]}>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.sectionTitle}>
                          {order.orderCode} · {order.tableName ?? 'Bawa Pulang'}
                        </Text>
                        <Text style={ds.muted}>
                          {order.customerName ? `${order.customerName} · ` : ''}
                          {order.items.reduce((s, i) => s + i.qty, 0)} item · {formatRupiah(order.totals.total)}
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
                          {i.note ? ` · "${i.note}"` : ''}
                        </Text>
                      ))}
                      {!!order.note && <Text style={[ds.muted, { fontStyle: 'italic' }]}>Catatan pesanan: {order.note}</Text>}
                    </View>

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {order.status === 'PENDING_CONFIRMATION' && (
                        <ActionButton
                          label="Konfirmasi & Kirim ke Dapur"
                          variant="accent"
                          onPress={() => {
                            void act(e => e.confirmOrder({ actorRole: 'waiter', orderId: order.id })).then(o => {
                              if (o) setNotice(`Pesanan ${o.orderCode} dikirim ke dapur.`);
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
                              if (o) setNotice(`Pesanan ${o.orderCode} telah disajikan ke ${o.tableName ?? 'tamu'}.`);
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
                              if (o) setNotice(`Tagihan ${o.orderCode} diteruskan ke kasir.`);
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {snapshot.tables.map(table => (
              <View
                key={table.id}
                style={[
                  ds.surface,
                  { width: isTablet ? '31.8%' : '48.2%', gap: 6 },
                  table.occupied && { borderColor: theme.brand },
                ]}
              >
                <View style={ds.rowBetween}>
                  <Text style={ds.sectionTitle}>{table.name}</Text>
                  <StatusPill label={table.occupied ? 'Terisi' : 'Kosong'} tone={table.occupied ? 'brand' : 'neutral'} />
                </View>
                <Text style={ds.muted}>
                  {table.areaName} · {table.capacity} kursi
                </Text>
                {table.occupied ? (
                  <Text style={[ds.money, { color: theme.brand, fontSize: 13 }]}>
                    {table.activeOrderCount} pesanan · {formatRupiah(table.activeTotal)}
                  </Text>
                ) : (
                  <Text style={ds.muted}>Siap menerima tamu</Text>
                )}
                {table.pendingRequests > 0 && <StatusPill label={`${table.pendingRequests} permintaan`} tone="accent" />}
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
                <View key={req.id} style={[ds.surface, { gap: 8 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.sectionTitle}>{req.tableName}</Text>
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
                        setNotice(`Permintaan di ${req.tableName} diselesaikan.`);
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
            <View style={[ds.surface, { gap: 8 }]}>
              {selectedOrder.items.map(item => (
                <View key={item.id} style={ds.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '600', color: theme.ink }}>
                      {item.qty}× {item.name}
                    </Text>
                    {item.optionNames.length > 0 && <Text style={ds.muted}>+ {item.optionNames.join(', ')}</Text>}
                  </View>
                  <Text style={ds.money}>{formatRupiah(item.lineTotal)}</Text>
                </View>
              ))}
              <View style={ds.divider} />
              <TotalsBreakdown totals={selectedOrder.totals} />
            </View>
            {!['PAID', 'CANCELLED'].includes(selectedOrder.status) && (
              <ActionButton label="+ Tambah Menu ke Pesanan Ini" onPress={() => setAddMenuOpen(true)} />
            )}
          </>
        )}
      </SheetModal>

      <SheetModal visible={addMenuOpen} title="Pilih Menu Tambahan" onClose={() => setAddMenuOpen(false)}>
        {SIM_MENU.map(item => (
          <Pressable
            key={item.id}
            onPress={() => {
              setAddMenuOpen(false);
              setConfigItem(item);
            }}
            style={[ds.surface, ds.rowBetween]}
          >
            <View>
              <Text style={{ fontWeight: '700', color: theme.ink }}>{item.name}</Text>
              <Text style={ds.muted}>{formatRupiah(item.price)}</Text>
            </View>
            <Text style={{ color: theme.brand, fontWeight: '700' }}>Tambah →</Text>
          </Pressable>
        ))}
      </SheetModal>

      <ItemConfigModal
        item={configItem}
        onClose={() => setConfigItem(null)}
        onAdd={sel => {
          if (!selectedOrder) return;
          void act(e => e.addItemsToOrder({ actorRole: 'waiter', orderId: selectedOrder.id, selections: [sel] })).then(o => {
            if (o) setNotice(`Menu tambahan dikirim ke dapur untuk ${o.orderCode}.`);
          });
        }}
      />
    </View>
  );
}
