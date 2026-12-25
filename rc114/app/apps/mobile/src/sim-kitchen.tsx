// CP13b: Kitchen Display System (KDS) workspace for TAVORA Product Experience Alpha.
// Preparation queue, live elapsed timers, item quantities, modifiers, special instructions,
// start preparation, mark individual items ready, and complete ticket.

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { RestaurantSimEngine, SimKitchenTicket, SimSnapshot } from './sim-engine';
import { ActionButton, ds, EmptyState, SafeBottomSpacer, SegmentedTabs, StatusPill, theme } from './design-system';

type KitchenTab = 'active' | 'done';

function formatElapsed(fromMs: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(min).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function KitchenWorkspace({
  snapshot,
  error,
  act,
}: {
  snapshot: SimSnapshot;
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
}) {
  const [tab, setTab] = useState<KitchenTab>('active');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notice, setNotice] = useState<string>('');

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const activeTickets = useMemo(
    () => snapshot.tickets.filter(t => t.status === 'QUEUED' || t.status === 'PREPARING'),
    [snapshot.tickets],
  );
  const doneTickets = useMemo(
    () => snapshot.tickets.filter(t => t.status === 'READY' || t.status === 'SERVED'),
    [snapshot.tickets],
  );

  function renderTicket(ticket: SimKitchenTicket) {
    const isQueued = ticket.status === 'QUEUED';
    const isPreparing = ticket.status === 'PREPARING';
    const elapsed = formatElapsed(ticket.startedAt ?? ticket.createdAt, nowMs);

    return (
      <View
        key={ticket.id}
        style={[
          ds.surface,
          { gap: 10 },
          isPreparing && { borderColor: theme.accent, borderWidth: 1.5 },
        ]}
      >
        <View style={ds.rowBetween}>
          <View>
            <Text style={ds.sectionTitle}>
              {ticket.ticketCode} · {ticket.tableName ?? 'Bawa Pulang'}
            </Text>
            <Text style={ds.muted}>
              Pesanan {ticket.orderCode} · Waktu {elapsed}
            </Text>
          </View>
          <StatusPill
            label={isQueued ? 'Antrean' : isPreparing ? 'Dimasak' : ticket.status === 'READY' ? 'Siap Antar' : 'Disajikan'}
            tone={isQueued ? 'warning' : isPreparing ? 'accent' : 'success'}
          />
        </View>

        {!!ticket.orderNote && (
          <View style={ds.bannerWarn}>
            <Text style={{ color: theme.warning, fontSize: 12, fontWeight: '700' }}>Catatan Pesanan: {ticket.orderNote}</Text>
          </View>
        )}

        <View style={{ gap: 6 }}>
          {ticket.items.map(item => {
            const ready = item.kitchenStatus === 'READY';
            return (
              <Pressable
                key={item.id}
                disabled={ready || (!isQueued && !isPreparing)}
                onPress={() => {
                  void act(e => e.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: item.id })).then(updated => {
                    if (updated?.status === 'READY') {
                      setNotice(`Tiket ${updated.ticketCode} (${updated.orderCode}) siap diantar pelayan!`);
                    }
                  });
                }}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: ready ? theme.successSoft : theme.surfaceMuted,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '700',
                      color: ready ? theme.success : theme.ink,
                      textDecorationLine: ready ? 'line-through' : 'none',
                    }}
                  >
                    {item.qty}× {item.name}
                    {item.variantName ? ` (${item.variantName})` : ''}
                  </Text>
                  {item.optionNames.length > 0 && (
                    <Text style={{ fontSize: 12, color: theme.brand, fontWeight: '600' }}>+ {item.optionNames.join(', ')}</Text>
                  )}
                  {!!item.note && (
                    <Text style={{ fontSize: 12, color: theme.accent, fontWeight: '700', marginTop: 2 }}>Catatan: {item.note}</Text>
                  )}
                </View>
                <StatusPill label={ready ? 'Siap ✓' : 'Ketuk Siap'} tone={ready ? 'success' : 'neutral'} />
              </Pressable>
            );
          })}
        </View>

        {(isQueued || isPreparing) && (
          <View style={ds.rowBetween}>
            {isQueued && (
              <ActionButton
                label="Mulai Masak"
                variant="secondary"
                onPress={() => {
                  void act(e => e.startKitchenPrep({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                    if (t) setNotice(`Mulai memasak ${t.ticketCode}.`);
                  });
                }}
                style={{ flex: 1 }}
              />
            )}
            <ActionButton
              label="Selesaikan Tiket (Siap)"
              variant="primary"
              onPress={() => {
                void act(e => e.completeKitchenTicket({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                  if (t) setNotice(`Tiket ${t.ticketCode} selesai & siap disajikan!`);
                });
              }}
              style={{ flex: 1 }}
            />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'active', label: 'Antrean Masak', count: activeTickets.length },
          { key: 'done', label: 'Selesai', count: doneTickets.length },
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

        {tab === 'active' ? (
          activeTickets.length === 0 ? (
            <EmptyState
              title="Dapur Sedang Lengang"
              subtitle="Tiket masakan baru akan muncul otomatis setelah pelayan mengonfirmasi pesanan pelanggan atau kasir mengirim pesanan."
            />
          ) : (
            activeTickets.map(renderTicket)
          )
        ) : doneTickets.length === 0 ? (
          <EmptyState title="Belum Ada Tiket Selesai" subtitle="Tiket yang sudah selesai dimasak akan tercatat di sini." />
        ) : (
          doneTickets.map(renderTicket)
        )}
        <SafeBottomSpacer />
      </ScrollView>
    </View>
  );
}
