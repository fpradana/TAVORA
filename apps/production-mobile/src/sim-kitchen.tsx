// CP19a + CP21 + CP24: Refined TAVORA Kitchen Display System (KDS).
// - Preserves dark-slate #182325 KDS identity
// - CP21 KDS-01 fix: Siap Disajikan requires ALL items marked READY (enforced both in UI and sim-engine.ts)
// - CP21 KDS-02 fix: Elapsed timer derived from persisted ticket.createdAt (never jumps backward on Mulai memasak),
//   ticks every 1s, and resyncs immediately on AppState 'active' after background/restart
// - CP24: Compact tickets, clear interactive checkboxes, and collapses empty lanes on phone so active tickets stay on top.

import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import type { RestaurantSimEngine, SimKitchenTicket, SimSnapshot } from './sim-engine';
import {
  ds,
  EmptyState,
  OpsHeaderBar,
  SafeBottomSpacer,
  SegmentedTabs,
  StatusPill,
  ToastBanner,
  webTokens,
} from './design-system';

type KitchenTab = 'board' | 'done';

const QA_OVERDUE_THRESHOLD_SEC = 15 * 60; // 15 minutes (explicit QA display threshold)

function formatDuration(fromMs: number, nowMs: number): { label: string; seconds: number } {
  const sec = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return {
    seconds: sec,
    label: `${String(min).padStart(2, '0')}:${String(rem).padStart(2, '0')}`,
  };
}

export function KitchenWorkspace({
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
  const isWide = width >= 760;

  const [tab, setTab] = useState<KitchenTab>('board');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<string>('');

  // Tick every 1s and resync immediately when app returns to foreground (CP21 KDS-02).
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') setNowMs(Date.now());
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const queuedTickets = useMemo(() => snapshot.tickets.filter(t => t.status === 'QUEUED'), [snapshot.tickets]);
  const preparingTickets = useMemo(() => snapshot.tickets.filter(t => t.status === 'PREPARING'), [snapshot.tickets]);
  const doneTickets = useMemo(
    () => snapshot.tickets.filter(t => t.status === 'READY' || t.status === 'SERVED'),
    [snapshot.tickets],
  );

  function renderTicket(ticket: SimKitchenTicket) {
    const isQueued = ticket.status === 'QUEUED';
    const isPreparing = ticket.status === 'PREPARING';
    const topBarColor = isPreparing ? webTokens.kds.ticketPrepBar : webTokens.kds.ticketQueuedBar;
    const totalWait = formatDuration(ticket.createdAt, ticket.readyAt ?? nowMs);
    const overdue = snapshot.catalog.qa && (isQueued || isPreparing) && totalWait.seconds >= QA_OVERDUE_THRESHOLD_SEC;

    return (
      <View
        key={ticket.id}
        style={{
          backgroundColor: webTokens.kds.ticketPaper,
          borderRadius: 12,
          borderTopWidth: 5,
          borderTopColor: overdue ? '#B93E29' : topBarColor,
          padding: 13,
          gap: 8,
        }}
      >
        <View style={ds.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: webTokens.kds.ticketInk, letterSpacing: -0.4 }}>
              {ticket.tableName ?? 'Bawa Pulang'}
            </Text>
            <Text style={{ fontSize: 11, color: '#52645B', fontWeight: '600' }}>
              {ticket.ticketCode} · {ticket.orderCode}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: overdue ? '#FAE7E7' : webTokens.kds.ticketAgeBg,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 6,
              alignItems: 'flex-end',
            }}
          >
            <Text
              style={{
                color: overdue ? '#8B2929' : webTokens.kds.ticketAgeInk,
                fontSize: 12,
                fontWeight: '800',
                fontVariant: ['tabular-nums'],
              }}
            >
              {totalWait.label}
            </Text>
            {overdue && <Text style={{ color: '#8B2929', fontSize: 9, fontWeight: '700' }}>&gt;15 mnt (QA)</Text>}
          </View>
        </View>

        <View style={ds.rowBetween}>
          <StatusPill
            label={isQueued ? 'Antrean' : isPreparing ? (ticket.allItemsReady ? 'Semua item siap' : `Item siap (${ticket.readyItemCount}/${ticket.totalItemCount})`) : ticket.status === 'READY' ? 'Siap Disajikan' : 'Disajikan'}
            tone={isQueued ? 'accent' : isPreparing ? 'warning' : 'success'}
          />
          {isPreparing && !ticket.allItemsReady && (
            <Text style={{ fontSize: 11, color: '#865017', fontWeight: '600' }}>Ketuk tiap item saat siap</Text>
          )}
        </View>

        {!!ticket.orderNote && (
          <View style={[ds.bannerWarn, { padding: 8 }]}>
            <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '700' }}>Catatan: {ticket.orderNote}</Text>
          </View>
        )}

        <View style={{ backgroundColor: webTokens.kds.ticketItemsBg, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 2 }}>
          {ticket.items.map((item, idx) => {
            const ready = item.kitchenStatus === 'READY';
            const canTap = !ready && (isQueued || isPreparing);
            return (
              <Pressable
                key={item.id}
                disabled={!canTap}
                accessibilityRole="checkbox"
                accessibilityLabel={`${item.qty} ${item.name}, ${ready ? 'siap' : 'belum siap'}`}
                accessibilityState={{ checked: ready, disabled: !canTap }}
                onPress={() => {
                  void act(e => e.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: item.id })).then(updated => {
                    if (updated) {
                      setToast(
                        updated.allItemsReady
                          ? `Semua item ${updated.ticketCode} siap — ketuk 'Siap disajikan'.`
                          : `${item.name} ditandai siap (${updated.readyItemCount}/${updated.totalItemCount}).`,
                      );
                    }
                  });
                }}
                style={{
                  paddingVertical: 10,
                  minHeight: 48,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: '#DCE2DA',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: ready ? webTokens.semantic.success : '#678F8C',
                    backgroundColor: ready ? webTokens.semantic.success : '#FFFFFF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {ready && <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>✓</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '700',
                      color: ready ? webTokens.semantic.success : webTokens.kds.ticketInk,
                      textDecorationLine: ready ? 'line-through' : 'none',
                    }}
                  >
                    {item.qty} × {item.name}
                    {item.variantName ? ` (${item.variantName})` : ''}
                  </Text>
                  {item.optionNames.length > 0 && (
                    <Text style={{ fontSize: 12, color: '#2B5B45', fontWeight: '600' }}>+ {item.optionNames.join(', ')}</Text>
                  )}
                  {!!item.note && (
                    <Text style={{ fontSize: 12, color: '#B74330', fontWeight: '700' }}>Catatan: {item.note}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        {isQueued && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mulai memasak tiket ${ticket.ticketCode}`}
            onPress={() => {
              void act(e => e.startKitchenPrep({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                if (t) setToast(`Mulai memasak ${t.ticketCode}.`);
              });
            }}
            style={{
              backgroundColor: webTokens.kds.btnStart,
              minHeight: 48,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>Mulai memasak</Text>
          </Pressable>
        )}

        {isPreparing && (
          <Pressable
            disabled={!ticket.allItemsReady}
            accessibilityRole="button"
            accessibilityLabel={ticket.allItemsReady ? `Tandai tiket ${ticket.ticketCode} siap disajikan` : `Belum semua item siap (${ticket.readyItemCount}/${ticket.totalItemCount})`}
            accessibilityState={{ disabled: !ticket.allItemsReady }}
            onPress={() => {
              void act(e => e.completeKitchenTicket({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                if (t) setToast(`Tiket ${t.ticketCode} selesai & siap disajikan!`);
              });
            }}
            style={{
              backgroundColor: ticket.allItemsReady ? webTokens.kds.btnReady : '#C7C4BA',
              minHeight: 48,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 12,
            }}
          >
            <Text style={{ color: ticket.allItemsReady ? '#FFFFFF' : '#585A55', fontSize: 14, fontWeight: '700' }}>
              {ticket.allItemsReady
                ? 'Siap disajikan'
                : `Selesaikan semua item (${ticket.readyItemCount}/${ticket.totalItemCount})`}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const renderQueuedLane = () => (
    <View
      style={{
        flex: isWide ? 1 : undefined,
        backgroundColor: webTokens.kds.laneQueuedBg,
        borderWidth: 1,
        borderColor: webTokens.kds.laneQueuedBorder,
        borderRadius: 14,
        padding: 12,
        gap: 10,
      }}
    >
      <View style={[ds.rowBetween, queuedTickets.length > 0 && { paddingBottom: 6, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }]}>
        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Antrean baru</Text>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: webTokens.kds.countQueuedBg, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>{queuedTickets.length}</Text>
        </View>
      </View>
      {queuedTickets.length === 0 ? (
        <Text style={{ color: webTokens.kds.muted, fontSize: 12 }}>Tidak ada tiket menunggu di antrean.</Text>
      ) : (
        queuedTickets.map(renderTicket)
      )}
    </View>
  );

  const renderPreparingLane = () => (
    <View
      style={{
        flex: isWide ? 1 : undefined,
        backgroundColor: webTokens.kds.lanePrepBg,
        borderWidth: 1,
        borderColor: webTokens.kds.lanePrepBorder,
        borderRadius: 14,
        padding: 12,
        gap: 10,
      }}
    >
      <View style={[ds.rowBetween, preparingTickets.length > 0 && { paddingBottom: 6, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }]}>
        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Sedang dimasak</Text>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: webTokens.kds.countPrepBg, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>{preparingTickets.length}</Text>
        </View>
      </View>
      {preparingTickets.length === 0 ? (
        <Text style={{ color: webTokens.kds.muted, fontSize: 12 }}>Belum ada tiket sedang dimasak.</Text>
      ) : (
        preparingTickets.map(renderTicket)
      )}
    </View>
  );

  // On phone portrait, float whichever lane has active tickets first so empty lanes never bury work (CP24).
  const preparingFirstOnPhone = !isWide && queuedTickets.length === 0 && preparingTickets.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.kds.canvas }}>
      <OpsHeaderBar
        workspaceLabel="OPERATIONS"
        roleLabel="Kitchen Display · Tiket Antre & Dimasak"
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        dark
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'board', label: 'Papan Dapur', count: queuedTickets.length + preparingTickets.length },
          { key: 'done', label: 'Selesai', count: doneTickets.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: webTokens.kds.laneQueuedBg,
              borderWidth: 1,
              borderColor: '#3B494B',
              borderLeftWidth: 4,
              borderLeftColor: webTokens.kds.summaryQueuedAccent,
              borderRadius: 10,
              paddingVertical: 10,
              paddingHorizontal: 12,
            }}
          >
            <Text style={{ color: '#D3E2DC', fontSize: 11, fontWeight: '600' }}>Antrean baru</Text>
            <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {queuedTickets.length}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: webTokens.kds.laneQueuedBg,
              borderWidth: 1,
              borderColor: '#3B494B',
              borderLeftWidth: 4,
              borderLeftColor: webTokens.kds.summaryPrepAccent,
              borderRadius: 10,
              paddingVertical: 10,
              paddingHorizontal: 12,
            }}
          >
            <Text style={{ color: '#D3E2DC', fontSize: 11, fontWeight: '600' }}>Sedang dimasak</Text>
            <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
              {preparingTickets.length}
            </Text>
          </View>
        </View>

        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {tab === 'board' ? (
          queuedTickets.length === 0 && preparingTickets.length === 0 ? (
            <EmptyState
              dark
              title="Dapur Sedang Lengang"
              subtitle="Tiket masakan baru akan muncul otomatis setelah pelayan mengonfirmasi pesanan atau kasir mengirim pesanan."
            />
          ) : (
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 12, alignItems: 'stretch' }}>
              {preparingFirstOnPhone ? (
                <>
                  {renderPreparingLane()}
                  {renderQueuedLane()}
                </>
              ) : (
                <>
                  {renderQueuedLane()}
                  {renderPreparingLane()}
                </>
              )}
            </View>
          )
        ) : doneTickets.length === 0 ? (
          <EmptyState dark title="Belum ada tiket selesai" subtitle="Tiket yang sudah siap atau disajikan akan muncul di sini." />
        ) : (
          doneTickets.map(renderTicket)
        )}

        <SafeBottomSpacer />
      </ScrollView>
    </View>
  );
}
