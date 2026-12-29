// Restored RC114 Production React Native multi-role POS application bound strictly to Local Hub APIs.
// Zero QA role switcher, zero auto-cash fill, zero synthetic local business DB.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { tokens, webTokens } from '../src/tokens';
import { createMobileTransport, MobileTransportError, type DeviceCredentials } from '../src/transport';
import { clearDeviceCredentials, loadDeviceCredentials, saveDeviceCredentials } from '../src/secure-storage';
import { OpsHeaderBar, SegmentedTabs } from '../src/components';
import {
  CashierWorkspace,
  CustomerCatalogWorkspace,
  KitchenKdsWorkspace,
  ManagerOwnerWorkspace,
  WaiterFloorWorkspace,
  type ApprovalRow,
  type CatalogItem,
  type KitchenTicket,
  type OrderRow,
  type SalesReport,
  type ShiftRow,
  type TableRow,
} from '../src/workspaces';

type WorkspaceTab = 'catalog' | 'waiter' | 'kds' | 'cashier' | 'mgmt';

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: 'Tamu',
  WAIT: 'Pelayan',
  KIT: 'Dapur',
  CASH: 'Kasir',
  MGR: 'Manajer',
  OWN: 'Pemilik',
};

export default function ProductionPosScreen() {
  const extra = (Constants.expoConfig?.extra ?? {}) as { isProduction?: boolean; hubUrl?: string };
  const isProduction = extra.isProduction !== false;

  const [hubUrl, setHubUrl] = useState(extra.hubUrl || '');
  const [tenantId, setTenantId] = useState('');
  const [outletId, setOutletId] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [device, setDevice] = useState<DeviceCredentials | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('catalog');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [tables, setTables] = useState<TableRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [tickets, setTickets] = useState<KitchenTicket[]>([]);
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [sales, setSales] = useState<SalesReport | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});

  useEffect(() => {
    void loadDeviceCredentials().then(saved => {
      if (saved) {
        setDevice(saved);
        setHubUrl(saved.hubUrl);
        setTenantId(saved.tenantId);
        setOutletId(saved.outletId);
      }
    });
  }, []);

  const prefix = `/api/v1/tenants/${tenantId}/outlets/${outletId}`;

  const allowedTabs = useMemo<Array<{ key: WorkspaceTab; label: string }>>(() => {
    if (!role) return [];
    const list: Array<{ key: WorkspaceTab; label: string }> = [];
    if (['OWN', 'MGR', 'WAIT', 'CASH', 'CUSTOMER'].includes(role)) list.push({ key: 'catalog', label: 'Katalog' });
    if (['OWN', 'MGR', 'WAIT'].includes(role)) list.push({ key: 'waiter', label: 'Meja & Pesanan' });
    if (['OWN', 'MGR', 'KIT'].includes(role)) list.push({ key: 'kds', label: 'Dapur KDS' });
    if (['OWN', 'MGR', 'CASH'].includes(role)) list.push({ key: 'cashier', label: 'Kasir' });
    if (['OWN', 'MGR'].includes(role)) list.push({ key: 'mgmt', label: 'Laporan & Persetujuan' });
    return list;
  }, [role]);

  function client(overrideToken = token, overrideRole = role) {
    const t = createMobileTransport({ hubUrl, isProduction });
    t.setSession(overrideToken, overrideRole, device);
    return t;
  }

  async function handlePair() {
    setErrorMsg('');
    try {
      const t = createMobileTransport({ hubUrl, isProduction });
      const res = await t.request<{ deviceId: string; deviceSecret: string; kind: 'TERMINAL' | 'WAITER' | 'KDS'; hubFingerprintSha256?: string }>(
        'POST',
        `${prefix}/pairing/claim`,
        { code: pairingCode.trim() },
      );
      const creds: DeviceCredentials = {
        deviceId: res.deviceId,
        deviceSecret: res.deviceSecret,
        kind: res.kind,
        hubUrl: hubUrl.trim(),
        tenantId: tenantId.trim(),
        outletId: outletId.trim(),
        hubFingerprintSha256: res.hubFingerprintSha256 ?? null,
      };
      await saveDeviceCredentials(creds);
      setDevice(creds);
      setPairingCode('');
      setStatusMsg('Perangkat berhasil dipasangkan ke Local Hub.');
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'PAIRING_FAILED');
    }
  }

  async function loadTab(nextTab: WorkspaceTab, tok = token, rl = role) {
    setTab(nextTab);
    setErrorMsg('');
    try {
      const t = client(tok, rl);
      if (nextTab === 'catalog') {
        t.assertAllowed('catalog');
        const res = await t.request<{ items?: CatalogItem[] } | CatalogItem[]>('GET', `${prefix}/catalog/active`);
        setCatalog(Array.isArray(res) ? res : res.items ?? []);
      } else if (nextTab === 'waiter') {
        t.assertAllowed('orders');
        const [tbls, ords] = await Promise.all([
          t.request<TableRow[]>('GET', `${prefix}/tables`),
          t.request<OrderRow[]>('GET', `${prefix}/orders`),
        ]);
        setTables(tbls);
        setOrders(ords);
      } else if (nextTab === 'kds') {
        t.assertAllowed('kitchen');
        setTickets(await t.request<KitchenTicket[]>('GET', `${prefix}/kitchen/tickets`));
      } else if (nextTab === 'cashier') {
        t.assertAllowed('orders');
        const [ords, shf] = await Promise.all([
          t.request<OrderRow[]>('GET', `${prefix}/orders`),
          t.request<ShiftRow[]>('GET', `${prefix}/shifts`),
        ]);
        setOrders(ords);
        setShifts(shf);
      } else if (nextTab === 'mgmt') {
        t.assertAllowed('reports');
        const [rep, appr] = await Promise.all([
          t.request<SalesReport>('GET', `${prefix}/reports/sales`),
          t.request<ApprovalRow[]>('GET', `${prefix}/approvals`),
        ]);
        setSales(rep);
        setApprovals(appr);
      }
    } catch (e) {
      const code = e instanceof MobileTransportError ? e.code : 'HUB_DISCONNECTED';
      if (code === 'UNAUTHENTICATED') { setToken(null); setRole(null); }
      setErrorMsg(code);
    }
  }

  async function handleLogin() {
    setErrorMsg('');
    try {
      const t = createMobileTransport({ hubUrl, isProduction });
      const body: Record<string, unknown> = { username: username.trim(), password };
      if (device) { body.deviceId = device.deviceId; body.deviceSecret = device.deviceSecret; }
      const res = await t.request<{ token: string; session: { role: string } }>('POST', `${prefix}/login`, body);
      setToken(res.token);
      setRole(res.session.role);
      setPassword('');
      const initial: WorkspaceTab = res.session.role === 'KIT' ? 'kds' : res.session.role === 'CASH' ? 'cashier' : res.session.role === 'OWN' || res.session.role === 'MGR' ? 'mgmt' : 'waiter';
      setStatusMsg(`Masuk sebagai ${ROLE_LABELS[res.session.role] || res.session.role}.`);
      await loadTab(initial, res.token, res.session.role);
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'LOGIN_FAILED');
    }
  }

  async function runCmd(action: () => Promise<void>, okText: string, reloadTab: WorkspaceTab) {
    setErrorMsg('');
    try {
      await action();
      setStatusMsg(okText);
      await loadTab(reloadTab);
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'ACTION_FAILED');
    }
  }

  const activeShift = shifts.find(sh => sh.status === 'OPEN') ?? null;

  return (
    <SafeAreaView style={[s.screen, tab === 'kds' && token ? { backgroundColor: webTokens.kds.canvas } : null]} edges={['top', 'bottom']}>
      <StatusBar style={token ? 'light' : 'dark'} />
      {token ? (
        <OpsHeaderBar
          outletName="Dapur by TAVORA"
          roleLabel={ROLE_LABELS[role || ''] || role || 'Staf'}
          isProduction={isProduction}
          onLogout={() => { setToken(null); setRole(null); setStatusMsg('Sesi diakhiri.'); }}
        />
      ) : (
        <View style={s.loginHero}>
          <Text style={s.brand}>tavora</Text>
          <Text style={s.loginSub}>Satu meja. Banyak cerita. Hubungkan perangkat ke Local Hub outlet Anda.</Text>
        </View>
      )}

      {!!errorMsg && <View style={s.errBox}><Text style={s.errTxt}>{errorMsg}</Text></View>}
      {!!statusMsg && <View style={s.okBox}><Text style={s.okTxt}>{statusMsg}</Text></View>}

      {!token ? (
        <ScrollView contentContainerStyle={s.pad}>
          <View style={s.card}>
            <Text style={s.h2}>{device ? 'Perangkat Terpasang' : 'Pasangkan Perangkat'}</Text>
            {!device ? (
              <>
                <TextInput style={s.input} placeholder="Alamat Local Hub (https://192.168.x.x:4320)" value={hubUrl} onChangeText={setHubUrl} autoCapitalize="none" />
                <TextInput style={s.input} placeholder="ID Bisnis (dari Pemilik)" value={tenantId} onChangeText={setTenantId} autoCapitalize="none" />
                <TextInput style={s.input} placeholder="ID Outlet (dari Pemilik)" value={outletId} onChangeText={setOutletId} autoCapitalize="none" />
                <TextInput style={s.input} placeholder="Kode Pairing Sekali Pakai" value={pairingCode} onChangeText={setPairingCode} autoCapitalize="none" />
                <Pressable style={s.btnPrimary} onPress={handlePair} accessibilityRole="button">
                  <Text style={s.btnWhiteTxt}>Pasangkan Perangkat</Text>
                </Pressable>
              </>
            ) : (
              <View style={s.pairedRow}>
                <Text style={s.muted}>Terhubung ke {device.hubUrl}</Text>
                <Pressable style={s.btnGhost} onPress={async () => { await clearDeviceCredentials(); setDevice(null); }}>
                  <Text style={s.btnGhostTxt}>Ganti Perangkat</Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={s.card}>
            <Text style={s.h2}>Masuk Akun Staf</Text>
            <TextInput style={s.input} placeholder="Nama pengguna" value={username} onChangeText={setUsername} autoCapitalize="none" />
            <TextInput style={s.input} placeholder="Kata sandi" value={password} onChangeText={setPassword} secureTextEntry />
            <Pressable style={s.btnPrimary} onPress={handleLogin} accessibilityRole="button">
              <Text style={s.btnWhiteTxt}>Masuk</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <>
          <SegmentedTabs items={allowedTabs} active={tab} onSelect={t => void loadTab(t)} dark={tab === 'kds'} />
          {tab === 'catalog' && (
            <CustomerCatalogWorkspace
              catalog={catalog}
              cart={cart}
              outletName="Dapur by TAVORA"
              canOrder={role !== 'CUSTOMER'}
              onAdd={id => setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))}
              onDec={id => setCart(prev => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) - 1) }))}
              onSubmitOrder={() => {
                const items = Object.entries(cart).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty }));
                void runCmd(async () => {
                  const t = client();
                  t.assertAllowed('orders');
                  await t.request('POST', `${prefix}/orders`, {
                    commandId: `mob-ord-${Crypto.randomUUID()}`,
                    orderType: selectedTableId ? 'DINE_IN' : 'TAKEAWAY',
                    tableId: selectedTableId,
                    items,
                  });
                  setCart({});
                }, 'Pesanan berhasil dibuat.', 'waiter');
              }}
            />
          )}
          {tab === 'waiter' && (
            <WaiterFloorWorkspace
              tables={tables}
              orders={orders}
              selectedTableId={selectedTableId}
              onSelectTable={setSelectedTableId}
              onSendKitchen={id => void runCmd(() => client().request('POST', `${prefix}/orders/${id}/send-to-kitchen`, { commandId: `mob-kds-${Crypto.randomUUID()}` }).then(() => {}), 'Dikirim ke dapur.', 'waiter')}
              onServe={id => void runCmd(() => client().request('POST', `${prefix}/orders/${id}/serve`, { commandId: `mob-srv-${Crypto.randomUUID()}` }).then(() => {}), 'Pesanan ditandai disajikan.', 'waiter')}
              onRequestBill={id => void runCmd(() => client().request('POST', `${prefix}/orders/${id}/request-bill`, { commandId: `mob-bill-${Crypto.randomUUID()}` }).then(() => {}), 'Tagihan diminta.', 'waiter')}
            />
          )}
          {tab === 'kds' && (
            <KitchenKdsWorkspace
              tickets={tickets}
              onStartTicket={id => void runCmd(() => client().request('POST', `${prefix}/kitchen/tickets/${id}/status`, { commandId: `mob-ks-${Crypto.randomUUID()}`, status: 'PREPARING' }).then(() => {}), 'Tiket dimulai.', 'kds')}
              onCompleteTicket={id => void runCmd(() => client().request('POST', `${prefix}/kitchen/tickets/${id}/status`, { commandId: `mob-kr-${Crypto.randomUUID()}`, status: 'READY' }).then(() => {}), 'Tiket siap disajikan.', 'kds')}
            />
          )}
          {tab === 'cashier' && (
            <CashierWorkspace
              activeShift={activeShift}
              orders={orders}
              onOpenShift={openingFloatIdr => void runCmd(() => client().request('POST', `${prefix}/shifts/open`, { commandId: `mob-so-${Crypto.randomUUID()}`, openingFloatIdr }).then(() => {}), 'Shift kasir dibuka.', 'cashier')}
              onCloseShift={countedCashIdr => activeShift && void runCmd(() => client().request('POST', `${prefix}/shifts/${activeShift.id}/close`, { commandId: `mob-sc-${Crypto.randomUUID()}`, countedCashIdr }).then(() => {}), 'Shift ditutup.', 'cashier')}
              onPayCash={(orderId, amountIdr) => void runCmd(() => client().request('POST', `${prefix}/orders/${orderId}/pay`, { commandId: `mob-pay-${Crypto.randomUUID()}`, tenders: [{ method: 'CASH', amountIdr }] }).then(() => {}), 'Pembayaran tunai dicatat.', 'cashier')}
            />
          )}
          {tab === 'mgmt' && (
            <ManagerOwnerWorkspace
              sales={sales}
              approvals={approvals}
              onApprove={id => void runCmd(() => client().request('POST', `${prefix}/approvals/${id}/decide`, { commandId: `mob-ap-${Crypto.randomUUID()}`, decision: 'APPROVED' }).then(() => {}), 'Permintaan disetujui.', 'mgmt')}
              onReject={id => void runCmd(() => client().request('POST', `${prefix}/approvals/${id}/decide`, { commandId: `mob-rj-${Crypto.randomUUID()}`, decision: 'REJECTED' }).then(() => {}), 'Permintaan ditolak.', 'mgmt')}
            />
          )}
        </>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tokens.canvas },
  loginHero: { backgroundColor: webTokens.ops.barBg, paddingHorizontal: 20, paddingVertical: 22, gap: 6 },
  brand: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  loginSub: { color: '#C6D4D0', fontSize: 13, lineHeight: 19 },
  pad: { padding: 14, gap: 14 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: tokens.line, padding: 16, gap: 10 },
  h2: { fontSize: 16, fontWeight: '800', color: tokens.ink },
  muted: { fontSize: 13, color: tokens.muted },
  pairedRow: { gap: 10 },
  input: { minHeight: 48, borderWidth: 1, borderColor: tokens.line, borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#FFFFFF', color: tokens.ink, fontSize: 15 },
  btnPrimary: { minHeight: 48, borderRadius: 10, backgroundColor: webTokens.ops.primary, justifyContent: 'center', alignItems: 'center' },
  btnWhiteTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  btnGhost: { minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: tokens.line, justifyContent: 'center', alignItems: 'center' },
  btnGhostTxt: { color: tokens.ink, fontWeight: '700' },
  errBox: { backgroundColor: tokens.dangerBg, paddingHorizontal: 14, paddingVertical: 10 },
  errTxt: { color: tokens.dangerInk, fontWeight: '700', fontSize: 13 },
  okBox: { backgroundColor: tokens.successBg, paddingHorizontal: 14, paddingVertical: 10 },
  okTxt: { color: tokens.successInk, fontWeight: '700', fontSize: 13 },
});
