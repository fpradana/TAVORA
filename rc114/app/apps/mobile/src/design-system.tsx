// Cohesive native design system for TAVORA Product Experience Alpha (CP11).
// Warm hospitality palette, intentional typography, safe-area awareness, zero generic dashboard bloat.

import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRupiah, SIM_RESTAURANT, SIM_ROLE_META, SIM_ROLES, type OrderTotals, type SimRole } from './sim-catalog';
import type { OrderStatus, SimOrder } from './sim-engine';

export const theme = {
  bg: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE4',
  ink: '#1A2420',
  inkMuted: '#5C6963',
  inkSubtle: '#7F8B85',
  hairline: '#E2DDD3',
  fieldBorder: '#C7C1B5',
  brand: '#153E35',
  brandSoft: '#E4EFEA',
  brandText: '#FFFFFF',
  accent: '#C45D35',
  accentSoft: '#FCEEE8',
  success: '#1F6E4A',
  successSoft: '#E5F4EC',
  warning: '#9A6000',
  warningSoft: '#FFF4DC',
  danger: '#B02A2A',
  dangerSoft: '#FCEAEA',
  info: '#185D82',
  infoSoft: '#E5F2F8',
} as const;

export const ds = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  header: {
    backgroundColor: theme.brand,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  headerSub: { color: '#C6DBD3', fontSize: 12, marginTop: 1 },
  rolePill: {
    backgroundColor: '#225348',
    borderWidth: 1,
    borderColor: '#3D7367',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rolePillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  roleBadgeDot: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  roleBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: theme.ink, letterSpacing: -0.2 },
  body: { fontSize: 14, color: theme.ink, lineHeight: 20 },
  muted: { fontSize: 12, color: theme.inkMuted, lineHeight: 17 },
  money: { fontSize: 15, fontWeight: '700', color: theme.ink, fontVariant: ['tabular-nums'] },
  moneyLg: { fontSize: 22, fontWeight: '800', color: theme.ink, fontVariant: ['tabular-nums'] },
  surface: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.hairline,
    borderRadius: 12,
    padding: 14,
  },
  divider: { height: 1, backgroundColor: theme.hairline, marginVertical: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.fieldBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    color: theme.ink,
    fontSize: 15,
  },
  inputLabel: { fontSize: 13, fontWeight: '600', color: theme.ink, marginBottom: 5 },
  btnPrimary: {
    backgroundColor: theme.brand,
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: { color: theme.brandText, fontSize: 14, fontWeight: '700' },
  btnAccent: {
    backgroundColor: theme.accent,
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.fieldBorder,
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondaryText: { color: theme.ink, fontSize: 14, fontWeight: '600' },
  btnDanger: {
    backgroundColor: theme.dangerSoft,
    borderWidth: 1,
    borderColor: '#E5B4B4',
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDangerText: { color: theme.danger, fontSize: 14, fontWeight: '700' },
  stickyBar: {
    backgroundColor: theme.surface,
    borderTopWidth: 1,
    borderColor: theme.hairline,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  bannerError: {
    backgroundColor: theme.dangerSoft,
    borderWidth: 1,
    borderColor: '#E8B8B8',
    borderRadius: 10,
    padding: 12,
  },
  bannerWarn: {
    backgroundColor: theme.warningSoft,
    borderWidth: 1,
    borderColor: '#E6CF96',
    borderRadius: 10,
    padding: 12,
  },
  bannerSuccess: {
    backgroundColor: theme.successSoft,
    borderWidth: 1,
    borderColor: '#B5DFC7',
    borderRadius: 10,
    padding: 12,
  },
});

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'secondary' | 'danger';
  disabled?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}) {
  const base =
    variant === 'primary'
      ? ds.btnPrimary
      : variant === 'accent'
        ? ds.btnAccent
        : variant === 'danger'
          ? ds.btnDanger
          : ds.btnSecondary;
  const textStyle =
    variant === 'primary' || variant === 'accent'
      ? ds.btnPrimaryText
      : variant === 'danger'
        ? ds.btnDangerText
        : ds.btnSecondaryText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        base,
        compact && { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6 },
        pressed && !disabled && { opacity: 0.84 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      <Text style={[textStyle, compact && { fontSize: 12 }]}>{label}</Text>
    </Pressable>
  );
}

export function InputField({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View>
      <Text style={ds.inputLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={theme.inkSubtle}
        {...props}
        style={[ds.input, !!error && { borderColor: theme.danger }, props.style]}
      />
      {!!error && <Text style={{ color: theme.danger, fontSize: 12, marginTop: 4 }}>{error}</Text>}
      {!error && !!hint && <Text style={[ds.muted, { marginTop: 4 }]}>{hint}</Text>}
    </View>
  );
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'accent';
}) {
  const map = {
    neutral: { bg: theme.surfaceMuted, fg: theme.inkMuted },
    brand: { bg: theme.brandSoft, fg: theme.brand },
    success: { bg: theme.successSoft, fg: theme.success },
    warning: { bg: theme.warningSoft, fg: theme.warning },
    danger: { bg: theme.dangerSoft, fg: theme.danger },
    info: { bg: theme.infoSoft, fg: theme.info },
    accent: { bg: theme.accentSoft, fg: theme.accent },
  }[tone];
  return (
    <View style={{ backgroundColor: map.bg, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' }}>
      <Text style={{ color: map.fg, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function orderStatusMeta(status: OrderStatus): {
  label: string;
  tone: 'warning' | 'info' | 'accent' | 'brand' | 'success' | 'danger' | 'neutral';
} {
  switch (status) {
    case 'PENDING_CONFIRMATION':
      return { label: 'Menunggu Konfirmasi', tone: 'warning' };
    case 'IN_KITCHEN':
      return { label: 'Diproses Dapur', tone: 'info' };
    case 'READY_TO_SERVE':
      return { label: 'Siap Disajikan', tone: 'accent' };
    case 'SERVED':
      return { label: 'Disajikan', tone: 'brand' };
    case 'BILL_REQUESTED':
      return { label: 'Tagihan Diminta', tone: 'warning' };
    case 'PAID':
      return { label: 'Lunas', tone: 'success' };
    case 'CANCELLED':
      return { label: 'Dibatalkan', tone: 'danger' };
  }
}

export function SegmentedTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly { key: T; label: string; count?: number }[];
  active: T;
  onChange: (key: T) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, backgroundColor: theme.surface, borderBottomWidth: 1, borderColor: theme.hairline }}
      contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}
    >
      {tabs.map(tab => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: selected ? theme.brand : theme.surfaceMuted,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: selected ? '#FFFFFF' : theme.inkMuted }}>
              {tab.label}
            </Text>
            {tab.count !== undefined && tab.count > 0 && (
              <View
                style={{
                  backgroundColor: selected ? '#2E675A' : theme.accent,
                  borderRadius: 999,
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: 5,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>{tab.count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function DishThumb({
  monogram,
  accentBg,
  accentFg,
  badge,
  size = 54,
}: {
  monogram: string;
  accentBg: string;
  accentFg: string;
  badge?: string;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: accentBg,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      <Text style={{ color: accentFg, fontSize: Math.round(size * 0.34), fontWeight: '800', letterSpacing: 0.5 }}>
        {monogram}
      </Text>
      {!!badge && (
        <View
          style={{
            position: 'absolute',
            bottom: -5,
            backgroundColor: theme.brand,
            paddingHorizontal: 6,
            paddingVertical: 1,
            borderRadius: 999,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 8, fontWeight: '700' }}>{badge}</Text>
        </View>
      )}
    </View>
  );
}

export function EmptyState({ title, subtitle, actionLabel, onAction }: { title: string; subtitle: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={[ds.surface, { alignItems: 'center', paddingVertical: 28, gap: 6 }]}>
      <Text style={[ds.sectionTitle, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[ds.muted, { textAlign: 'center', maxWidth: 280 }]}>{subtitle}</Text>
      {!!actionLabel && !!onAction && (
        <ActionButton label={actionLabel} onPress={onAction} compact style={{ marginTop: 8 }} />
      )}
    </View>
  );
}

export function TotalsBreakdown({ totals }: { totals: OrderTotals }) {
  const servicePct = (totals.serviceBps / 100).toFixed(0);
  const taxPct = (totals.taxBps / 100).toFixed(0);
  return (
    <View style={{ gap: 6 }}>
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Subtotal</Text>
        <Text style={ds.body}>{formatRupiah(totals.subtotal)}</Text>
      </View>
      {totals.discount > 0 && (
        <View style={ds.rowBetween}>
          <Text style={[ds.muted, { color: theme.success }]}>Diskon</Text>
          <Text style={[ds.body, { color: theme.success }]}>-{formatRupiah(totals.discount)}</Text>
        </View>
      )}
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Biaya Layanan ({servicePct}%)</Text>
        <Text style={ds.body}>{formatRupiah(totals.service)}</Text>
      </View>
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Pajak Restoran PB1 ({taxPct}%)</Text>
        <Text style={ds.body}>{formatRupiah(totals.tax)}</Text>
      </View>
      <View style={ds.divider} />
      <View style={ds.rowBetween}>
        <Text style={ds.sectionTitle}>Total Tagihan</Text>
        <Text style={ds.moneyLg}>{formatRupiah(totals.total)}</Text>
      </View>
    </View>
  );
}

export function ReceiptPreview({ order }: { order: SimOrder }) {
  const paidDate = order.payment ? new Date(order.payment.paidAt).toLocaleString('id-ID') : new Date(order.createdAt).toLocaleString('id-ID');
  return (
    <View style={[ds.surface, { gap: 10, borderStyle: 'dashed' }]}>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={[ds.sectionTitle, { fontSize: 17 }]}>{SIM_RESTAURANT.name}</Text>
        <Text style={ds.muted}>{SIM_RESTAURANT.branch}</Text>
        <Text style={[ds.muted, { fontSize: 11, textAlign: 'center' }]}>{SIM_RESTAURANT.address}</Text>
      </View>
      <View style={ds.divider} />
      <View style={{ gap: 3 }}>
        <View style={ds.rowBetween}>
          <Text style={ds.muted}>No. Pesanan</Text>
          <Text style={[ds.body, { fontWeight: '700' }]}>{order.orderCode}</Text>
        </View>
        {order.payment && (
          <View style={ds.rowBetween}>
            <Text style={ds.muted}>No. Struk</Text>
            <Text style={[ds.body, { fontWeight: '700' }]}>{order.payment.receiptCode}</Text>
          </View>
        )}
        <View style={ds.rowBetween}>
          <Text style={ds.muted}>Meja</Text>
          <Text style={ds.body}>{order.tableName ?? 'Bawa Pulang'}</Text>
        </View>
        <View style={ds.rowBetween}>
          <Text style={ds.muted}>Waktu</Text>
          <Text style={ds.muted}>{paidDate}</Text>
        </View>
      </View>
      <View style={ds.divider} />
      <View style={{ gap: 8 }}>
        {order.items.map(item => (
          <View key={item.id} style={ds.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[ds.body, { fontWeight: '600' }]}>
                {item.qty}× {item.name}
                {item.variantName ? ` (${item.variantName})` : ''}
              </Text>
              {item.optionNames.length > 0 && <Text style={ds.muted}>+ {item.optionNames.join(', ')}</Text>}
              {!!item.note && <Text style={[ds.muted, { fontStyle: 'italic' }]}>Catatan: {item.note}</Text>}
            </View>
            <Text style={ds.money}>{formatRupiah(item.lineTotal)}</Text>
          </View>
        ))}
      </View>
      <View style={ds.divider} />
      <TotalsBreakdown totals={order.totals} />
      {order.payment && (
        <>
          <View style={ds.divider} />
          <View style={{ gap: 4 }}>
            <View style={ds.rowBetween}>
              <Text style={ds.muted}>Tunai Diterima</Text>
              <Text style={ds.money}>{formatRupiah(order.payment.cashReceived)}</Text>
            </View>
            <View style={ds.rowBetween}>
              <Text style={[ds.body, { fontWeight: '700', color: theme.success }]}>Kembalian</Text>
              <Text style={[ds.money, { color: theme.success }]}>{formatRupiah(order.payment.changeAmount)}</Text>
            </View>
          </View>
        </>
      )}
      <Text style={[ds.muted, { textAlign: 'center', marginTop: 4, fontSize: 11 }]}>
        Struk Simulasi QA · Bukan bukti transaksi komersial
      </Text>
    </View>
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15, 28, 24, 0.48)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: theme.bg,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            maxHeight: '88%',
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View
            style={{
              paddingHorizontal: 18,
              paddingVertical: 14,
              borderBottomWidth: 1,
              borderColor: theme.hairline,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={[ds.sectionTitle, { fontSize: 17 }]}>{title}</Text>
            <Pressable onPress={onClose} style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: theme.brand, fontWeight: '700', fontSize: 14 }}>Tutup</Text>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  activeRole,
  roleBadges,
  onOpenRoleSwitcher,
}: {
  title: string;
  subtitle: string;
  activeRole: SimRole;
  roleBadges: Partial<Record<SimRole, number>>;
  onOpenRoleSwitcher: () => void;
}) {
  const insets = useSafeAreaInsets();
  const totalOtherAlerts = (Object.entries(roleBadges) as [SimRole, number][])
    .filter(([r, c]) => r !== activeRole && c > 0)
    .reduce((s, [, c]) => s + c, 0);

  return (
    <View style={[ds.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
      <View style={{ flex: 1 }}>
        <Text style={ds.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={ds.headerSub} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Pressable onPress={onOpenRoleSwitcher} style={ds.rolePill} accessibilityRole="button">
        <Text style={ds.rolePillText}>{SIM_ROLE_META[activeRole].short} ▾</Text>
        {totalOtherAlerts > 0 && (
          <View style={ds.roleBadgeDot}>
            <Text style={ds.roleBadgeText}>{totalOtherAlerts}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

export function RoleSwitcherModal({
  visible,
  activeRole,
  badges,
  onSelect,
  onClose,
}: {
  visible: boolean;
  activeRole: SimRole;
  badges: Partial<Record<SimRole, number>>;
  onSelect: (role: SimRole) => void;
  onClose: () => void;
}) {
  return (
    <SheetModal visible={visible} title="Pilih Peran Simulasi QA" onClose={onClose}>
      <Text style={ds.muted}>
        Semua peran berbagi satu database lokal yang sama di perangkat ini. Hanya tersedia di build QA Mandiri.
      </Text>
      <View style={{ gap: 8 }}>
        {SIM_ROLES.map(role => {
          const meta = SIM_ROLE_META[role];
          const selected = role === activeRole;
          const badge = badges[role] ?? 0;
          return (
            <Pressable
              key={role}
              onPress={() => {
                onSelect(role);
                onClose();
              }}
              style={[
                ds.surface,
                selected && { borderColor: theme.brand, backgroundColor: theme.brandSoft },
                { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[ds.sectionTitle, selected && { color: theme.brand }]}>{meta.label}</Text>
                <Text style={ds.muted}>{meta.subtitle}</Text>
              </View>
              <View style={ds.row}>
                {badge > 0 && <StatusPill label={`${badge} aktif`} tone="accent" />}
                {selected && <StatusPill label="Aktif" tone="brand" />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </SheetModal>
  );
}

export function SafeBottomSpacer({ extra = 20 }: { extra?: number }) {
  const insets = useSafeAreaInsets();
  return <View style={{ height: Math.max(insets.bottom, 12) + extra }} />;
}

export function StickyFooter({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[ds.stickyBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {children}
    </View>
  );
}
