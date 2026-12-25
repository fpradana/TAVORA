// CP15/CP21-CP24: Integrated Standalone Restaurant Simulation shell.
// Strictly loaded only in id.tavora.standaloneqa (EXPO_PUBLIC_STANDALONE_QA === '1').
// Sets proper Android StatusBar contrast per role and keeps QA role switching separated from operational alerts.

import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { SimRole } from './sim-catalog';
import { useSimStore } from './sim-store';
import { ActionButton, ds, QaSwitchChip, RoleSwitcherModal, ScreenStatusBar, webTokens } from './design-system';
import { CashierWorkspace } from './sim-cashier';
import { CustomerWorkspace } from './sim-customer';
import { WaiterWorkspace } from './sim-waiter';
import { KitchenWorkspace } from './sim-kitchen';
import { ManagerWorkspace } from './sim-manager';
import { OwnerWorkspace } from './sim-owner';

export function StandaloneSimApp() {
  const { snapshot, loading, error, refresh, act } = useSimStore();
  const [role, setRole] = useState<SimRole>('customer');
  const [switcherOpen, setSwitcherOpen] = useState<boolean>(false);

  const qaTrigger = (
    <QaSwitchChip
      activeRole={role}
      dark={role !== 'customer'}
      onPress={() => setSwitcherOpen(true)}
    />
  );

  if (!snapshot) {
    return (
      <View style={{ flex: 1, backgroundColor: webTokens.customer.canvas, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        <ScreenStatusBar tone="light-bg" />
        {loading ? (
          <>
            <ActivityIndicator size="large" color={webTokens.customer.primary} />
            <Text style={ds.muted}>Menyiapkan TAVORA QA Mandiri…</Text>
          </>
        ) : (
          <>
            <Text style={ds.sectionTitle}>Simulasi Tidak Dapat Dimuat</Text>
            <Text style={ds.muted}>{error || 'Terjadi kesalahan inisialisasi database lokal.'}</Text>
            <ActionButton label="Coba Lagi" onPress={() => void refresh()} />
          </>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar tone={role === 'customer' ? 'light-bg' : 'dark-bg'} />
      {role === 'customer' && <CustomerWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'cashier' && <CashierWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'waiter' && <WaiterWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'kitchen' && <KitchenWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'manager' && <ManagerWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'owner' && <OwnerWorkspace snapshot={snapshot} qaTrigger={qaTrigger} />}

      <RoleSwitcherModal
        visible={switcherOpen}
        activeRole={role}
        onSelect={setRole}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  );
}
