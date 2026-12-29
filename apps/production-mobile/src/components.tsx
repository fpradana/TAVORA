// Faithful RC114 native UI primitives reused for Production Mobile.
import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatIdr, parseIdrInput, tokens, webTokens } from './tokens';
import { getCategoryStageBg, getMenuImage } from './menu-assets';

export function OpsHeaderBar({
  outletName,
  roleLabel,
  isProduction,
  onLogout,
}: {
  outletName: string;
  roleLabel: string;
  isProduction: boolean;
  onLogout: () => void;
}) {
  return (
    <View style={s.header}>
      <View style={s.brandRow}>
        <Text style={s.brand}>tavora</Text>
        <View style={s.brandDot} />
        <Text style={s.outlet} numberOfLines={1}>{outletName || 'Outlet Aktif'}</Text>
      </View>
      <View style={s.headerRight}>
        <View style={[s.badge, !isProduction && s.badgeQa]}>
          <Text style={s.badgeTxt}>{roleLabel}</Text>
        </View>
        <Pressable style={s.logoutBtn} onPress={onLogout} accessibilityRole="button" accessibilityLabel="Keluar">
          <Text style={s.logoutTxt}>Keluar</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function SegmentedTabs<T extends string>({
  items,
  active,
  onSelect,
  dark = false,
}: {
  items: Array<{ key: T; label: string }>;
  active: T;
  onSelect: (key: T) => void;
  dark?: boolean;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[s.tabsWrap, dark && s.tabsWrapDark]}
      contentContainerStyle={s.tabsContent}
    >
      {items.map(it => {
        const isOn = it.key === active;
        return (
          <Pressable
            key={it.key}
            style={[s.tab, isOn && s.tabActive, dark && !isOn && s.tabDark]}
            onPress={() => onSelect(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isOn }}
          >
            <Text style={[s.tabTxt, isOn && s.tabTxtActive, dark && !isOn && s.tabTxtDark]} numberOfLines={1}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function StatusPill({ status }: { status: string }) {
  const isOk = /PAID|READY|SERVED|OPEN|ACTIVE|FREE/.test(status);
  const isWarn = /BILL|PREPARING|PENDING|HOLD|OCCUPIED/.test(status);
  return (
    <View style={[s.pill, isOk ? s.pillOk : isWarn ? s.pillWarn : s.pillNeutral]}>
      <Text style={[s.pillTxt, isOk ? s.pillTxtOk : isWarn ? s.pillTxtWarn : s.pillTxtNeutral]}>{status}</Text>
    </View>
  );
}

export function FoodCard({
  name,
  code,
  category,
  priceIdr,
  qtyInCart,
  onAdd,
  onDec,
}: {
  name: string;
  code?: string;
  category?: string;
  priceIdr: number;
  qtyInCart: number;
  onAdd: () => void;
  onDec?: () => void;
}) {
  return (
    <View style={[s.foodCard, qtyInCart > 0 && s.foodCardPicked]}>
      <View style={[s.foodStage, { backgroundColor: getCategoryStageBg(category) }]}>
        <Image source={getMenuImage(name, code)} style={s.foodImg} resizeMode="cover" />
      </View>
      <View style={s.foodBody}>
        <Text style={s.foodName} numberOfLines={2}>{name}</Text>
        <Text style={s.foodPrice}>{formatIdr(priceIdr)}</Text>
        <View style={s.foodActions}>
          {qtyInCart > 0 && onDec ? (
            <View style={s.stepper}>
              <Pressable style={s.stepBtn} onPress={onDec} accessibilityRole="button" accessibilityLabel={`Kurangi ${name}`}>
                <Text style={s.stepTxt}>−</Text>
              </Pressable>
              <Text style={s.stepVal}>{qtyInCart}</Text>
              <Pressable style={s.stepBtn} onPress={onAdd} accessibilityRole="button" accessibilityLabel={`Tambah ${name}`}>
                <Text style={s.stepTxt}>+</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={s.addBtn} onPress={onAdd} accessibilityRole="button" accessibilityLabel={`Tambah ${name}`}>
              <Text style={s.addBtnTxt}>+ Tambah</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

export function TableGraphic({
  code,
  capacity,
  status,
  selected,
  onPress,
}: {
  code: string;
  capacity: number;
  status: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const occupied = status !== 'AVAILABLE' && status !== 'FREE';
  const waiting = /BILL/.test(status);
  const bg = waiting ? webTokens.ops.tableWaitBg : occupied ? webTokens.ops.tableOpenBg : webTokens.ops.tableFreeBg;
  const border = selected
    ? webTokens.ops.primary
    : waiting
      ? webTokens.ops.tableWaitBorder
      : occupied
        ? webTokens.ops.tableOpenBorder
        : webTokens.ops.tableFreeBorder;
  const dot = waiting ? webTokens.ops.tableWaitDot : occupied ? webTokens.ops.tableOpenDot : webTokens.ops.tableFreeDot;
  const chairs = Math.min(Math.max(capacity, 2), 6);
  const topChairs = Math.ceil(chairs / 2);
  const botChairs = Math.floor(chairs / 2);

  return (
    <Pressable style={s.tableWrap} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Meja ${code}, ${capacity} kursi, ${status}`}>
      <View style={s.chairRow}>
        {Array.from({ length: topChairs }).map((_, i) => <View key={`t-${i}`} style={s.chair} />)}
      </View>
      <View style={[s.tableTop, { backgroundColor: bg, borderColor: border, borderWidth: selected ? 2 : 1 }]}>
        <View style={[s.tableDot, { backgroundColor: dot }]} />
        <Text style={s.tableCode}>{code}</Text>
        <Text style={s.tableCap}>{capacity} kursi</Text>
      </View>
      <View style={s.chairRow}>
        {Array.from({ length: botChairs }).map((_, i) => <View key={`b-${i}`} style={s.chair} />)}
      </View>
    </Pressable>
  );
}

export function CurrencyInput({
  valueIdr,
  onChangeIdr,
  placeholder = 'Masukkan nominal tunai (Rp)',
}: {
  valueIdr: number;
  onChangeIdr: (next: number) => void;
  placeholder?: string;
}) {
  return (
    <TextInput
      style={s.input}
      keyboardType="number-pad"
      placeholder={placeholder}
      placeholderTextColor={tokens.muted}
      value={valueIdr > 0 ? formatIdr(valueIdr) : ''}
      onChangeText={txt => onChangeIdr(parseIdrInput(txt))}
      accessibilityLabel={placeholder}
    />
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyDetail}>{detail}</Text>
    </View>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.modalBg}>
        <View style={s.modalCard}>
          <Text style={s.modalTitle}>{title}</Text>
          <Text style={s.modalMsg}>{message}</Text>
          <View style={s.modalActions}>
            <Pressable style={s.btnGhost} onPress={onCancel} accessibilityRole="button">
              <Text style={s.btnGhostTxt}>Batal</Text>
            </Pressable>
            <Pressable style={s.btnPrimary} onPress={onConfirm} accessibilityRole="button">
              <Text style={s.btnPrimaryTxt}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: webTokens.ops.barBg, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: webTokens.ops.barBorder },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  brand: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: webTokens.ops.brandDot, marginTop: 4 },
  outlet: { color: '#C6D4D0', fontSize: 13, marginLeft: 6, flexShrink: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { backgroundColor: '#2E4A40', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeQa: { backgroundColor: '#7A4324' },
  badgeTxt: { color: '#EAF2EE', fontSize: 11, fontWeight: '700' },
  logoutBtn: { minHeight: 36, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: '#48595B' },
  logoutTxt: { color: '#E2EAE8', fontSize: 12, fontWeight: '600' },
  tabsWrap: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: tokens.line, maxHeight: 58 },
  tabsWrapDark: { backgroundColor: webTokens.kds.topSurface, borderBottomColor: webTokens.kds.topBorder },
  tabsContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, alignItems: 'center' },
  tab: { minHeight: 42, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#EEF1EC', justifyContent: 'center' },
  tabDark: { backgroundColor: '#314446' },
  tabActive: { backgroundColor: webTokens.ops.darkKpi },
  tabTxt: { color: tokens.ink, fontSize: 13, fontWeight: '700' },
  tabTxtDark: { color: '#D2DFDD' },
  tabTxtActive: { color: '#FFFFFF' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  pillOk: { backgroundColor: tokens.successBg },
  pillWarn: { backgroundColor: '#FDF1DC' },
  pillNeutral: { backgroundColor: '#ECEFEA' },
  pillTxt: { fontSize: 11, fontWeight: '700' },
  pillTxtOk: { color: tokens.successInk },
  pillTxtWarn: { color: '#8A560F' },
  pillTxtNeutral: { color: tokens.muted },
  foodCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: webTokens.customer.line, overflow: 'hidden', marginBottom: 12 },
  foodCardPicked: { borderColor: webTokens.customer.pickedBorder, backgroundColor: webTokens.customer.pickedBg },
  foodStage: { height: 108, width: '100%' },
  foodImg: { width: '100%', height: '100%' },
  foodBody: { padding: 10, gap: 4 },
  foodName: { fontSize: 14, fontWeight: '700', color: webTokens.customer.ink, minHeight: 34 },
  foodPrice: { fontSize: 13, fontWeight: '700', color: webTokens.customer.primary },
  foodActions: { marginTop: 6 },
  addBtn: { minHeight: 40, borderRadius: 10, backgroundColor: webTokens.customer.primary, justifyContent: 'center', alignItems: 'center' },
  addBtnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: webTokens.customer.pickedBorder, paddingHorizontal: 4, minHeight: 40 },
  stepBtn: { width: 34, height: 34, justifyContent: 'center', alignItems: 'center' },
  stepTxt: { fontSize: 18, fontWeight: '700', color: webTokens.customer.primary },
  stepVal: { fontSize: 14, fontWeight: '800', color: webTokens.customer.ink },
  tableWrap: { width: '31%', alignItems: 'center', marginBottom: 14 },
  chairRow: { flexDirection: 'row', gap: 6, marginVertical: 3 },
  chair: { width: 16, height: 6, borderRadius: 3, backgroundColor: '#AEB6A8' },
  tableTop: { width: '100%', minHeight: 68, borderRadius: 12, padding: 8, alignItems: 'center', justifyContent: 'center' },
  tableDot: { width: 8, height: 8, borderRadius: 4, position: 'absolute', top: 7, right: 7 },
  tableCode: { fontSize: 15, fontWeight: '800', color: tokens.ink },
  tableCap: { fontSize: 11, color: tokens.muted, marginTop: 2 },
  input: { minHeight: 48, borderWidth: 1, borderColor: tokens.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#FFFFFF', color: tokens.ink, fontSize: 15 },
  empty: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: tokens.line, padding: 20, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: tokens.ink, textAlign: 'center' },
  emptyDetail: { fontSize: 13, color: tokens.muted, textAlign: 'center' },
  modalBg: { flex: 1, backgroundColor: 'rgba(15,23,22,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: tokens.ink },
  modalMsg: { fontSize: 14, color: tokens.muted, lineHeight: 20 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 6 },
  btnGhost: { minHeight: 44, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: tokens.line, justifyContent: 'center' },
  btnGhostTxt: { color: tokens.ink, fontWeight: '700' },
  btnPrimary: { minHeight: 44, paddingHorizontal: 18, borderRadius: 10, backgroundColor: webTokens.ops.primary, justifyContent: 'center' },
  btnPrimaryTxt: { color: '#FFFFFF', fontWeight: '700' },
});
