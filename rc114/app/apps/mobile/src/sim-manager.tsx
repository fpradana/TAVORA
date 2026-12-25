// CP19b: Faithful native reconstruction of the TAVORA Management — Manager Operational Supervision workspace.
// Distinct operational architecture from Owner: live shift monitoring, floor occupancy, kitchen workload,
// exception resolution, authorization approvals, and operational audit trail.

import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { formatRupiah } from './sim-catalog';
import type { RestaurantSimEngine, SimSnapshot } from './sim-engine';
import {
  ActionButton,
  ds,
  EmptyState,
  OpsHeaderBar,
  SafeBottomSpacer,
  SegmentedTabs,
  StatusPill,
  ToastBanner,
  webTokens,
} from './design-system';

type ManagerTab = 'ops' | 'approvals' | 'audit';

export function ManagerWorkspace({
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
  const [tab, setTab] = useState<ManagerTab>('ops');
  const [toast, setToast] = useState<string>('');
  const ov = snapshot.managerOverview;
  const openReqs = snapshot.serviceRequests.filter(r => r.status === 'OPEN');
  const pendingApprovals = snapshot.approvals.filter(a => a.status === 'PENDING');

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.owner.canvas }}>
      <OpsHeaderBar
        workspaceLabel="MANAGEMENT"
        roleLabel="Manajer · Supervisi Operasional & Persetujuan"
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'ops', label: 'Operasional' },
          { key: 'approvals', label: 'Persetujuan', count: pendingApprovals.length + openReqs.length },
          { key: 'audit', label: 'Log Aktivitas', count: snapshot.auditEvents.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {tab === 'ops' && (
          <>
            {/* Shift monitoring hero card */}
            <View
              style={{
                backgroundColor: ov.activeShift ? webTokens.owner.heroBg : '#FFFFFF',
                borderWidth: 1,
                borderColor: ov.activeShift ? webTokens.owner.heroBg : webTokens.owner.line,
                borderRadius: 14,
                padding: 18,
                gap: 10,
              }}
            >
              <View style={ds.rowBetween}>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.3, color: ov.activeShift ? '#C6DBD0' : webTokens.owner.muted }}>
                    MONITORING SHIFT KASIR
                  </Text>
                  <Text style={{ fontSize: 20, fontWeight: '800', color: ov.activeShift ? '#FFFFFF' : webTokens.owner.ink, marginTop: 2 }}>
                    {ov.activeShift ? `${ov.activeShift.shiftCode} · Sedang Berjalan` : 'Belum Ada Shift Aktif'}
                  </Text>
                </View>
                <StatusPill label={ov.activeShift ? 'Aktif' : 'Tutup'} tone={ov.activeShift ? 'success' : 'warning'} />
              </View>

              {ov.activeShift ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 10, padding: 10 }}>
                    <Text style={{ color: '#C6DBD0', fontSize: 11 }}>Modal Awal</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 2 }}>
                      {formatRupiah(ov.activeShift.openingCash)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 10, padding: 10 }}>
                    <Text style={{ color: '#C6DBD0', fontSize: 11 }}>Kas Diharapkan</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 }}>
                      {formatRupiah(ov.activeShift.expectedCash)}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={ds.muted}>Instruksikan kasir membuka shift di peran Kasir untuk memulai layanan.</Text>
              )}
            </View>

            {/* Operational workload grid (top-accented cards matching owner-lab EA18) */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[
                { label: 'Meja Terisi', value: `${ov.occupiedTables}/${ov.totalTables}`, accent: '#598168' },
                { label: 'Menunggu Konfirmasi', value: String(ov.pendingConfirmations), accent: '#C6903C' },
                { label: 'Beban Dapur', value: `${ov.kitchenQueued + ov.kitchenPreparing} tiket`, accent: '#648997' },
                { label: 'Siap Diantar', value: String(ov.readyToServe), accent: '#537E6D' },
                { label: 'Minta Tagihan', value: String(ov.billRequested), accent: '#BD462F' },
                { label: 'Permintaan Meja', value: String(ov.openServiceRequests), accent: '#AD584F' },
              ].map(card => (
                <View
                  key={card.label}
                  style={[
                    ds.panel,
                    { width: '48.2%', borderTopWidth: 3, borderTopColor: card.accent, borderRadius: 12, padding: 14, gap: 4 },
                  ]}
                >
                  <Text style={ds.muted}>{card.label}</Text>
                  <Text style={{ fontSize: 24, fontWeight: '800', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }}>
                    {card.value}
                  </Text>
                </View>
              ))}
            </View>

            <View style={[ds.panel, { gap: 8 }]}>
              <Text style={ds.sectionTitle}>Ringkasan Operasional Hari Ini</Text>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Transaksi Lunas</Text>
                <Text style={ds.money}>{ov.todayPaidOrders}</Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Pesanan Dibatalkan</Text>
                <Text style={[ds.money, ov.todayCancelledOrders > 0 && { color: webTokens.semantic.danger }]}>
                  {ov.todayCancelledOrders}
                </Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Total Penerimaan Kas</Text>
                <Text style={[ds.money, { color: webTokens.owner.heroBg }]}>{formatRupiah(ov.todayRevenue)}</Text>
              </View>
            </View>
          </>
        )}

        {tab === 'approvals' && (
          <>
            <Text style={ds.sectionTitle}>Antrean Persetujuan ({pendingApprovals.length})</Text>
            {pendingApprovals.length === 0 ? (
              <EmptyState title="Tidak Ada Permintaan Persetujuan" subtitle="Permintaan void atau diskon khusus dari kasir/pelayan akan muncul di sini." />
            ) : (
              pendingApprovals.map(a => (
                <View key={a.id} style={[ds.panel, { borderLeftWidth: 4, borderLeftColor: '#C6903C', gap: 8 }]}>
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
                          if (res) setToast(`Persetujuan ${res.orderCode} disetujui.`);
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ))
            )}

            <Text style={[ds.sectionTitle, { marginTop: 4 }]}>Pengecualian & Panggilan Meja ({openReqs.length})</Text>
            {openReqs.length === 0 ? (
              <Text style={ds.muted}>Semua permintaan meja telah ditangani.</Text>
            ) : (
              openReqs.map(req => (
                <View key={req.id} style={[ds.panel, ds.rowBetween]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: webTokens.owner.ink }}>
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
              <View style={[ds.panel, { paddingVertical: 4 }]}>
                {snapshot.auditEvents.map((ev, idx) => (
                  <View
                    key={ev.id}
                    style={{
                      paddingVertical: 11,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderColor: '#E8ECE9',
                      gap: 2,
                    }}
                  >
                    <View style={ds.rowBetween}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: webTokens.owner.heroBg }}>{ev.entityId}</Text>
                      <Text style={[ds.muted, { fontSize: 11 }]}>
                        {ev.actorRole.toUpperCase()} · {new Date(ev.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                    <Text style={ds.body}>{ev.summary}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        <SafeBottomSpacer />
      </ScrollView>
    </View>
  );
}
