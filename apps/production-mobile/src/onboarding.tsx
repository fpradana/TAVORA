// Branded TAVORA guided pairing & login screen for Production Mobile (and optional Live Hub QA).
// Fixes Android input contrast, visible labels, readable placeholders, safe-area insets, and removes raw UUID friction.
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, SafeBottomSpacer, ScreenStatusBar, StatusPill, webTokens } from './design-system';
import { createMobileTransport, MobileTransportError, type DeviceCredentials } from './transport';

export interface ParsedPairingBundle {
  hubUrl?: string;
  tenantId?: string;
  outletId?: string;
  code: string;
}

export function parsePairingInput(raw: string): ParsedPairingBundle {
  const trimmed = raw.trim();
  if (!trimmed) return { code: '' };
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      return {
        hubUrl: typeof obj.hubUrl === 'string' ? obj.hubUrl.trim() : undefined,
        tenantId: typeof obj.tenantId === 'string' ? obj.tenantId.trim() : undefined,
        outletId: typeof obj.outletId === 'string' ? obj.outletId.trim() : undefined,
        code: typeof obj.code === 'string' ? obj.code.trim() : trimmed,
      };
    } catch {
      return { code: trimmed };
    }
  }
  if (trimmed.startsWith('tavora-pair://')) {
    try {
      const u = new URL(trimmed.replace(/^tavora-pair:\/\//, 'https://'));
      const hub = u.searchParams.get('hub') || `${u.protocol}//${u.host}`;
      return {
        hubUrl: hub,
        tenantId: u.searchParams.get('t') || u.searchParams.get('tenantId') || undefined,
        outletId: u.searchParams.get('o') || u.searchParams.get('outletId') || undefined,
        code: u.searchParams.get('c') || u.searchParams.get('code') || '',
      };
    } catch {
      return { code: trimmed };
    }
  }
  return { code: trimmed };
}

export function OnboardingScreen({
  isProduction,
  initialHubUrl,
  device,
  onPaired,
  onUnpair,
  onAuthenticated,
  onOpenQaStandalone,
}: {
  isProduction: boolean;
  initialHubUrl: string;
  device: DeviceCredentials | null;
  onPaired: (creds: DeviceCredentials) => Promise<void>;
  onUnpair: () => Promise<void>;
  onAuthenticated: (auth: { token: string; role: string; hubUrl: string; tenantId: string; outletId: string }) => void;
  onOpenQaStandalone?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [hubUrl, setHubUrl] = useState(device?.hubUrl || initialHubUrl || '');
  const [pairingInput, setPairingInput] = useState('');
  const [tenantId, setTenantId] = useState(device?.tenantId || '');
  const [outletId, setOutletId] = useState(device?.outletId || '');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [diagText, setDiagText] = useState('');
  const [diagOk, setDiagOk] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  async function handleTestConnection() {
    setErrorMsg('');
    setDiagText('');
    setDiagOk(null);
    const parsed = parsePairingInput(pairingInput);
    const targetUrl = (parsed.hubUrl || hubUrl).trim();
    if (!targetUrl) {
      setErrorMsg('Masukkan alamat Local Hub terlebih dahulu (contoh: https://192.168.1.10:4320).');
      return;
    }
    setBusy(true);
    try {
      const t = createMobileTransport({ hubUrl: targetUrl, isProduction });
      const res = await t.request<{ ok?: boolean; status?: string }>('GET', '/api/v1/health');
      setDiagOk(true);
      setDiagText(`Local Hub merespons normal (${res.status || 'OK'}) di ${targetUrl}.`);
    } catch (e) {
      const code = e instanceof MobileTransportError ? e.code : 'HUB_DISCONNECTED';
      setDiagOk(false);
      setDiagText(
        code === 'HTTPS_REQUIRED_IN_PRODUCTION'
          ? 'Mode produksi mewajibkan alamat HTTPS dengan sertifikat Local Hub yang terpercaya.'
          : `Tidak dapat menjangkau Local Hub (${code}). Pastikan Wi-Fi terhubung ke jaringan kasir outlet.`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePair() {
    setErrorMsg('');
    setStatusMsg('');
    const parsed = parsePairingInput(pairingInput);
    const resolvedHub = (parsed.hubUrl || hubUrl).trim();
    const resolvedTenant = (parsed.tenantId || tenantId).trim();
    const resolvedOutlet = (parsed.outletId || outletId).trim();
    const code = parsed.code.trim();

    if (!resolvedHub) {
      setErrorMsg('Alamat Local Hub wajib diisi.');
      return;
    }
    if (!code) {
      setErrorMsg('Masukkan kode pairing sekali pakai dari Back Office Pemilik.');
      return;
    }
    if (!resolvedTenant || !resolvedOutlet) {
      setShowAdvanced(true);
      setErrorMsg('Tempel tautan pairing lengkap (tavora-pair://...) dari Pemilik, atau lengkapi ID Outlet di Pengaturan Lanjutan.');
      return;
    }

    setBusy(true);
    try {
      const t = createMobileTransport({ hubUrl: resolvedHub, isProduction });
      const res = await t.request<{
        deviceId: string;
        deviceSecret: string;
        kind: 'TERMINAL' | 'WAITER' | 'KDS';
        hubFingerprintSha256?: string;
      }>('POST', `/api/v1/tenants/${resolvedTenant}/outlets/${resolvedOutlet}/pairing/claim`, { code });
      const creds: DeviceCredentials = {
        deviceId: res.deviceId,
        deviceSecret: res.deviceSecret,
        kind: res.kind,
        hubUrl: resolvedHub,
        tenantId: resolvedTenant,
        outletId: resolvedOutlet,
        hubFingerprintSha256: res.hubFingerprintSha256 ?? null,
      };
      await onPaired(creds);
      setHubUrl(resolvedHub);
      setTenantId(resolvedTenant);
      setOutletId(resolvedOutlet);
      setPairingInput('');
      setStatusMsg(`Perangkat ${res.kind} berhasil dipasangkan dan disimpan aman di perangkat.`);
    } catch (e) {
      const codeErr = e instanceof MobileTransportError ? e.code : 'PAIRING_FAILED';
      setErrorMsg(`Pairing gagal (${codeErr}). Periksa masa berlaku kode pairing dari Pemilik.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin() {
    setErrorMsg('');
    setStatusMsg('');
    const resolvedHub = (device?.hubUrl || hubUrl).trim();
    const resolvedTenant = (device?.tenantId || tenantId).trim();
    const resolvedOutlet = (device?.outletId || outletId).trim();
    if (!resolvedHub || !resolvedTenant || !resolvedOutlet) {
      setErrorMsg('Pasangkan perangkat ke Local Hub terlebih dahulu sebelum masuk.');
      return;
    }
    if (!username.trim() || !password) {
      setErrorMsg('Masukkan username dan kata sandi staf Anda.');
      return;
    }
    setBusy(true);
    try {
      const t = createMobileTransport({ hubUrl: resolvedHub, isProduction });
      const body: Record<string, unknown> = { username: username.trim(), password };
      if (device) {
        body.deviceId = device.deviceId;
        body.deviceSecret = device.deviceSecret;
      }
      const res = await t.request<{ token: string; session: { role: string } }>(
        'POST',
        `/api/v1/tenants/${resolvedTenant}/outlets/${resolvedOutlet}/login`,
        body,
      );
      setPassword('');
      onAuthenticated({
        token: res.token,
        role: res.session.role,
        hubUrl: resolvedHub,
        tenantId: resolvedTenant,
        outletId: resolvedOutlet,
      });
    } catch (e) {
      const codeErr = e instanceof MobileTransportError ? e.code : 'LOGIN_FAILED';
      setErrorMsg(
        codeErr === 'INVALID_CREDENTIALS'
          ? 'Username atau kata sandi tidak cocok.'
          : `Gagal masuk (${codeErr}).`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenStatusBar tone="dark-bg" />
      <View style={[s.hero, { paddingTop: Math.max(insets.top + 14, 28) }]}>
        <View style={s.brandRow}>
          <View style={s.brandDot} />
          <Text style={s.brand}>tavora</Text>
          <StatusPill
            label={isProduction ? 'POS Produksi' : 'Mode QA'}
            tone={isProduction ? 'success' : 'warning'}
          />
        </View>
        <Text style={s.heroTitle}>Satu meja. Banyak cerita.</Text>
        <Text style={s.heroSub}>
          Hubungkan perangkat restoran Anda ke Local Hub outlet dengan koneksi terenkripsi.
        </Text>
      </View>

      <ScrollView
        style={s.body}
        contentContainerStyle={s.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        {!!errorMsg && (
          <View style={s.errBox} accessibilityRole="alert">
            <Text style={s.errTxt}>{errorMsg}</Text>
          </View>
        )}
        {!!statusMsg && (
          <View style={s.okBox}>
            <Text style={s.okTxt}>{statusMsg}</Text>
          </View>
        )}

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.stepBadge}>LANGKAH 1</Text>
            <StatusPill
              label={device ? `Terpasang · ${device.kind}` : 'Belum Dipasangkan'}
              tone={device ? 'success' : 'neutral'}
            />
          </View>
          <Text style={s.cardTitle}>
            {device ? 'Perangkat Terhubung ke Local Hub' : 'Pasangkan Perangkat ke Local Hub'}
          </Text>

          {!device ? (
            <>
              <Text style={s.guide}>
                Minta kode atau tautan pairing sekali pakai dari menu Perangkat di komputer Kasir/Pemilik.
              </Text>

              <Text style={s.label}>Tautan atau Kode Pairing</Text>
              <TextInput
                style={s.input}
                value={pairingInput}
                onChangeText={setPairingInput}
                placeholder="Tempel tavora-pair://... atau kode pairing"
                placeholderTextColor="#69736A"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Tautan atau Kode Pairing"
              />

              <Text style={s.label}>Alamat Server Local Hub (HTTPS)</Text>
              <TextInput
                style={s.input}
                value={hubUrl}
                onChangeText={setHubUrl}
                placeholder="Contoh: https://192.168.1.10:4320"
                placeholderTextColor="#69736A"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                accessibilityLabel="Alamat Server Local Hub"
              />

              <Pressable
                style={s.linkBtn}
                onPress={() => setShowAdvanced(v => !v)}
                accessibilityRole="button"
              >
                <Text style={s.linkTxt}>
                  {showAdvanced ? 'Sembunyikan Pengaturan Lanjutan' : 'Pengaturan Lanjutan (Jika Tanpa Tautan Pairing)'}
                </Text>
              </Pressable>

              {showAdvanced && (
                <View style={s.advBox}>
                  <Text style={s.label}>ID Bisnis (Dari Diagnostik Local Hub)</Text>
                  <TextInput
                    style={s.input}
                    value={tenantId}
                    onChangeText={setTenantId}
                    placeholder="Otomatis terisi dari tautan pairing"
                    placeholderTextColor="#69736A"
                    autoCapitalize="none"
                    accessibilityLabel="ID Bisnis"
                  />
                  <Text style={s.label}>ID Outlet (Dari Diagnostik Local Hub)</Text>
                  <TextInput
                    style={s.input}
                    value={outletId}
                    onChangeText={setOutletId}
                    placeholder="Otomatis terisi dari tautan pairing"
                    placeholderTextColor="#69736A"
                    autoCapitalize="none"
                    accessibilityLabel="ID Outlet"
                  />
                </View>
              )}

              <View style={s.btnRow}>
                <ActionButton
                  label="Uji Koneksi"
                  variant="secondary"
                  disabled={busy}
                  onPress={() => void handleTestConnection()}
                  style={{ flex: 1 }}
                />
                <ActionButton
                  label="Pasangkan Perangkat"
                  variant="primary"
                  disabled={busy}
                  onPress={() => void handlePair()}
                  style={{ flex: 1 }}
                />
              </View>

              {!!diagText && (
                <View style={diagOk ? s.okBox : s.errBox}>
                  <Text style={diagOk ? s.okTxt : s.errTxt}>{diagText}</Text>
                </View>
              )}
            </>
          ) : (
            <View style={{ gap: 10 }}>
              <Text style={s.guide}>Server aktif: {device.hubUrl}</Text>
              <View style={s.btnRow}>
                <ActionButton
                  label="Uji Koneksi"
                  variant="secondary"
                  compact
                  disabled={busy}
                  onPress={() => void handleTestConnection()}
                  style={{ flex: 1 }}
                />
                <ActionButton
                  label="Lepas Perangkat"
                  variant="danger"
                  compact
                  disabled={busy}
                  onPress={() => void onUnpair()}
                  style={{ flex: 1 }}
                />
              </View>
              {!!diagText && (
                <View style={diagOk ? s.okBox : s.errBox}>
                  <Text style={diagOk ? s.okTxt : s.errTxt}>{diagText}</Text>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={s.card}>
          <View style={s.cardHead}>
            <Text style={s.stepBadge}>LANGKAH 2</Text>
          </View>
          <Text style={s.cardTitle}>Masuk Akun Staf</Text>
          <Text style={s.guide}>
            Masuk menggunakan akun Kasir, Pelayan, Dapur, Manajer, atau Pemilik yang terdaftar di outlet ini.
          </Text>

          <Text style={s.label}>Username Staf</Text>
          <TextInput
            style={s.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Masukkan username staf"
            placeholderTextColor="#69736A"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Username Staf"
          />

          <View style={s.pwLabelRow}>
            <Text style={s.label}>Kata Sandi</Text>
            <Pressable onPress={() => setShowPassword(v => !v)} accessibilityRole="button">
              <Text style={s.linkTxt}>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</Text>
            </Pressable>
          </View>
          <TextInput
            style={s.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Masukkan kata sandi"
            placeholderTextColor="#69736A"
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            accessibilityLabel="Kata Sandi"
          />

          <ActionButton
            label={busy ? 'Memverifikasi…' : 'Masuk ke Ruang Kerja'}
            variant="primary"
            disabled={busy}
            onPress={() => void handleLogin()}
          />
        </View>

        {!isProduction && onOpenQaStandalone && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Mode Simulasi QA Mandiri</Text>
            <Text style={s.guide}>
              Hanya tersedia di build QA (id.tavora.pos.qa) untuk pengujian 6 peran tanpa Local Hub.
            </Text>
            <ActionButton
              label="Buka Simulasi 6 Peran QA"
              variant="secondary"
              onPress={onOpenQaStandalone}
            />
          </View>
        )}

        <SafeBottomSpacer />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: webTokens.customer.canvas },
  hero: {
    backgroundColor: webTokens.ops.barBg,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: webTokens.ops.barBorder,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: webTokens.ops.brandDot },
  brand: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.5, marginRight: 6 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '800', letterSpacing: -0.4, marginTop: 2 },
  heroSub: { color: '#DCE7E2', fontSize: 13, lineHeight: 19 },
  body: { flex: 1 },
  bodyContent: { padding: 16, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: webTokens.customer.cardBorder,
    padding: 16,
    gap: 10,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBadge: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9, color: webTokens.customer.primary },
  cardTitle: { fontSize: 17, fontWeight: '800', color: webTokens.customer.ink },
  guide: { fontSize: 13, color: webTokens.customer.muted, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '700', color: webTokens.customer.ink, marginTop: 2 },
  pwLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#CBD2CB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    color: '#202D27',
    fontSize: 15,
  },
  linkBtn: { paddingVertical: 4, alignSelf: 'flex-start' },
  linkTxt: { color: webTokens.customer.primary, fontSize: 13, fontWeight: '700' },
  advBox: { backgroundColor: '#F5F6F2', borderRadius: 12, padding: 12, gap: 8 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  errBox: { backgroundColor: '#FFF1EF', borderWidth: 1, borderColor: '#F1C1B8', borderRadius: 12, padding: 12 },
  errTxt: { color: '#8B2929', fontSize: 13, fontWeight: '700', lineHeight: 18 },
  okBox: { backgroundColor: '#E8F2E9', borderWidth: 1, borderColor: '#BCD7C2', borderRadius: 12, padding: 12 },
  okTxt: { color: '#23573B', fontSize: 13, fontWeight: '700', lineHeight: 18 },
});
