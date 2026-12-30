// CP16 + CP21 + CP24: Faithful React Native reconstruction of the authoritative TAVORA web design system.
// Tokens extracted directly from:
// - apps/unified-lab/customer.css (EA25 / EA32 / EA178 — Dapur by TAVORA)
// - apps/ops-lab/style.css (EA11 / EA15 / EA24 / EA25 — Cashier, Waiter, Kitchen KDS)
// - apps/owner-lab/style.css (EA12 / EA15 / EA19 — Manager & Owner Management)
// CP21 upgrades: expo-status-bar per-role contrast, non-clipping SegmentedTabs, formatted CurrencyInput,
// TAVORA ConfirmDialog, edge-to-edge safe-area insets, separated QA switcher, and final receipt labeling.

import React from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatRupiah, SIM_RESTAURANT, SIM_ROLE_META, SIM_ROLES, type OrderTotals, type SimRole } from './sim-catalog';
import type { OrderStatus, SimOrder } from './sim-engine';
import { getCategoryStageBg, useMenuImage, useWorkspaceCatalog } from './menu-assets';

export const webTokens = {
  customer: {
    canvas: '#F8F7F3',
    surface: '#FFFFFF',
    surfaceSoft: '#F4F3EE',
    heroBg: '#233D32',
    heroRing: 'rgba(211, 226, 206, 0.25)',
    heroEyebrow: '#F2D2A5',
    heroDot: '#FFB096',
    heroSub: '#E0E8DF',
    brandMark: '#234637',
    primary: '#294A39',
    primaryPressed: '#1E392B',
    accent: '#B74330',
    accentSoft: '#F9E5DD',
    ink: '#202D27',
    muted: '#58645C',
    subtle: '#69736A',
    line: '#E0E4DA',
    cardBorder: '#E4E6DC',
    pickedBorder: '#709676',
    pickedBg: '#EAF1E8',
    toastBg: '#242928',
    toastCheck: '#B7E6C4',
    foodStage: '#F1EEE5',
    drinkStage: '#EAF0E5',
    snackStage: '#F5E9DC',
  },
  ops: {
    canvas: '#F5F6F4',
    surface: '#FFFFFF',
    surfaceSoft: '#F5F5F1',
    barBg: '#202829',
    barBorder: '#374244',
    brandDot: '#E77357',
    darkKpi: '#243B34',
    darkKpiSub: '#DCE9E0',
    inboxAccent: '#BD462F',
    billsAccent: '#537E6D',
    billSummaryBg: '#EEF3EE',
    billSummaryInk: '#264B36',
    accent: '#B93E29',
    accentSoft: '#FCEAE3',
    primary: '#244737',
    ink: '#232A2B',
    muted: '#62696B',
    line: '#E2E5E5',
    floorAreaBg: '#F3F5F1',
    tableFreeBg: '#E6E9DF',
    tableFreeBorder: '#CBD0C1',
    tableFreeDot: '#668A6E',
    tableOpenBg: '#F6D7CB',
    tableOpenBorder: '#D6A092',
    tableOpenDot: '#B7442E',
    tableWaitBg: '#F7E5C8',
    tableWaitBorder: '#DFC190',
    tableWaitDot: '#B47C28',
    checkoutTotalBg: '#282B26',
    cashMethodBg: '#F8EBE5',
    cashMethodBorder: '#EFD7CD',
    changeBg: '#EAF1E8',
    changeInk: '#2B5637',
  },
  kds: {
    canvas: '#182325',
    topSurface: '#263537',
    topBorder: '#405354',
    laneQueuedBg: '#253335',
    laneQueuedBorder: '#425356',
    lanePrepBg: '#302E28',
    lanePrepBorder: '#6D634B',
    countQueuedBg: '#4B6061',
    countPrepBg: '#73613E',
    summaryQueuedAccent: '#E5B95C',
    summaryPrepAccent: '#87B5A6',
    ticketPaper: '#FDFDF9',
    ticketInk: '#1C2C2B',
    ticketQueuedBar: '#678F8C',
    ticketPrepBar: '#D2A34A',
    ticketItemsBg: '#EEF1E9',
    ticketAgeBg: '#E0E8DF',
    ticketAgeInk: '#254B36',
    btnStart: '#254B43',
    btnReady: '#6C4C18',
    text: '#EDF2EF',
    muted: '#B4C5C3',
  },
  owner: {
    canvas: '#F5F5F1',
    surface: '#FFFFFF',
    surfaceSoft: '#F6F7F4',
    heroBg: '#203D35',
    heroSub: '#D4E6DC',
    barPrimary: '#537E6D',
    barHighlight: '#203D35',
    barTrack: '#E6EBE7',
    ink: '#192720',
    muted: '#52645B',
    line: '#DCE4DE',
    accent: '#B33E2B',
  },
  semantic: {
    success: '#23573B',
    successSoft: '#E1EFE5',
    warning: '#865017',
    warningSoft: '#FFF0D8',
    danger: '#8B2929',
    dangerSoft: '#FAE7E7',
    info: '#244C74',
    infoSoft: '#E2EDF8',
  },
} as const;

export const ds = StyleSheet.create({
  screen: { flex: 1, backgroundColor: webTokens.ops.canvas },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: webTokens.ops.ink, letterSpacing: -0.3 },
  body: { fontSize: 14, color: webTokens.ops.ink, lineHeight: 20 },
  muted: { fontSize: 12, color: webTokens.ops.muted, lineHeight: 17 },
  money: { fontSize: 15, fontWeight: '700', color: webTokens.ops.ink, fontVariant: ['tabular-nums'] },
  moneyLg: { fontSize: 21, fontWeight: '800', color: webTokens.ops.ink, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  panel: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: webTokens.ops.line,
    borderRadius: 14,
    padding: 14,
  },
  divider: { height: 1, backgroundColor: webTokens.ops.line, marginVertical: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CDD3D3',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 44,
    color: webTokens.ops.ink,
    fontSize: 14,
  },
  inputLabel: { fontSize: 13, fontWeight: '600', color: webTokens.ops.ink, marginBottom: 6 },
  btnPrimary: {
    backgroundColor: webTokens.customer.primary,
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  btnAccent: {
    backgroundColor: webTokens.ops.accent,
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7D8D2',
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondaryText: { color: webTokens.ops.ink, fontSize: 14, fontWeight: '600' },
  btnDanger: {
    backgroundColor: webTokens.semantic.dangerSoft,
    borderWidth: 1,
    borderColor: '#E5B8B8',
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDangerText: { color: webTokens.semantic.danger, fontSize: 14, fontWeight: '700' },
  bannerError: {
    backgroundColor: '#FFF1EF',
    borderLeftWidth: 3,
    borderLeftColor: '#BA3B2D',
    borderRadius: 8,
    padding: 12,
  },
  bannerWarn: {
    backgroundColor: '#FFF4DF',
    borderLeftWidth: 3,
    borderLeftColor: '#B7791F',
    borderRadius: 8,
    padding: 12,
  },
  bannerSuccess: {
    backgroundColor: '#E8F2E9',
    borderLeftWidth: 3,
    borderLeftColor: '#265B39',
    borderRadius: 8,
    padding: 12,
  },
});

export function ScreenStatusBar({ tone }: { tone: 'light-bg' | 'dark-bg' }) {
  return <StatusBar style={tone === 'light-bg' ? 'dark' : 'light'} />;
}

export function formatDigitsId(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, '');
  if (!digits) return '';
  const trimmed = digits.replace(/^0+(?=\d)/, '');
  return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function CurrencyInput({
  label,
  value,
  onChangeDigits,
  placeholder = '0',
  error,
  hint,
  large = false,
}: {
  label: string;
  value: string;
  onChangeDigits: (digits: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  large?: boolean;
}) {
  const formatted = formatDigitsId(value);
  return (
    <View>
      {!!label && <Text style={ds.inputLabel}>{label}</Text>}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: error ? '#FFF8F6' : '#FFFFFF',
          borderWidth: 1,
          borderColor: error ? '#B33E2B' : '#CDD3D3',
          borderRadius: 10,
          paddingHorizontal: 13,
          minHeight: large ? 56 : 46,
          gap: 8,
        }}
      >
        <Text style={{ fontSize: large ? 18 : 14, fontWeight: '700', color: webTokens.ops.muted }}>Rp</Text>
        <TextInput
          value={formatted}
          onChangeText={txt => {
            const digits = txt.replace(/\D/g, '').slice(0, 12);
            onChangeDigits(digits);
          }}
          keyboardType="number-pad"
          placeholder={formatDigitsId(placeholder) || placeholder}
          placeholderTextColor="#8B948E"
          accessibilityLabel={label}
          style={{
            flex: 1,
            fontSize: large ? 22 : 16,
            fontWeight: '700',
            color: webTokens.ops.ink,
            fontVariant: ['tabular-nums'],
            paddingVertical: 8,
          }}
        />
      </View>
      {!!error && <Text style={{ color: '#B33E2B', fontSize: 12, marginTop: 4 }}>{error}</Text>}
      {!error && !!hint && <Text style={[ds.muted, { marginTop: 4 }]}>{hint}</Text>}
    </View>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Batal',
  variant = 'primary',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'primary' | 'accent' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(18, 26, 23, 0.58)',
          justifyContent: 'center',
          paddingHorizontal: 22,
        }}
      >
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 20,
            gap: 14,
            borderWidth: 1,
            borderColor: webTokens.ops.line,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: '800', color: webTokens.ops.ink, letterSpacing: -0.3 }}>{title}</Text>
          <Text style={{ fontSize: 14, color: webTokens.ops.muted, lineHeight: 20 }}>{message}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
            <ActionButton label={cancelLabel} variant="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <ActionButton label={confirmLabel} variant={variant} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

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
        compact && { minHeight: 38, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9 },
        pressed && !disabled && { opacity: 0.85 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      <Text style={[textStyle, compact && { fontSize: 12 }]} numberOfLines={1}>
        {label}
      </Text>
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
      {!!label && <Text style={ds.inputLabel}>{label}</Text>}
      <TextInput
        placeholderTextColor="#7A847E"
        {...props}
        style={[ds.input, !!error && { borderColor: '#B33E2B', backgroundColor: '#FFF8F6' }, props.style]}
      />
      {!!error && <Text style={{ color: '#B33E2B', fontSize: 12, marginTop: 4 }}>{error}</Text>}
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
    neutral: { bg: '#EFEFE9', fg: '#52645B' },
    brand: { bg: '#E4EFEA', fg: '#17463C' },
    success: { bg: webTokens.semantic.successSoft, fg: webTokens.semantic.success },
    warning: { bg: webTokens.semantic.warningSoft, fg: webTokens.semantic.warning },
    danger: { bg: webTokens.semantic.dangerSoft, fg: webTokens.semantic.danger },
    info: { bg: webTokens.semantic.infoSoft, fg: webTokens.semantic.info },
    accent: { bg: webTokens.ops.accentSoft, fg: '#8E2E1B' },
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

export function DapurBrandMark({ subtitle = 'BY TAVORA' }: { subtitle?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: webTokens.customer.brandMark,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF', marginBottom: 3 }} />
        <View style={{ width: 18, height: 2.2, borderRadius: 1, backgroundColor: '#FFFFFF' }} />
        <View style={{ width: 11, height: 2, borderRadius: 1, backgroundColor: '#DCEAE4', marginTop: 3 }} />
        <View style={{ width: 2.2, height: 9, borderRadius: 1, backgroundColor: '#FFFFFF', marginTop: -2 }} />
      </View>
      <View>
        <Text style={{ fontSize: 21, fontWeight: '800', color: webTokens.customer.ink, letterSpacing: -1, lineHeight: 23 }}>
          dapur<Text style={{ color: webTokens.customer.accent }}>.</Text>
        </Text>
        <Text style={{ fontSize: 9, fontWeight: '700', color: webTokens.customer.muted, letterSpacing: 1.4, marginTop: 1 }}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

export function OpsHeaderBar({
  workspaceLabel,
  roleLabel,
  rightContent,
}: {
  workspaceLabel: 'OPERATIONS' | 'MANAGEMENT';
  roleLabel: string;
  rightContent?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: webTokens.ops.barBg,
        paddingTop: Math.max(insets.top + 6, 12),
        paddingBottom: 10,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 2.5,
              backgroundColor: webTokens.ops.brandDot,
              transform: [{ rotate: '-12deg' }],
            }}
          />
          <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.9 }}>tavora</Text>
          <Text style={{ color: '#A9B3B3', fontSize: 9, fontWeight: '700', letterSpacing: 1.4, marginTop: 2 }}>
            {workspaceLabel}
          </Text>
        </View>
        <Text style={{ color: '#BBC6C5', fontSize: 11, marginTop: 1 }} numberOfLines={1}>
          {roleLabel}
        </Text>
      </View>
      {rightContent}
    </View>
  );
}

export function SearchIcon({ color = webTokens.ops.muted }: { color?: string }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: 16, height: 16, marginRight: 6, justifyContent: 'center', alignItems: 'center' }}
    >
      <View style={{ width: 11, height: 11, borderRadius: 5.5, borderWidth: 1.8, borderColor: color, position: 'absolute', top: 1, left: 1 }} />
      <View
        style={{
          width: 6,
          height: 1.8,
          backgroundColor: color,
          borderRadius: 1,
          position: 'absolute',
          bottom: 2,
          right: 1,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function FoodPhoto({
  itemId,
  categoryId,
  size = 64,
  radius = 12,
}: {
  itemId: string;
  categoryId?: string;
  size?: number;
  radius?: number;
}) {
  const image=useMenuImage(itemId);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: getCategoryStageBg(categoryId ?? 'food'),
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        padding: 4,
      }}
    >
      <Image source={image} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </View>
  );
}

// Non-clipping responsive segmented navigation bar (CP21):
// Fits all 2-4 tabs cleanly across phone widths without hiding rightmost tabs like Permintaan or Rekonsiliasi.
export function SegmentedTabs<T extends string>({
  tabs,
  active,
  onChange,
  dark = false,
}: {
  tabs: readonly { key: T; label: string; count?: number }[];
  active: T;
  onChange: (key: T) => void;
  dark?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: dark ? webTokens.kds.topSurface : '#FFFFFF',
        borderBottomWidth: 1,
        borderColor: dark ? webTokens.kds.topBorder : webTokens.ops.line,
        paddingHorizontal: 10,
        paddingVertical: 7,
        flexDirection: 'row',
        gap: 6,
      }}
    >
      {tabs.map(tab => {
        const selected = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.count !== undefined && tab.count > 0 ? `${tab.label}, ${tab.count}` : tab.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.key)}
            style={{
              flex: 1,
              minHeight: 48,
              minWidth: 0,
              paddingHorizontal: 6,
              paddingVertical: 7,
              borderRadius: 9,
              backgroundColor: dark
                ? selected
                  ? '#3A4F51'
                  : 'transparent'
                : selected
                  ? webTokens.ops.accentSoft
                  : webTokens.ops.surfaceSoft,
              borderWidth: 1,
              borderColor: dark
                ? selected
                  ? '#678F8C'
                  : webTokens.kds.topBorder
                : selected
                  ? '#E8C5B8'
                  : '#E6E7DF',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={{
                flexShrink: 1,
                fontSize: 12,
                fontWeight: '700',
                color: dark ? (selected ? '#FFFFFF' : webTokens.kds.muted) : selected ? '#8E2E1B' : '#383A35',
              }}
            >
              {tab.label}
            </Text>
            {tab.count !== undefined && tab.count > 0 && (
              <View
                style={{
                  backgroundColor: dark ? webTokens.kds.countPrepBg : selected ? webTokens.ops.accent : '#202829',
                  borderRadius: 999,
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: 4,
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
    </View>
  );
}

export function EmptyState({
  title,
  subtitle,
  actionLabel,
  onAction,
  dark = false,
}: {
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  dark?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: dark ? webTokens.kds.laneQueuedBg : '#F7F7EF',
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: dark ? '#607371' : '#C6CCBC',
        borderRadius: 16,
        alignItems: 'center',
        paddingVertical: 24,
        paddingHorizontal: 18,
        gap: 6,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: dark ? '#EDF2EF' : '#243B2C', textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ fontSize: 13, color: dark ? '#CAD6D3' : '#52665A', textAlign: 'center', maxWidth: 280, lineHeight: 19 }}>
        {subtitle}
      </Text>
      {!!actionLabel && !!onAction && <ActionButton label={actionLabel} onPress={onAction} compact style={{ marginTop: 8 }} />}
    </View>
  );
}

export function TotalsBreakdown({
  totals,
  darkGrand = false,
  finalLabel = 'Estimasi Total',
}: {
  totals: OrderTotals;
  darkGrand?: boolean;
  finalLabel?: string;
}) {
  const {qa}=useWorkspaceCatalog();
  const servicePct = String(totals.serviceBps / 100);
  const taxPct = String(totals.taxBps / 100);
  return (
    <View style={{ gap: 7 }}>
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Subtotal Produk</Text>
        <Text style={[ds.body, { fontVariant: ['tabular-nums'] }]}>{formatRupiah(totals.subtotal)}</Text>
      </View>
      {totals.discount > 0 && (
        <View style={ds.rowBetween}>
          <Text style={[ds.muted, { color: webTokens.semantic.success }]}>Diskon</Text>
          <Text style={[ds.body, { color: webTokens.semantic.success, fontVariant: ['tabular-nums'] }]}>
            -{formatRupiah(totals.discount)}
          </Text>
        </View>
      )}
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Biaya Layanan ({servicePct}% · QA)</Text>
        <Text style={[ds.body, { fontVariant: ['tabular-nums'] }]}>{formatRupiah(totals.service)}</Text>
      </View>
      <View style={ds.rowBetween}>
        <Text style={ds.muted}>Pajak PBJT/PB1 ({taxPct}% · Simulasi QA)</Text>
        <Text style={[ds.body, { fontVariant: ['tabular-nums'] }]}>{formatRupiah(totals.tax)}</Text>
      </View>
      {darkGrand ? (
        <View
          style={{
            backgroundColor: webTokens.ops.checkoutTotalBg,
            borderRadius: 12,
            padding: 15,
            marginTop: 6,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: '#D4DCD6', fontSize: 13, fontWeight: '600' }}>{finalLabel}</Text>
          <Text style={{ color: '#FFFFFF', fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -0.6 }}>
            {formatRupiah(totals.total)}
          </Text>
        </View>
      ) : (
        <>
          <View style={ds.divider} />
          <View style={ds.rowBetween}>
            <Text style={ds.sectionTitle}>{finalLabel}</Text>
            <Text style={ds.moneyLg}>{formatRupiah(totals.total)}</Text>
          </View>
        </>
      )}
    </View>
  );
}

export function ReceiptPreview({ order }: { order: SimOrder }) {
  const catalog=useWorkspaceCatalog();
  const hubReceipt = !catalog.qa;
  const paidDate = order.payment
    ? new Date(order.payment.paidAt).toLocaleString('id-ID')
    : new Date(order.createdAt).toLocaleString('id-ID');
  return (
    <View style={[ds.panel, { gap: 10, borderStyle: 'dashed', borderColor: '#8C968E', backgroundColor: '#FFFFFF' }]}>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: '#111111', letterSpacing: -0.4 }}>{hubReceipt ? catalog.name : SIM_RESTAURANT.name}</Text>
        {hubReceipt && catalog.logo && <Image source={catalog.logo} style={{width:64,height:48}} resizeMode="contain"/>}
        {hubReceipt && !!catalog.address && <Text style={ds.muted}>{catalog.address}</Text>}
        {hubReceipt && !!catalog.receiptHeader && <Text style={ds.muted}>{catalog.receiptHeader}</Text>}
        {!hubReceipt && <Text style={ds.muted}>{SIM_RESTAURANT.branch}</Text>}
        {!hubReceipt && <Text style={[ds.muted, { fontSize: 11, textAlign: 'center' }]}>{SIM_RESTAURANT.address}</Text>}
      </View>
      <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#888', marginVertical: 4 }} />
      <View style={{ gap: 4 }}>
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
      <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#888', marginVertical: 4 }} />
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
      <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#888', marginVertical: 4 }} />
      <TotalsBreakdown totals={order.totals} finalLabel={order.payment ? 'Total Pembayaran' : 'Total Tagihan'} />
      {order.payment && (
        <>
          <View style={{ borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#888', marginVertical: 4 }} />
          <View style={{ gap: 4 }}>
            <View style={ds.rowBetween}>
              <Text style={ds.muted}>Tunai Diterima</Text>
              <Text style={ds.money}>{formatRupiah(order.payment.cashReceived)}</Text>
            </View>
            <View style={ds.rowBetween}>
              <Text style={[ds.body, { fontWeight: '700', color: webTokens.ops.changeInk }]}>Kembalian</Text>
              <Text style={[ds.money, { color: webTokens.ops.changeInk }]}>{formatRupiah(order.payment.changeAmount)}</Text>
            </View>
          </View>
        </>
      )}
      <Text style={[ds.muted, { textAlign: 'center', marginTop: 4, fontSize: 11 }]}>
        {hubReceipt ? 'Struk Local Hub' : 'Struk Simulasi QA · Tarif layanan & pajak bersifat sintetis'}
      </Text>
    </View>
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
  noHeader = false,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  noHeader?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: 'rgba(20, 26, 24, 0.56)', justifyContent: 'flex-end' }}
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: '90%',
            overflow: 'hidden',
            paddingBottom: Math.max(insets.bottom, 20),
          }}
        >
          {!noHeader && (
            <View
              style={{
                paddingHorizontal: 18,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderColor: webTokens.ops.line,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={[ds.sectionTitle, { fontSize: 17 }]}>{title}</Text>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Tutup"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: '#F0F0EC',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: webTokens.ops.ink, fontWeight: '700', fontSize: 18, lineHeight: 20 }}>×</Text>
              </Pressable>
            </View>
          )}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={noHeader ? undefined : { padding: 18, gap: 14 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Discreet QA-only role switcher strictly separated from operational alerts (CP21).
export function QaSwitchChip({
  activeRole,
  onPress,
  dark = false,
}: {
  activeRole: SimRole;
  onPress: () => void;
  dark?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ganti peran uji QA, saat ini ${SIM_ROLE_META[activeRole].short}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        minHeight: 36,
        borderRadius: 999,
        backgroundColor: dark ? 'rgba(255,255,255,0.1)' : '#EFECE4',
        borderWidth: 1,
        borderColor: dark ? 'rgba(255,255,255,0.22)' : '#D8D6CC',
      }}
    >
      <Text style={{ fontSize: 11, fontWeight: '700', color: dark ? '#E8EEE9' : webTokens.customer.ink }}>
        QA · {SIM_ROLE_META[activeRole].short} ▾
      </Text>
    </Pressable>
  );
}

export function RoleSwitcherModal({
  visible,
  activeRole,
  onSelect,
  onClose,
}: {
  visible: boolean;
  activeRole: SimRole;
  onSelect: (role: SimRole) => void;
  onClose: () => void;
}) {
  return (
    <SheetModal visible={visible} title="Mode Uji QA · Pilih Peran" onClose={onClose}>
      <Text style={ds.muted}>
        Kontrol khusus build QA Mandiri (dikecualikan dari build produksi). Semua peran berbagi satu database SQLite lokal.
      </Text>
      <View style={{ gap: 8 }}>
        {SIM_ROLES.map(role => {
          const meta = SIM_ROLE_META[role];
          const selected = role === activeRole;
          return (
            <Pressable
              key={role}
              onPress={() => {
                onSelect(role);
                onClose();
              }}
              style={[
                ds.panel,
                selected && { borderColor: webTokens.customer.primary, backgroundColor: '#EAF1E8' },
                { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[ds.sectionTitle, selected && { color: webTokens.customer.primary }]}>{meta.label}</Text>
                <Text style={ds.muted}>{meta.subtitle}</Text>
              </View>
              {selected && <StatusPill label="Aktif" tone="brand" />}
            </Pressable>
          );
        })}
      </View>
    </SheetModal>
  );
}

export function ToastBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View
      style={{
        backgroundColor: webTokens.customer.toastBg,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <Text style={{ color: webTokens.customer.toastCheck, fontSize: 14, fontWeight: '800' }}>✓</Text>
      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '500', flex: 1 }}>{message}</Text>
    </View>
  );
}

export function SafeBottomSpacer({ extra = 24 }: { extra?: number }) {
  const insets = useSafeAreaInsets();
  return <View style={{ height: Math.max(insets.bottom, 24) + extra }} />;
}

export function StickyFooter({ children, transparent = false }: { children: React.ReactNode; transparent?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        transparent
          ? { paddingHorizontal: 16, paddingTop: 6, backgroundColor: 'transparent' }
          : {
              backgroundColor: '#FFFFFF',
              borderTopWidth: 1,
              borderColor: webTokens.ops.line,
              paddingHorizontal: 16,
              paddingTop: 10,
            },
        { paddingBottom: Math.max(insets.bottom, 18) + 6 },
      ]}
    >
      {children}
    </View>
  );
}
