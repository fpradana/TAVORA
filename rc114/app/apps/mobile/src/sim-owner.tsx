// CP14b: Owner Executive Performance & Financial Reconciliation workspace for TAVORA Product Experience Alpha.
// Strictly computed from actual local SQLite records — zero fabricated analytics, meaningful empty states.

import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { formatRupiah } from './sim-catalog';
import type { SimSnapshot } from './sim-engine';
import { ds, EmptyState, SafeBottomSpacer, SegmentedTabs, StatusPill, theme } from './design-system';

type OwnerTab = 'revenue' | 'products' | 'shifts';

export function OwnerWorkspace({ snapshot }: { snapshot: SimSnapshot }) {
  const [tab, setTab] = useState<OwnerTab>('revenue');
  const rep = snapshot.ownerReport;
  const maxProductRev = rep.bestSellers[0]?.grossRevenue ?? 1;

  return (
    <View style={{ flex: 1 }}>
      <SegmentedTabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'revenue', label: 'Ringkasan Bisnis' },
          { key: 'products', label: 'Menu Terlaris', count: rep.bestSellers.length },
          { key: 'shifts', label: 'Rekonsiliasi Shift', count: rep.shifts.length },
        ]}
      />

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }}>
        {tab === 'revenue' && (
          <>
            <View style={[ds.surface, { backgroundColor: theme.brand, borderColor: theme.brand, gap: 6, padding: 18 }]}>
              <Text style={{ color: '#C6DBD3', fontSize: 12, fontWeight: '700' }}>TOTAL PENDAPATAN LUNAS (DATA AKTUAL)</Text>
              <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {formatRupiah(rep.totalRevenue)}
              </Text>
              <Text style={{ color: '#DCEAE4', fontSize: 12 }}>
                {rep.paidOrderCount} transaksi lunas · {rep.cancelledOrderCount} dibatalkan · {rep.shifts.length} shift tercatat
              </Text>
            </View>

            {rep.paidOrderCount === 0 ? (
              <EmptyState
                title="Belum Ada Data Penjualan"
                subtitle="Selesaikan minimal satu pembayaran tunai di Kasir untuk melihat omzet aktual, rata-rata pesanan, dan rincian pajak."
              />
            ) : (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={[ds.surface, { flex: 1, gap: 4 }]}>
                    <Text style={ds.muted}>Rata-rata Pesanan (AOV)</Text>
                    <Text style={ds.moneyLg}>{formatRupiah(rep.averageOrderValue)}</Text>
                  </View>
                  <View style={[ds.surface, { flex: 1, gap: 4 }]}>
                    <Text style={ds.muted}>Pembayaran Tunai</Text>
                    <Text style={ds.moneyLg}>{rep.cashPaymentCount}× Lunas</Text>
                  </View>
                </View>

                <View style={[ds.surface, { gap: 8 }]}>
                  <Text style={ds.sectionTitle}>Komposisi Pendapatan</Text>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Penjualan Kotor (Subtotal)</Text>
                    <Text style={ds.money}>{formatRupiah(rep.totalSubtotal)}</Text>
                  </View>
                  {rep.totalDiscount > 0 && (
                    <View style={ds.rowBetween}>
                      <Text style={ds.muted}>Total Diskon</Text>
                      <Text style={[ds.money, { color: theme.danger }]}>-{formatRupiah(rep.totalDiscount)}</Text>
                    </View>
                  )}
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Biaya Layanan (5%)</Text>
                    <Text style={ds.money}>{formatRupiah(rep.totalService)}</Text>
                  </View>
                  <View style={ds.rowBetween}>
                    <Text style={ds.muted}>Pajak Restoran PB1 (10%)</Text>
                    <Text style={ds.money}>{formatRupiah(rep.totalTax)}</Text>
                  </View>
                  <View style={ds.divider} />
                  <View style={ds.rowBetween}>
                    <Text style={ds.sectionTitle}>Total Diterima (Tunai)</Text>
                    <Text style={[ds.moneyLg, { color: theme.brand }]}>{formatRupiah(rep.cashPaymentTotal)}</Text>
                  </View>
                </View>
              </>
            )}
          </>
        )}

        {tab === 'products' && (
          <>
            {rep.bestSellers.length === 0 ? (
              <EmptyState
                title="Belum Ada Produk Terjual"
                subtitle="Peringkat produk terlaris dihitung murni dari pesanan berstatus Lunas."
              />
            ) : (
              <View style={[ds.surface, { gap: 12 }]}>
                <Text style={ds.sectionTitle}>Produk Terlaris (Aktual)</Text>
                {rep.bestSellers.map((prod, index) => {
                  const pct = Math.max(8, Math.round((prod.grossRevenue / maxProductRev) * 100));
                  return (
                    <View key={prod.itemId} style={{ gap: 4 }}>
                      <View style={ds.rowBetween}>
                        <Text style={{ fontWeight: '700', color: theme.ink }}>
                          {index + 1}. {prod.name}
                        </Text>
                        <Text style={ds.money}>
                          {prod.qtySold} porsi · {formatRupiah(prod.grossRevenue)}
                        </Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: theme.surfaceMuted, borderRadius: 3, overflow: 'hidden' }}>
                        <View style={{ height: 6, width: `${pct}%`, backgroundColor: index === 0 ? theme.accent : theme.brand, borderRadius: 3 }} />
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
                <View key={sh.id} style={[ds.surface, { gap: 6 }]}>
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
                            { color: (sh.variance ?? 0) === 0 ? theme.success : theme.danger },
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
