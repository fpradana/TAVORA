// CP19c + CP21 + CP22 + CP24: Refined TAVORA Management — Owner Financial & Business Dashboard.
// - Non-clipping 3-tab bar (Ringkasan / Terlaris / Rekonsiliasi)
// - Accurate CP22 financial semantics: clearly distinguishes Product Sales Subtotal, Service Charges,
//   Tax Collected (PBJT/PB1 QA), Gross Receipts (Penerimaan Kotor), and Net Cash Movements
// - Shift reconciliation cards include operator identity, open/close timestamps, variance, and closing notes
// - Never fabricates analytics; honest empty states when 0 paid transactions.

import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { formatRupiah } from './sim-catalog';
import type { SimSnapshot } from './sim-engine';
import {
  ds,
  EmptyState,
  FoodPhoto,
  OpsHeaderBar,
  SafeBottomSpacer,
  SegmentedTabs,
  StatusPill,
  webTokens,
} from './design-system';

type OwnerTab = 'overview' | 'products' | 'shifts';

function formatStamp(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OwnerWorkspace({
  snapshot,
  qaTrigger,
}: {
  snapshot: SimSnapshot;
  qaTrigger: React.ReactNode;
}) {
  const [tab, setTab] = useState<OwnerTab>('overview');
  const rep = snapshot.ownerReport;
  const maxProductRev = rep.bestSellers[0]?.grossRevenue ?? 1;

  const shiftSeries = [...rep.shifts].reverse().slice(-6);
  const maxShiftSales = Math.max(1, ...shiftSeries.map(s => s.cashSales));

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.owner.canvas }}>
      <OpsHeaderBar
        workspaceLabel="MANAGEMENT"
        roleLabel="Pemilik · Keuangan & Rekonsiliasi Shift"
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: 'Ringkasan' },
          { key: 'products', label: 'Terlaris', count: rep.bestSellers.length },
          { key: 'shifts', label: 'Rekonsiliasi', count: rep.shifts.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
        {tab === 'overview' && (
          <>
            {/* Executive Gross Receipts Hero (CP22: explicitly labeled Penerimaan Kotor, not pure revenue) */}
            <View
              style={{
                backgroundColor: webTokens.owner.heroBg,
                borderRadius: 14,
                padding: 18,
                gap: 5,
              }}
            >
              <Text style={{ color: webTokens.owner.heroSub, fontSize: 10, fontWeight: '700', letterSpacing: 1.2 }}>
                TOTAL PENERIMAAN KOTOR (GROSS RECEIPTS)
              </Text>
              <Text style={{ color: '#FFFFFF', fontSize: 29, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.8 }}>
                {formatRupiah(rep.grossReceipts)}
              </Text>
              <Text style={{ color: '#CFE0D7', fontSize: 12 }}>
                {rep.paidOrderCount} transaksi lunas · {rep.closedShiftCount} shift ditutup · {rep.activeShiftCount} shift aktif
              </Text>
              <Text style={{ color: '#A9C7B9', fontSize: 11, marginTop: 2 }}>
                Mencakup penjualan produk, biaya layanan, dan pajak dipungut.
              </Text>
            </View>

            {rep.paidOrderCount === 0 ? (
              <EmptyState
                title="Belum Ada Transaksi Lunas"
                subtitle="Penerimaan kotor, rata-rata transaksi, grafik per shift, dan peringkat menu akan tampil otomatis setelah ada pembayaran tunai."
              />
            ) : (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  <View style={[ds.panel, { flex: 1, minWidth: 136, borderTopWidth: 3, borderTopColor: '#C7D5CE', gap: 3 }]}>
                    <Text style={ds.muted}>Rata-rata Transaksi</Text>
                    <Text style={{ fontSize: 19, fontWeight: '800', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }}>
                      {formatRupiah(rep.averageOrderValue)}
                    </Text>
                  </View>
                  <View style={[ds.panel, { flex: 1, minWidth: 136, borderTopWidth: 3, borderTopColor: '#C7D5CE', gap: 3 }]}>
                    <Text style={ds.muted}>Pergerakan Kas Bersih</Text>
                    <Text style={{ fontSize: 19, fontWeight: '800', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }}>
                      {formatRupiah(rep.netCashMovement)}
                    </Text>
                  </View>
                </View>

                {/* Explicit CP22 Financial Composition */}
                <View style={[ds.panel, { gap: 9 }]}>
                  <Text style={ds.sectionTitle}>Rincian Penerimaan & Kewajiban</Text>
                  {[
                    { label: 'Penjualan Produk (Subtotal)', value: rep.totalSubtotal, pct: Math.round((rep.totalSubtotal / Math.max(1, rep.grossReceipts)) * 100) },
                    { label: snapshot.catalog.qa ? 'Biaya Layanan (QA)' : 'Biaya Layanan', value: rep.totalService, pct: Math.round((rep.totalService / Math.max(1, rep.grossReceipts)) * 100) },
                    { label: snapshot.catalog.qa ? 'Pajak Dipungut (Simulasi QA)' : 'Pajak Dipungut', value: rep.totalTax, pct: Math.round((rep.totalTax / Math.max(1, rep.grossReceipts)) * 100) },
                  ].map(row => (
                    <View key={row.label} style={{ gap: 4 }}>
                      <View style={ds.rowBetween}>
                        <Text style={ds.muted}>{row.label}</Text>
                        <Text style={ds.money}>{formatRupiah(row.value)}</Text>
                      </View>
                      <View style={{ height: 7, backgroundColor: webTokens.owner.barTrack, borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ height: 7, width: `${row.pct > 0 ? Math.max(4, Math.min(100, row.pct)) : 0}%`, backgroundColor: webTokens.owner.barPrimary, borderRadius: 4 }} />
                      </View>
                    </View>
                  ))}
                  {rep.totalDiscount > 0 && (
                    <View style={ds.rowBetween}>
                      <Text style={ds.muted}>Diskon Disetujui</Text>
                      <Text style={[ds.money, { color: webTokens.semantic.danger }]}>-{formatRupiah(rep.totalDiscount)}</Text>
                    </View>
                  )}
                  <View style={ds.divider} />
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Tunai Diterima ({rep.cashPaymentCount}×)</Text>
                    <Text style={ds.body}>{formatRupiah(rep.totalCashTendered)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Kembalian Diberikan</Text>
                    <Text style={ds.body}>{formatRupiah(rep.totalChangeReturned)}</Text>
                  </View>
                </View>

                {/* Scaled Shift Bar Chart with explicit context */}
                {shiftSeries.length > 0 && (
                  <View style={[ds.panel, { gap: 10 }]}>
                    <View style={ds.rowBetween}>
                      <View>
                        <Text style={ds.sectionTitle}>Penerimaan Tunai per Shift</Text>
                        <Text style={ds.muted}>Skala maks: {formatRupiah(maxShiftSales)} · Data lokal aktual</Text>
                      </View>
                    </View>
                    <View
                      accessibilityRole="image"
                      accessibilityLabel={`Grafik penerimaan tunai ${shiftSeries.length} shift, maksimum ${formatRupiah(maxShiftSales)}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'flex-end',
                        gap: 10,
                        height: 144,
                        paddingTop: 22,
                        borderBottomWidth: 1,
                        borderColor: webTokens.owner.barTrack,
                      }}
                    >
                      {shiftSeries.map((sh, idx) => {
                        const isLatest = idx === shiftSeries.length - 1;
                        const hPct = sh.cashSales > 0 ? Math.max(12, Math.round((sh.cashSales / maxShiftSales) * 100)) : 0;
                        return (
                          <View key={sh.id} style={{ flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 5 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                              {formatRupiah(sh.cashSales)}
                            </Text>
                            <View
                              style={{
                                width: '56%',
                                maxWidth: 46,
                                height: `${hPct}%`,
                                backgroundColor: isLatest ? webTokens.owner.barHighlight : webTokens.owner.barPrimary,
                                borderTopLeftRadius: 6,
                                borderTopRightRadius: 6,
                              }}
                            />
                          </View>
                        );
                      })}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {shiftSeries.map(sh => (
                        <Text key={sh.id} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600', color: webTokens.owner.muted }}>
                          {sh.shiftCode}
                        </Text>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}
          </>
        )}

        {tab === 'products' && (
          <>
            {rep.bestSellers.length === 0 ? (
              <EmptyState title="Belum Ada Produk Terjual" subtitle="Peringkat produk terlaris dihitung murni dari pesanan berstatus Lunas." />
            ) : (
              <View style={[ds.panel, { gap: 11 }]}>
                <View>
                  <Text style={ds.sectionTitle}>Peringkat Menu Terlaris</Text>
                  <Text style={ds.muted}>Berdasarkan porsi terjual & penjualan produk aktual (sebelum pajak/layanan).</Text>
                </View>
                {rep.bestSellers.map((prod, index) => {
                  const pct = Math.max(8, Math.round((prod.grossRevenue / maxProductRev) * 100));
                  return (
                    <View
                      key={prod.itemId}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingTop: index === 0 ? 0 : 10,
                        borderTopWidth: index === 0 ? 0 : 1,
                        borderColor: '#ECEEE9',
                      }}
                    >
                      <Text style={{ width: 18, fontSize: 13, fontWeight: '700', color: webTokens.owner.muted, fontVariant: ['tabular-nums'] }}>
                        {index + 1}
                      </Text>
                      <FoodPhoto itemId={prod.itemId} size={42} radius={9} />
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={ds.rowBetween}>
                          <Text style={{ fontWeight: '700', color: webTokens.owner.ink, fontSize: 14 }}>{prod.name}</Text>
                          <Text style={ds.money}>{formatRupiah(prod.grossRevenue)}</Text>
                        </View>
                        <View style={{ height: 7, backgroundColor: webTokens.owner.barTrack, borderRadius: 4, overflow: 'hidden' }}>
                          <View
                            style={{
                              height: 7,
                              width: `${pct}%`,
                              backgroundColor: index === 0 ? webTokens.owner.barHighlight : webTokens.owner.barPrimary,
                              borderRadius: 4,
                            }}
                          />
                        </View>
                        <Text style={[ds.muted, { fontSize: 11 }]}>{prod.qtySold} porsi terjual</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}

        {tab === 'shifts' && (
          <>
            {rep.shifts.length === 0 ? (
              <EmptyState title="Belum Ada Shift Tercatat" subtitle="Buka dan tutup shift kasir untuk melihat laporan rekonsiliasi kas di sini." />
            ) : (
              rep.shifts.map(sh => (
                <View key={sh.id} style={[ds.panel, { gap: 6 }]}>
                  <View style={ds.rowBetween}>
                    <View>
                      <Text style={ds.sectionTitle}>
                        {sh.shiftCode} · {sh.operatorName}
                      </Text>
                      <Text style={ds.muted}>
                        Buka: {formatStamp(sh.openedAt)}
                        {sh.closedAt ? ` · Tutup: ${formatStamp(sh.closedAt)}` : ''}
                      </Text>
                    </View>
                    <StatusPill label={sh.status === 'OPEN' ? 'Aktif' : 'Ditutup'} tone={sh.status === 'OPEN' ? 'success' : 'neutral'} />
                  </View>
                  <View style={ds.divider} />
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Modal Awal</Text>
                    <Text style={ds.body}>{formatRupiah(sh.openingCash)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penerimaan Tunai</Text>
                    <Text style={ds.money}>{formatRupiah(sh.cashSales)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Kas Diharapkan</Text>
                    <Text style={ds.body}>{formatRupiah(sh.expectedCash)}</Text>
                  </View>
                  {sh.status === 'CLOSED' && (
                    <>
                      <View style={ds.rowBetween}>
                        <Text style={ds.muted}>Kas Fisik Dihitung</Text>
                        <Text style={ds.body}>{formatRupiah(sh.actualCash ?? 0)}</Text>
                      </View>
                      <View style={ds.rowBetween}>
                        <Text style={ds.muted}>Selisih Kas</Text>
                        <Text
                          style={[
                            ds.money,
                            { color: (sh.variance ?? 0) === 0 ? webTokens.semantic.success : webTokens.semantic.danger },
                          ]}
                        >
                          {formatRupiah(sh.variance ?? 0)}
                        </Text>
                      </View>
                      {!!sh.closeReason && <Text style={ds.muted}>Catatan: {sh.closeReason}</Text>}
                    </>
                  )}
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
