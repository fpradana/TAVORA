// CP19b + CP21 + CP24: Refined TAVORA Management — Manager Operational Supervision workspace.
// - Non-clipping 3-tab bar (Operasional / Persetujuan / Aktivitas)
// - Active operational exceptions surfaced immediately at top
// - Clearly separated from Owner financial reporting; focuses on live floor, kitchen, shift control, approvals & audit.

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
  const attentionCount = pendingApprovals.length + openReqs.length + ov.pendingConfirmations + ov.billRequested;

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
          { key: 'audit', label: 'Aktivitas', count: snapshot.auditEvents.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        {!!error && (
          <View style={ds.bannerError}>
            <Text style={{ color: webTokens.semantic.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </View>
        )}
        <ToastBanner message={toast} />

        {tab === 'ops' && (
          <>
            {/* Priority Attention Banner if any operational bottlenecks exist (CP24) */}
            {attentionCount > 0 && (
              <View style={[ds.bannerWarn, { gap: 4 }]}>
                <Text style={{ color: webTokens.semantic.warning, fontSize: 13, fontWeight: '800' }}>
                  Perlu Perhatian Operasional ({attentionCount})
                </Text>
                <Text style={{ color: webTokens.semantic.warning, fontSize: 12 }}>
                  {[
                    ov.pendingConfirmations > 0 ? `${ov.pendingConfirmations} pesanan menunggu konfirmasi pelayan` : '',
                    ov.billRequested > 0 ? `${ov.billRequested} meja meminta tagihan` : '',
                    openReqs.length > 0 ? `${openReqs.length} permintaan meja terbuka` : '',
                    pendingApprovals.length > 0 ? `${pendingApprovals.length} persetujuan menunggu` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            )}

            {/* Shift monitoring summary */}
            <View
              style={{
                backgroundColor: ov.activeShift ? webTokens.owner.heroBg : '#FFFFFF',
                borderWidth: 1,
                borderColor: ov.activeShift ? webTokens.owner.heroBg : webTokens.owner.line,
                borderRadius: 14,
                padding: 15,
                gap: 8,
              }}
            >
              <View style={ds.rowBetween}>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 1.2, color: ov.activeShift ? '#C6DBD0' : webTokens.owner.muted }}>
                    STATUS SHIFT KASIR
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: ov.activeShift ? '#FFFFFF' : webTokens.owner.ink, marginTop: 1 }}>
                    {ov.activeShift ? `${ov.activeShift.shiftCode} · ${ov.activeShift.operatorName}` : 'Belum Ada Shift Aktif'}
                  </Text>
                </View>
                <StatusPill label={ov.activeShift ? 'Berjalan' : 'Tutup'} tone={ov.activeShift ? 'success' : 'warning'} />
              </View>

              {ov.activeShift ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 9, padding: 9 }}>
                    <Text style={{ color: '#C6DBD0', fontSize: 11 }}>Modal Awal</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 1 }}>
                      {formatRupiah(ov.activeShift.openingCash)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 9, padding: 9 }}>
                    <Text style={{ color: '#C6DBD0', fontSize: 11 }}>Kas Diharapkan</Text>
                    <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 1 }}>
                      {formatRupiah(ov.activeShift.expectedCash)}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={ds.muted}>Instruksikan kasir membuka shift untuk memulai layanan operasional.</Text>
              )}
            </View>

            {/* Structured operational board (avoiding repetitive oversized card grids — CP24) */}
            <View style={[ds.panel, { gap: 10 }]}>
              <Text style={ds.sectionTitle}>Beban Operasional Saat Ini</Text>
              {([
                { label: 'Okupansi Meja', value: `${ov.occupiedTables} / ${ov.totalTables} terisi`, tone: ov.occupiedTables > 0 ? 'brand' : 'neutral' },
                { label: 'Menunggu Konfirmasi Pelayan', value: `${ov.pendingConfirmations} pesanan`, tone: ov.pendingConfirmations > 0 ? 'warning' : 'neutral' },
                { label: 'Beban Dapur (Antre + Masak)', value: `${ov.kitchenQueued} antre · ${ov.kitchenPreparing} dimasak`, tone: ov.kitchenQueued + ov.kitchenPreparing > 0 ? 'info' : 'neutral' },
                { label: 'Siap Diantar ke Meja', value: `${ov.readyToServe} pesanan`, tone: ov.readyToServe > 0 ? 'accent' : 'neutral' },
                { label: 'Permintaan Tagihan', value: `${ov.billRequested} meja`, tone: ov.billRequested > 0 ? 'warning' : 'neutral' },
              ] as { label: string; value: string; tone: 'brand' | 'warning' | 'info' | 'accent' | 'neutral' }[]).map((row, idx) => (
                <View
                  key={row.label}
                  style={[
                    ds.rowBetween,
                    idx > 0 && { paddingTop: 9, borderTopWidth: 1, borderColor: '#ECEEE9' },
                  ]}
                >
                  <Text style={ds.body}>{row.label}</Text>
                  <StatusPill label={row.value} tone={row.tone} />
                </View>
              ))}
            </View>

            <View style={[ds.panel, { gap: 7 }]}>
              <View style={ds.rowBetween}>
                <Text style={ds.sectionTitle}>Aktivitas Transaksi Hari Ini</Text>
                <Text style={ds.muted}>{ov.businessDate}</Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Pesanan Lunas</Text>
                <Text style={ds.money}>{ov.todayPaidOrders} transaksi</Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Pesanan Dibatalkan</Text>
                <Text style={[ds.money, ov.todayCancelledOrders > 0 && { color: webTokens.semantic.danger }]}>
                  {ov.todayCancelledOrders} pesanan
                </Text>
              </View>
              <View style={ds.rowBetween}>
                <Text style={ds.muted}>Total Penerimaan Kotor (Kas)</Text>
                <Text style={[ds.money, { color: webTokens.owner.heroBg }]}>{formatRupiah(ov.todayGrossReceipts)}</Text>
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
              pendingApprovals.map(a => {
                const orderStatus = snapshot.orders.find(o => o.id === a.orderId)?.status;
                // Engine rejects approval of paid/cancelled orders (ORDER_LOCKED); only rejection can clear it.
                const stale = orderStatus === 'PAID' || orderStatus === 'CANCELLED';
                return (
                <View key={a.id} style={[ds.panel, { borderLeftWidth: 4, borderLeftColor: '#C6903C', gap: 8 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={[ds.sectionTitle, { flex: 1 }]}>
                      {a.kind === 'VOID_ORDER' ? 'Pembatalan Pesanan' : 'Diskon Khusus'} · {a.orderCode}
                    </Text>
                    <StatusPill label={stale ? 'Kedaluwarsa' : 'Menunggu'} tone={stale ? 'danger' : 'warning'} />
                  </View>
                  <Text style={ds.body}>Alasan: {a.reason}</Text>
                  {stale && (
                    <Text style={ds.muted}>
                      Pesanan sudah {orderStatus === 'PAID' ? 'lunas' : 'dibatalkan'}. Permintaan ini hanya dapat ditolak.
                    </Text>
                  )}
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
                      disabled={stale}
                      onPress={() =>
                        void act(e => e.decideApproval({ actorRole: 'manager', approvalId: a.id, approve: true })).then(res => {
                          if (res) setToast(`Persetujuan ${res.orderCode} disetujui.`);
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
                );
              })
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
                      paddingVertical: 10,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderColor: '#E8ECE9',
                      gap: 2,
                    }}
                  >
                    <View style={ds.rowBetween}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: webTokens.owner.heroBg }}>
                        {ev.entityId} · {ev.action}
                      </Text>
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
