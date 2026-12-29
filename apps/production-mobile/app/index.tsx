// Priority 1: Production React Native multi-role POS client bound strictly to Local Hub APIs.
// Zero QA role switcher, zero auto-cash fill, zero synthetic local business DB.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { formatIdr, tokens } from '../src/tokens';
import { createMobileTransport, MobileTransportError, type DeviceCredentials } from '../src/transport';
import { clearDeviceCredentials, loadDeviceCredentials, saveDeviceCredentials } from '../src/secure-storage';

type Tab = 'ops' | 'kds' | 'cashier' | 'mgmt';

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
  const [tab, setTab] = useState<Tab>('ops');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [orders, setOrders] = useState<Array<{ id: string; order_code: string; status: string; grand_total_idr: number }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; station: string; status: string; items: Array<{ id: string; name: string; qty: number; kitchen_status: string }> }>>([]);
  const [sales, setSales] = useState<{ grossReceiptsIdr: number; paidOrderCount: number } | null>(null);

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

  function client() {
    const t = createMobileTransport({ hubUrl, isProduction });
    t.setSession(token, role, device);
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
      setStatusMsg(`Perangkat ${res.kind} berhasil dipasangkan.`);
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'PAIRING_FAILED');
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
      setStatusMsg(`Masuk sebagai ${res.session.role}.`);
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'LOGIN_FAILED');
    }
  }

  async function refreshTab(nextTab: Tab) {
    setTab(nextTab);
    setErrorMsg('');
    try {
      const t = client();
      if (nextTab === 'ops' || nextTab === 'cashier') {
        t.assertAllowed('orders');
        setOrders(await t.request('GET', `${prefix}/orders`));
      } else if (nextTab === 'kds') {
        t.assertAllowed('kitchen');
        setTickets(await t.request('GET', `${prefix}/kitchen/tickets`));
      } else if (nextTab === 'mgmt') {
        t.assertAllowed('reports');
        setSales(await t.request('GET', `${prefix}/reports/sales`));
      }
    } catch (e) {
      const code = e instanceof MobileTransportError ? e.code : 'HUB_DISCONNECTED';
      if (code === 'UNAUTHENTICATED') setToken(null);
      setErrorMsg(code);
    }
  }

  async function handlePayOrder(orderId: string, amountIdr: number) {
    setErrorMsg('');
    try {
      const t = client();
      t.assertAllowed('pay');
      const commandId = `mob-pay-${Crypto.randomUUID()}`;
      await t.request('POST', `${prefix}/orders/${orderId}/pay`, { commandId, tenders: [{ method: 'CASH', amountIdr }] });
      setStatusMsg('Pembayaran dicatat.');
      await refreshTab('cashier');
    } catch (e) {
      setErrorMsg(e instanceof MobileTransportError ? e.code : 'PAY_FAILED');
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.brand}>tavora</Text>
        <Text style={styles.sub}>{isProduction ? 'PRODUCTION POS' : 'QA PROFILE'} · {role ?? 'BELUM MASUK'}</Text>
      </View>

      {!!errorMsg && <View style={styles.errBox}><Text style={styles.errTxt}>{errorMsg}</Text></View>}
      {!!statusMsg && <View style={styles.okBox}><Text style={styles.okTxt}>{statusMsg}</Text></View>}

      {!token ? (
        <ScrollView contentContainerStyle={styles.pad}>
          <View style={styles.card}>
            <Text style={styles.h2}>Koneksi & Pairing Local Hub</Text>
            <TextInput style={styles.input} placeholder="https://192.168.x.x:4320" value={hubUrl} onChangeText={setHubUrl} autoCapitalize="none" />
            <TextInput style={styles.input} placeholder="Tenant UUID" value={tenantId} onChangeText={setTenantId} autoCapitalize="none" />
            <TextInput style={styles.input} placeholder="Outlet UUID" value={outletId} onChangeText={setOutletId} autoCapitalize="none" />
            {!device ? (
              <>
                <TextInput style={styles.input} placeholder="Kode Pairing Sekali Pakai" value={pairingCode} onChangeText={setPairingCode} autoCapitalize="none" />
                <Pressable style={styles.btn} onPress={handlePair} accessibilityRole="button"><Text style={styles.btnTxt}>Pasangkan Perangkat</Text></Pressable>
              </>
            ) : (
              <Pressable style={styles.btnSec} onPress={async () => { await clearDeviceCredentials(); setDevice(null); }} accessibilityRole="button">
                <Text style={styles.btnSecTxt}>Lepas Perangkat ({device.kind})</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.card}>
            <Text style={styles.h2}>Masuk Staf / Pemilik</Text>
            <TextInput style={styles.input} placeholder="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
            <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
            <Pressable style={styles.btn} onPress={handleLogin} accessibilityRole="button"><Text style={styles.btnTxt}>Masuk</Text></Pressable>
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.tabs}>
            {(['ops', 'kds', 'cashier', 'mgmt'] as Tab[]).map(k => (
              <Pressable key={k} style={[styles.tab, tab === k && styles.tabActive]} onPress={() => void refreshTab(k)} accessibilityRole="tab">
                <Text style={[styles.tabTxt, tab === k && styles.tabTxtActive]} numberOfLines={1}>{k.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <ScrollView contentContainerStyle={styles.pad}>
            {(tab === 'ops' || tab === 'cashier') && (
              <View style={styles.card}>
                <Text style={styles.h2}>Pesanan ({orders.length})</Text>
                {orders.map(o => (
                  <View key={o.id} style={styles.row}>
                    <Text style={styles.rowTxt}>{o.order_code} · {o.status} · {formatIdr(o.grand_total_idr)}</Text>
                    {tab === 'cashier' && o.status !== 'PAID' && o.status !== 'VOIDED' && (
                      <Pressable style={styles.btn} onPress={() => void handlePayOrder(o.id, o.grand_total_idr)}>
                        <Text style={styles.btnTxt}>Bayar Pas</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>
            )}
            {tab === 'kds' && (
              <View style={[styles.card, { backgroundColor: tokens.kdsBg }]}>
                <Text style={[styles.h2, { color: '#FFFFFF' }]}>Kitchen Display ({tickets.length})</Text>
                {tickets.map(tk => (
                  <View key={tk.id} style={styles.ticket}>
                    <Text style={styles.h2}>{tk.station} · {tk.status}</Text>
                    {tk.items.map(it => <Text key={it.id}>{it.qty}x {it.name} ({it.kitchen_status})</Text>)}
                  </View>
                ))}
              </View>
            )}
            {tab === 'mgmt' && sales && (
              <View style={[styles.card, { backgroundColor: tokens.ownerHero }]}>
                <Text style={{ color: '#D4E6DC', fontSize: 12 }}>PENERIMAAN KOTOR</Text>
                <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800' }}>{formatIdr(sales.grossReceiptsIdr)}</Text>
                <Text style={{ color: '#D4E6DC', fontSize: 12 }}>{sales.paidOrderCount} transaksi lunas</Text>
              </View>
            )}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tokens.canvas },
  header: { backgroundColor: tokens.barBg, paddingHorizontal: 16, paddingVertical: 12 },
  brand: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  sub: { color: '#BBC6C5', fontSize: 11, marginTop: 2 },
  pad: { padding: 14, gap: 12 },
  card: { backgroundColor: tokens.surface, borderRadius: 12, borderWidth: 1, borderColor: tokens.line, padding: 14, gap: 10 },
  h2: { fontSize: 16, fontWeight: '700', color: tokens.ink },
  input: { borderWidth: 1, borderColor: '#CDD3D3', borderRadius: 8, paddingHorizontal: 12, minHeight: 46, color: tokens.ink, backgroundColor: '#FFFFFF' },
  btn: { backgroundColor: tokens.primary, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  btnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  btnSec: { borderWidth: 1, borderColor: '#CDD3D3', minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnSecTxt: { color: tokens.ink, fontWeight: '600' },
  tabs: { flexDirection: 'row', gap: 6, padding: 10, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderColor: tokens.line },
  tab: { flex: 1, minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F5F1' },
  tabActive: { backgroundColor: '#FCEAE3' },
  tabTxt: { fontSize: 12, fontWeight: '700', color: '#383A35' },
  tabTxtActive: { color: '#8E2E1B' },
  row: { paddingVertical: 8, borderTopWidth: 1, borderColor: '#ECEEE9', gap: 6 },
  rowTxt: { color: tokens.ink, fontWeight: '600' },
  ticket: { backgroundColor: tokens.kdsPaper, borderTopWidth: 5, borderTopColor: tokens.kdsBar, borderRadius: 10, padding: 12, gap: 4 },
  errBox: { backgroundColor: tokens.dangerBg, padding: 10, marginHorizontal: 14, marginTop: 10, borderRadius: 8 },
  errTxt: { color: tokens.dangerInk, fontWeight: '700' },
  okBox: { backgroundColor: tokens.successBg, padding: 10, marginHorizontal: 14, marginTop: 10, borderRadius: 8 },
  okTxt: { color: tokens.successInk, fontWeight: '700' },
});
