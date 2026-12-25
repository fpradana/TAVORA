// CP19a: Faithful native reconstruction of the TAVORA Kitchen Display System (KDS).
// Mirrors docs/screenshots_ea34/kitchen.png & ops-lab/style.css (EA15 / EA16 / EA25):
// - Dark slate #182325 canvas, summary strip with #E5B95C (queued) & #87B5A6 (preparing) left accents
// - Two-lane board (side-by-side on tablets, stacked on phones): Antrean baru (#253335) & Sedang dimasak (#302E28)
// - High-legibility #FDFDF9 paper tickets with 5px top accent (#678F8C / #D2A34A), elapsed timer pill,
//   bold item rows in #EEF1E9 tray, item-level tap-to-ready, and #254B43 / #6C4C18 primary CTA buttons.

import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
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

function formatElapsedLabel(fromMs: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return min > 0 ? `Sejak masuk · ${min} mnt ${String(rem).padStart(2, '0')} dtk` : `Sejak masuk · ${rem} dtk`;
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

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(timer);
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
    const elapsed = formatElapsedLabel(ticket.startedAt ?? ticket.createdAt, nowMs);

    return (
      <View
        key={ticket.id}
        style={{
          backgroundColor: webTokens.kds.ticketPaper,
          borderRadius: 12,
          borderTopWidth: 5,
          borderTopColor: topBarColor,
          padding: 16,
          gap: 10,
        }}
      >
        <View style={ds.rowBetween}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: webTokens.kds.ticketInk, letterSpacing: -0.4 }}>
            {ticket.tableName ?? 'Bawa Pulang'}
          </Text>
          <View style={{ backgroundColor: webTokens.kds.ticketAgeBg, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6 }}>
            <Text style={{ color: webTokens.kds.ticketAgeInk, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {elapsed}
            </Text>
          </View>
        </View>

        <View style={ds.rowBetween}>
          <StatusPill
            label={isQueued ? 'Antrean' : isPreparing ? 'Dimasak' : ticket.status === 'READY' ? 'Siap Disajikan' : 'Disajikan'}
            tone={isQueued ? 'accent' : isPreparing ? 'warning' : 'success'}
          />
          <Text style={{ fontSize: 12, color: '#52645B', fontWeight: '600' }}>
            {ticket.ticketCode} · {ticket.orderCode}
          </Text>
        </View>

        {!!ticket.orderNote && (
          <View style={ds.bannerWarn}>
            <Text style={{ color: webTokens.semantic.warning, fontSize: 12, fontWeight: '700' }}>Catatan: {ticket.orderNote}</Text>
          </View>
        )}

        <View style={{ backgroundColor: webTokens.kds.ticketItemsBg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4 }}>
          {ticket.items.map((item, idx) => {
            const ready = item.kitchenStatus === 'READY';
            return (
              <Pressable
                key={item.id}
                disabled={ready || (!isQueued && !isPreparing)}
                onPress={() => {
                  void act(e => e.markKitchenItemReady({ actorRole: 'kitchen', orderItemId: item.id })).then(updated => {
                    if (updated?.status === 'READY') {
                      setToast(`Tiket ${updated.ticketCode} (${updated.orderCode}) siap diantar pelayan!`);
                    }
                  });
                }}
                style={{
                  paddingVertical: 11,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderColor: '#DCE2DA',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '700',
                      color: ready ? webTokens.semantic.success : webTokens.kds.ticketInk,
                      textDecorationLine: ready ? 'line-through' : 'none',
                    }}
                  >
                    {item.qty} × {item.name}
                    {item.variantName ? ` (${item.variantName})` : ''}
                  </Text>
                  {item.optionNames.length > 0 && (
                    <Text style={{ fontSize: 12, color: '#2B5B45', fontWeight: '600', marginTop: 2 }}>
                      + {item.optionNames.join(', ')}
                    </Text>
                  )}
                  {!!item.note && (
                    <Text style={{ fontSize: 12, color: '#B74330', fontWeight: '700', marginTop: 2 }}>
                      Catatan: {item.note}
                    </Text>
                  )}
                </View>
                <StatusPill label={ready ? 'Siap ✓' : 'Tandai'} tone={ready ? 'success' : 'neutral'} />
              </Pressable>
            );
          })}
        </View>

        {isQueued && (
          <Pressable
            onPress={() => {
              void act(e => e.startKitchenPrep({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                if (t) setToast(`Mulai memasak ${t.ticketCode}.`);
              });
            }}
            style={{
              backgroundColor: webTokens.kds.btnStart,
              minHeight: 50,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Mulai memasak</Text>
          </Pressable>
        )}

        {isPreparing && (
          <Pressable
            onPress={() => {
              void act(e => e.completeKitchenTicket({ actorRole: 'kitchen', ticketId: ticket.id })).then(t => {
                if (t) setToast(`Tiket ${t.ticketCode} siap disajikan!`);
              });
            }}
            style={{
              backgroundColor: webTokens.kds.btnReady,
              minHeight: 50,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Siap disajikan</Text>
          </Pressable>
        )}
      </View>
    );
  }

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

      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        {/* EA16 Kitchen Summary Strip matching kitchen.png */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: webTokens.kds.laneQueuedBg,
              borderWidth: 1,
              borderColor: '#3B494B',
              borderLeftWidth: 4,
              borderLeftColor: webTokens.kds.summaryQueuedAccent,
              borderRadius: 10,
              padding: 12,
              gap: 3,
            }}
          >
            <Text style={{ color: '#D3E2DC', fontSize: 11, fontWeight: '600' }}>Antrean baru</Text>
            <Text style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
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
              padding: 12,
              gap: 3,
            }}
          >
            <Text style={{ color: '#D3E2DC', fontSize: 11, fontWeight: '600' }}>Sedang dimasak</Text>
            <Text style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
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
          <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 14, alignItems: 'stretch' }}>
            {/* Lane 1: Antrean baru (#253335) */}
            <View
              style={{
                flex: 1,
                backgroundColor: webTokens.kds.laneQueuedBg,
                borderWidth: 1,
                borderColor: webTokens.kds.laneQueuedBorder,
                borderRadius: 16,
                padding: 13,
                gap: 12,
              }}
            >
              <View style={[ds.rowBetween, { paddingBottom: 8, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '700' }}>Antrean baru</Text>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: webTokens.kds.countQueuedBg, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>{queuedTickets.length}</Text>
                </View>
              </View>
              {queuedTickets.length === 0 ? (
                <EmptyState dark title="Tidak ada antrean baru" subtitle="Tiket baru muncul setelah pelayan mengonfirmasi pesanan." />
              ) : (
                queuedTickets.map(renderTicket)
              )}
            </View>

            {/* Lane 2: Sedang dimasak (#302E28) */}
            <View
              style={{
                flex: 1,
                backgroundColor: webTokens.kds.lanePrepBg,
                borderWidth: 1,
                borderColor: webTokens.kds.lanePrepBorder,
                borderRadius: 16,
                padding: 13,
                gap: 12,
              }}
            >
              <View style={[ds.rowBetween, { paddingBottom: 8, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '700' }}>Sedang dimasak</Text>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: webTokens.kds.countPrepBg, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>{preparingTickets.length}</Text>
                </View>
              </View>
              {preparingTickets.length === 0 ? (
                <EmptyState dark title="Belum ada yang dimasak" subtitle="Ketuk 'Mulai memasak' pada tiket di antrean." />
              ) : (
                preparingTickets.map(renderTicket)
              )}
            </View>
          </View>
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
