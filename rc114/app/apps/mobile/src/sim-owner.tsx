// CP19c: Faithful native reconstruction of the TAVORA Management — Owner Business Dashboard.
// Mirrors apps/owner-lab/style.css (EA15 .ea15-business, .sales-trend, .ea10-ranking) & bank_finance.png:
// - Dark #203D35 executive revenue hero card, clean KPI cards (AOV, paid orders, cash settlement)
// - Actual data-driven bar chart (#537E6D & #203D35 bars) from real SQLite shift/order records
// - Ranked best-selling products with real food photography & #537E6D horizontal progress bars
// - Shift reconciliation ledger across all shifts — zero fabricated analytics, honest empty states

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

  // Real shift revenue series for bar chart (oldest -> newest, up to last 6 shifts)
  const shiftSeries = [...rep.shifts].reverse().slice(-6);
  const maxShiftSales = Math.max(1, ...shiftSeries.map(s => s.cashSales));

  return (
    <View style={{ flex: 1, backgroundColor: webTokens.owner.canvas }}>
      <OpsHeaderBar
        workspaceLabel="MANAGEMENT"
        roleLabel="Pemilik · Performa Bisnis & Rekonsiliasi"
        rightContent={qaTrigger}
      />

      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'overview', label: 'Ringkasan Bisnis' },
          { key: 'products', label: 'Menu Terlaris', count: rep.bestSellers.length },
          { key: 'shifts', label: 'Rekonsiliasi Shift', count: rep.shifts.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        {tab === 'overview' && (
          <>
            {/* EA15 Executive Dark Forest Hero Card (#203D35) */}
            <View
              style={{
                backgroundColor: webTokens.owner.heroBg,
                borderRadius: 14,
                padding: 20,
                gap: 6,
              }}
            >
              <Text style={{ color: webTokens.owner.heroSub, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 }}>
                PENDAPATAN LUNAS TERCATAT (DATA AKTUAL)
              </Text>
              <Text style={{ color: '#FFFFFF', fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.8 }}>
                {formatRupiah(rep.totalRevenue)}
              </Text>
              <Text style={{ color: '#CFE0D7', fontSize: 12 }}>
                {rep.paidOrderCount} transaksi lunas · {rep.cancelledOrderCount} dibatalkan · {rep.shifts.length} shift
              </Text>
            </View>

            {rep.paidOrderCount === 0 ? (
              <EmptyState
                title="Belum Ada Transaksi Lunas"
                subtitle="Omzet, rata-rata pesanan (AOV), grafik per shift, dan menu terlaris akan tampil otomatis setelah ada pembayaran tunai di Kasir."
              />
            ) : (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={[ds.panel, { flex: 1, borderTopWidth: 3, borderTopColor: '#C7D5CE', gap: 4 }]}>
                    <Text style={ds.muted}>Rata-rata Pesanan (AOV)</Text>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }}>
                      {formatRupiah(rep.averageOrderValue)}
                    </Text>
                  </View>
                  <View style={[ds.panel, { flex: 1, borderTopWidth: 3, borderTopColor: '#C7D5CE', gap: 4 }]}>
                    <Text style={ds.muted}>Pembayaran Tunai</Text>
                    <Text style={{ fontSize: 20, fontWeight: '800', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }}>
                      {rep.cashPaymentCount}× Lunas
                    </Text>
                  </View>
                </View>

                {/* Actual Shift Sales Bar Chart (owner-lab EA15 .sales-trend) */}
                {shiftSeries.length > 0 && (
                  <View style={[ds.panel, { gap: 12 }]}>
                    <View>
                      <Text style={ds.sectionTitle}>Penjualan per Shift</Text>
                      <Text style={ds.muted}>Berdasarkan transaksi tunai lunas pada database lokal.</Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'flex-end',
                        gap: 10,
                        height: 150,
                        paddingTop: 22,
                        borderBottomWidth: 1,
                        borderColor: webTokens.owner.barTrack,
                      }}
                    >
                      {shiftSeries.map((sh, idx) => {
                        const isLatest = idx === shiftSeries.length - 1;
                        const hPct = sh.cashSales > 0 ? Math.max(12, Math.round((sh.cashSales / maxShiftSales) * 100)) : 4;
                        return (
                          <View key={sh.id} style={{ flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 6 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: webTokens.owner.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                              {formatRupiah(sh.cashSales)}
                            </Text>
                            <View
                              style={{
                                width: '58%',
                                maxWidth: 48,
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

                {/* Revenue composition breakdown */}
                <View style={[ds.panel, { gap: 10 }]}>
                  <Text style={ds.sectionTitle}>Komposisi Pendapatan</Text>
                  {[
                    { label: 'Penjualan Kotor (Subtotal)', value: rep.totalSubtotal, pct: Math.round((rep.totalSubtotal / Math.max(1, rep.totalRevenue)) * 100) },
                    { label: 'Biaya Layanan (5%)', value: rep.totalService, pct: Math.round((rep.totalService / Math.max(1, rep.totalRevenue)) * 100) },
                    { label: 'Pajak Restoran PB1 (10%)', value: rep.totalTax, pct: Math.round((rep.totalTax / Math.max(1, rep.totalRevenue)) * 100) },
                  ].map(row => (
                    <View key={row.label} style={{ gap: 5 }}>
                      <View style={ds.rowBetween}>
                        <Text style={ds.muted}>{row.label}</Text>
                        <Text style={ds.money}>{formatRupiah(row.value)}</Text>
                      </View>
                      <View style={{ height: 8, backgroundColor: webTokens.owner.barTrack, borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ height: 8, width: `${Math.max(4, Math.min(100, row.pct))}%`, backgroundColor: webTokens.owner.barPrimary, borderRadius: 4 }} />
                      </View>
                    </View>
                  ))}
                  {rep.totalDiscount > 0 && (
                    <View style={ds.rowBetween}>
                      <Text style={ds.muted}>Total Diskon Disetujui</Text>
                      <Text style={[ds.money, { color: webTokens.semantic.danger }]}>-{formatRupiah(rep.totalDiscount)}</Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </>
        )}

        {tab === 'products' && (
          <>
            {rep.bestSellers.length === 0 ? (
              <EmptyState title="Belum Ada Produk Terjual" subtitle="Peringkat produk terlaris dihitung murni dari pesanan berstatus Lunas." />
            ) : (
              <View style={[ds.panel, { gap: 12 }]}>
                <View>
                  <Text style={ds.sectionTitle}>Peringkat Menu Terlaris</Text>
                  <Text style={ds.muted}>Diurutkan berdasarkan porsi terjual dan pendapatan aktual.</Text>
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
                      <Text style={{ width: 20, fontSize: 13, fontWeight: '700', color: webTokens.owner.muted, fontVariant: ['tabular-nums'] }}>
                        {index + 1}
                      </Text>
                      <FoodPhoto itemId={prod.itemId} size={42} radius={9} />
                      <View style={{ flex: 1, gap: 5 }}>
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
                <View key={sh.id} style={[ds.panel, { gap: 7 }]}>
                  <View style={ds.rowBetween}>
                    <Text style={ds.sectionTitle}>{sh.shiftCode}</Text>
                    <StatusPill label={sh.status === 'OPEN' ? 'Sedang Berjalan' : 'Ditutup'} tone={sh.status === 'OPEN' ? 'success' : 'neutral'} />
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Modal Awal</Text>
                    <Text style={ds.body}>{formatRupiah(sh.openingCash)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penjualan Tunai</Text>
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
