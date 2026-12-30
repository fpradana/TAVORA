// Restored CP50 6-role TAVORA Mobile POS Application.
// - Production APK (id.tavora.pos): Guided Onboarding -> Secure Device Pairing -> Real Local Hub Auth -> Role-bound CP50 Workspaces (zero QA switcher/seed).
// - QA APK (id.tavora.pos.qa): Familiar CP50 6-role switcher & synthetic workflows + optional Live Hub mode.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import type { SimRole } from '../src/sim-catalog';
import type { RestaurantSimEngine, SimSnapshot } from '../src/sim-engine';
import {
  ActionButton,
  ds,
  QaSwitchChip,
  RoleSwitcherModal,
  ScreenStatusBar,
  webTokens,
} from '../src/design-system';
import { CustomerWorkspace } from '../src/sim-customer';
import { CashierWorkspace } from '../src/sim-cashier';
import { WaiterWorkspace } from '../src/sim-waiter';
import { KitchenWorkspace } from '../src/sim-kitchen';
import { ManagerWorkspace } from '../src/sim-manager';
import { OwnerWorkspace } from '../src/sim-owner';
import { WorkspaceCatalogContext } from '../src/menu-assets';
import { LocalHubEngine } from '../src/hub-engine';
import { QaRestaurantEngine } from '../src/qa-engine';
import { OnboardingScreen } from '../src/onboarding';
import { clearDeviceCredentials, loadDeviceCredentials, saveDeviceCredentials } from '../src/secure-storage';
import { MobileTransportError, type DeviceCredentials } from '../src/transport';

function allowedRolesForSession(hubRole: string): SimRole[] {
  switch (String(hubRole || '').toUpperCase()) {
    case 'OWN':
      return ['owner', 'manager', 'cashier', 'waiter', 'kitchen', 'customer'];
    case 'MGR':
      return ['manager', 'cashier', 'waiter', 'kitchen'];
    case 'CASH':
      return ['cashier'];
    case 'WAIT':
      return ['waiter'];
    case 'KIT':
      return ['kitchen'];
    default:
      return ['customer'];
  }
}

export default function TavoraMobileApp() {
  const extra = (Constants.expoConfig?.extra ?? {}) as { isProduction?: boolean; hubUrl?: string };
  const isProduction = extra.isProduction !== false;

  const [qaStandaloneMode, setQaStandaloneMode] = useState<boolean>(!isProduction);
  const [device, setDevice] = useState<DeviceCredentials | null>(null);
  const [session, setSession] = useState<{
    token: string;
    role: string;
    hubUrl: string;
    tenantId: string;
    outletId: string;
  } | null>(null);

  const [role, setRole] = useState<SimRole>('customer');
  const [switcherOpen, setSwitcherOpen] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<SimSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const engineRef = useRef<RestaurantSimEngine | null>(null);

  useEffect(() => {
    void loadDeviceCredentials().then(saved => {
      if (saved) setDevice(saved);
    });
  }, []);

  const authorizedRoles = useMemo<SimRole[]>(() => {
    if (!isProduction && qaStandaloneMode) {
      return ['customer', 'cashier', 'waiter', 'kitchen', 'manager', 'owner'];
    }
    return session ? allowedRolesForSession(session.role) : [];
  }, [isProduction, qaStandaloneMode, session]);

  const refresh = useCallback(async () => {
    const engine=engineRef.current;
    if (!engine) return;
    setLoading(true);
    try {
      const snap = await engine.snapshot();
      if(engineRef.current!==engine) return;
      setSnapshot(snap);
      setError('');
    } catch (err) {
      if(engineRef.current!==engine) return;
      const code = err instanceof MobileTransportError ? err.code : err instanceof Error ? err.message : 'HUB_DISCONNECTED';
      if (code === 'UNAUTHENTICATED') {
        setSession(null);
        setSnapshot(null);
      }
      setError(code);
    } finally {
      if(engineRef.current===engine) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isProduction && qaStandaloneMode) {
      engineRef.current = new QaRestaurantEngine();
      setRole('customer');
      void refresh();
      return;
    }
    if (session) {
      setSnapshot(null);
      engineRef.current = new LocalHubEngine({
        hubUrl: session.hubUrl,
        tenantId: session.tenantId,
        outletId: session.outletId,
        token: session.token,
        role: session.role,
        device,
        isProduction,
      });
      const roles = allowedRolesForSession(session.role);
      setRole(roles[0] ?? 'cashier');
      void refresh();
    } else {
      engineRef.current = null;
      setSnapshot(null);
    }
  }, [isProduction, qaStandaloneMode, session, device, refresh]);

  const act = useCallback(async <T,>(work: (e: RestaurantSimEngine) => Promise<T>): Promise<T | null> => {
    const engine=engineRef.current;
    if (!engine) return null;
    setError('');
    try {
      const result = await work(engine);
      if(engineRef.current!==engine) return null;
      const next = await engine.snapshot();
      if(engineRef.current!==engine) return null;
      setSnapshot(next);
      return result;
    } catch (err) {
      if(engineRef.current!==engine) return null;
      const code = err instanceof MobileTransportError ? err.code : err instanceof Error ? err.message : 'ACTION_FAILED';
      if (code === 'UNAUTHENTICATED') {
        setSession(null);
        setSnapshot(null);
      }
      setError(code);
      return null;
    }
  }, []);

  const logout=useCallback(async ()=>{
    const engine=engineRef.current;
    try {
      if(engine instanceof LocalHubEngine) await engine.logout();
      setSession(null);setSnapshot(null);
    }catch(err){
      if(err instanceof MobileTransportError && err.status===401){setSession(null);setSnapshot(null);}
      else setError(err instanceof Error?err.message:'LOGOUT_FAILED');
    }
  },[]);
  const quoteCart=useCallback((cart: Parameters<RestaurantSimEngine['quoteCart']>[0])=>{if(!engineRef.current)return Promise.reject(new Error('HUB_DISCONNECTED'));return engineRef.current.quoteCart(cart);},[]);

  // Production APK or QA Live-Hub mode: show branded guided onboarding/login until authenticated.
  if (isProduction || !qaStandaloneMode) {
    if (!session) {
      return (
        <OnboardingScreen
          isProduction={isProduction}
          initialHubUrl={extra.hubUrl || ''}
          device={device}
          onPaired={async creds => {
            await saveDeviceCredentials(creds);
            setDevice(creds);
          }}
          onUnpair={async () => {
            await clearDeviceCredentials();
            setDevice(null);
          }}
          onAuthenticated={auth => setSession(auth)}
          onOpenQaStandalone={!isProduction ? () => setQaStandaloneMode(true) : undefined}
        />
      );
    }
  }

  if (!snapshot) {
    return (
      <View style={{ flex: 1, backgroundColor: webTokens.customer.canvas, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        <ScreenStatusBar tone="light-bg" />
        {loading ? (
          <>
            <ActivityIndicator size="large" color={webTokens.customer.primary} />
            <Text style={ds.muted}>Menyinkronkan data ruang kerja TAVORA…</Text>
          </>
        ) : (
          <>
            <Text style={ds.sectionTitle}>Ruang Kerja Tidak Dapat Dimuat</Text>
            <Text style={ds.muted}>{error || 'Pastikan koneksi ke Local Hub aktif.'}</Text>
            <ActionButton label="Coba Lagi" onPress={() => void refresh()} />
            {session && (
              <ActionButton
                label="Keluar Sesi"
                variant="secondary"
                onPress={()=>void logout()}
              />
            )}
          </>
        )}
      </View>
    );
  }

  // Production APK NEVER renders QaSwitchChip or RoleSwitcherModal.
  // Authorized multi-role staff (OWN/MGR) get a clean workspace cycle + logout control; single-role staff get logout only.
  const headerControl = !isProduction && qaStandaloneMode ? (
    <QaSwitchChip
      activeRole={role}
      dark={role !== 'customer'}
      onPress={() => setSwitcherOpen(true)}
    />
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {authorizedRoles.length > 1 && (
        <Pressable
          onPress={() => {
            const idx = authorizedRoles.indexOf(role);
            setRole(authorizedRoles[(idx + 1) % authorizedRoles.length]!);
          }}
          accessibilityRole="button"
          accessibilityLabel="Ganti ruang kerja terotorisasi"
          style={{
            minHeight: 36,
            paddingHorizontal: 10,
            borderRadius: 999,
            backgroundColor: role === 'customer' ? '#E9EFEA' : '#314446',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: role === 'customer' ? webTokens.customer.primary : '#FFFFFF' }}>
            Ganti Layar
          </Text>
        </Pressable>
      )}
      <Pressable
        onPress={()=>void logout()}
        accessibilityRole="button"
        accessibilityLabel="Keluar sesi"
        style={{
          minHeight: 36,
          paddingHorizontal: 10,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: role === 'customer' ? '#C5CEC5' : '#4E6264',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: '700', color: role === 'customer' ? webTokens.customer.ink : '#E5EEEC' }}>
          Keluar
        </Text>
      </Pressable>
    </View>
  );

  return (
    <WorkspaceCatalogContext.Provider value={snapshot.catalog}><View style={{ flex: 1 }}>
      <ScreenStatusBar tone={role === 'customer' ? 'light-bg' : 'dark-bg'} />
      {role === 'customer' && <CustomerWorkspace quoteCart={quoteCart} snapshot={snapshot} error={error} act={act} qaTrigger={headerControl} />}
      {role === 'cashier' && <CashierWorkspace quoteCart={quoteCart} snapshot={snapshot} error={error} act={act} qaTrigger={headerControl} />}
      {role === 'waiter' && <WaiterWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={headerControl} />}
      {role === 'kitchen' && <KitchenWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={headerControl} />}
      {role === 'manager' && <ManagerWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={headerControl} />}
      {role === 'owner' && <OwnerWorkspace snapshot={snapshot} qaTrigger={headerControl} />}

      {!isProduction && qaStandaloneMode && (
        <RoleSwitcherModal
          visible={switcherOpen}
          activeRole={role}
          onSelect={setRole}
          onClose={() => setSwitcherOpen(false)}
        />
      )}
    </View></WorkspaceCatalogContext.Provider>
  );
}
