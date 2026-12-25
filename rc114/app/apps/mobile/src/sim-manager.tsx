// CP14a: Manager Operational Supervision workspace for TAVORA Product Experience Alpha.
// Focused on live floor, kitchen workload, shift supervision, exceptions, and authorized approvals.

import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { formatRupiah } from './sim-catalog';
import type { RestaurantSimEngine, SimSnapshot } from './sim-engine';
import { ActionButton, ds, EmptyState, SafeBottomSpacer, SegmentedTabs, StatusPill, theme } from './design-system';

type ManagerTab = 'ops' | 'approvals' | 'audit';

export function ManagerWorkspace({
  snapshot,
  error,
  act,
}: {
  snapshot: SimSnapshot;
  error: string;
  act: <T>(work: (e: RestaurantSimEngine) => Promise<T>) => Promise<T | null>;
}) {
  const [tab, setTab] = useState<ManagerTab>('ops');
  const [notice, setNotice] = useState<string>('');
  const ov = snapshot.managerOverview;
  const openReqs = snapshot.serviceRequests.filter(r => r.status === 'OPEN');
  const pendingApprovals = snapshot.approvals.filter(a => a.status === 'PENDING');

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'ops', label: 'Operasional' },
          { key: 'approvals', label: 'Persetujuan', count: pendingApprovals.length + openReqs.length },
          { key: 'audit', label: 'Log Aktivitas', count: snapshot.auditEvents.length },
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

        {tab === 'ops' && (
          <>
            <View style={[ds.surface, { gap: 8 }]}>
              <View style={ds.rowBetween}>
                <Text style={ds.sectionTitle}>Status Shift Kasir</Text>
                <StatusPill label={ov.activeShift ? `${ov.activeShift.shiftCode} · Aktif` : 'Belum Dibuka'} tone={ov.activeShift ? 'success' : 'warning'} />
              </View>
              {ov.activeShift ? (
                <View style={{ gap: 4 }}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Modal Awal</Text>
                    <Text style={ds.money}>{formatRupiah(ov.activeShift.openingCash)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penjualan Tunai Shift</Text>
                    <Text style={ds.money}>{formatRupiah(ov.activeShift.cashSales)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Kas Diharapkan</Text>
                    <Text style={[ds.money, { color: theme.brand }]}>{formatRupiah(ov.activeShift.expectedCash)}</Text>
                  </View>
                </View>
              ) : (
                <Text style={ds.muted}>Belum ada shift kasir aktif. Instruksikan kasir membuka shift untuk mulai operasional.</Text>
              )}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[
                { label: 'Meja Terisi', value: `${ov.occupiedTables}/${ov.totalTables}`, tone: ov.occupiedTables > 0 ? theme.brand : theme.ink },
                { label: 'Menunggu Konfirmasi', value: String(ov.pendingConfirmations), tone: ov.pendingConfirmations > 0 ? theme.warning : theme.ink },
                { label: 'Beban Dapur', value: `${ov.kitchenQueued + ov.kitchenPreparing} tiket`, tone: ov.kitchenQueued + ov.kitchenPreparing > 0 ? theme.accent : theme.ink },
                { label: 'Siap Diantar', value: String(ov.readyToServe), tone: ov.readyToServe > 0 ? theme.success : theme.ink },
                { label: 'Minta Tagihan', value: String(ov.billRequested), tone: ov.billRequested > 0 ? theme.warning : theme.ink },
                { label: 'Permintaan Meja', value: String(ov.openServiceRequests), tone: ov.openServiceRequests > 0 ? theme.danger : theme.ink },
              ].map(card => (
                <View key={card.label} style={[ds.surface, { width: '48.3%', gap: 4 }]}>
                  <Text style={ds.muted}>{card.label}</Text>
                  <Text style={[ds.moneyLg, { color: card.tone }]}>{card.value}</Text>
                </View>
              ))}
            </View>

            <View style={[ds.surface, { gap: 6 }]}>
              <Text style={ds.sectionTitle}>Ringkasan Operasional Hari Ini</Text>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Transaksi Lunas</Text>
                <Text style={ds.money}>{ov.todayPaidOrders}</Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Pesanan Dibatalkan</Text>
                <Text style={[ds.money, ov.todayCancelledOrders > 0 && { color: theme.danger }]}>{ov.todayCancelledOrders}</Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Total Penerimaan Kas</Text>
                <Text style={[ds.money, { color: theme.brand }]}>{formatRupiah(ov.todayRevenue)}</Text>
              </View>
            </View>
          </>
        )}

        {tab === 'approvals' && (
          <>
            <Text style={ds.sectionTitle}>Persetujuan Otorisasi ({pendingApprovals.length})</Text>
            {pendingApprovals.length === 0 ? (
              <EmptyState title="Tidak Ada Permintaan Persetujuan" subtitle="Permintaan void atau diskon khusus dari kasir/pelayan akan muncul di sini." />
            ) : (
              pendingApprovals.map(a => (
                <View key={a.id} style={[ds.surface, { gap: 8 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.sectionTitle}>
                      {a.kind === 'VOID_ORDER' ? 'Pembatalan Pesanan' : 'Diskon Khusus'} · {a.orderCode}
                    </Text>
                    <StatusPill label="Menunggu" tone="warning" />
                  </View>
                  <Text style={ds.body}>Alasan: {a.reason}</Text>
                  {a.amount > 0 && <Text style={ds.muted}>Nominal: {formatRupiah(a.amount)}</Text>}
                  <View style={ds.rowBetween}>
                    <ActionButton
                      label="Tolak"
                      variant="danger"
                      compact
                      onPress={() => void act(e => e.decideApproval({ actorRole: 'manager', approvalId: a.id, approve: false }))}
                      style={{ flex: 1 }}
                    />
                    <ActionButton
                      label="Setujui"
                      variant="primary"
                      compact
                      onPress={() =>
                        void act(e => e.decideApproval({ actorRole: 'manager', approvalId: a.id, approve: true })).then(res => {
                          if (res) setNotice(`Persetujuan ${res.orderCode} telah disetujui.`);
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ))
            )}

            <Text style={[ds.sectionTitle, { marginTop: 6 }]}>Pengecualian & Panggilan Meja ({openReqs.length})</Text>
            {openReqs.length === 0 ? (
              <Text style={ds.muted}>Semua permintaan meja telah ditangani.</Text>
            ) : (
              openReqs.map(req => (
                <View key={req.id} style={[ds.surface, ds.rowBetween]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: theme.ink }}>
                      {req.tableName} · {req.kind === 'BILL' ? 'Tagihan' : 'Bantuan'}
                    </Text>
                    <Text style={ds.muted}>{req.note}</Text>
                  </View>
                  <ActionButton
                    label="Selesaikan"
                    variant="secondary"
                    compact
                    onPress={() => void act(e => e.resolveServiceRequest({ actorRole: 'manager', requestId: req.id }))}
                  />
                </View>
              ))
            )}
          </>
        )}

        {tab === 'audit' && (
          <>
            {snapshot.auditEvents.length === 0 ? (
              <EmptyState title="Belum Ada Log Aktivitas" subtitle="Setiap pembukaan shift, pesanan, proses dapur, dan pembayaran dicatat otomatis." />
            ) : (
              snapshot.auditEvents.map(ev => (
                <View key={ev.id} style={[ds.surface, { paddingVertical: 10, gap: 2 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.brand }}>{ev.entityId}</Text>
                    <Text style={[ds.muted, { fontSize: 11 }]}>
                      {ev.actorRole.toUpperCase()} · {new Date(ev.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={ds.body}>{ev.summary}</Text>
                </View>
              ))
            )}
          </>
        )}

        <SafeBottomSpacer />
      </ScrollView>
    </View>
  );
}
