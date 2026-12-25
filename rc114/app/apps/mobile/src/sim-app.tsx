// CP15/CP17-CP19: Integrated Standalone Restaurant Simulation shell.
// Strictly loaded only in id.tavora.standaloneqa (EXPO_PUBLIC_STANDALONE_QA === '1').
// Each role renders its own authentic TAVORA web-parity header; the QA role switcher is a discreet testing chip.

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { SimRole } from './sim-catalog';
import { useSimStore } from './sim-store';
import { ActionButton, ds, QaSwitchChip, RoleSwitcherModal, webTokens } from './design-system';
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

  const roleBadges = useMemo<Partial<Record<SimRole, number>>>(() => {
    if (!snapshot) return {};
    const ov = snapshot.managerOverview;
    return {
      waiter: ov.pendingConfirmations + ov.readyToServe + ov.openServiceRequests,
      kitchen: ov.kitchenQueued + ov.kitchenPreparing,
      cashier: ov.billRequested,
      manager: ov.pendingApprovals + ov.openServiceRequests,
    };
  }, [snapshot]);

  const otherAlerts = (Object.entries(roleBadges) as [SimRole, number][])
    .filter(([r, c]) => r !== role && c > 0)
    .reduce((s, [, c]) => s + c, 0);

  const qaTrigger = (
    <QaSwitchChip
      activeRole={role}
      otherAlerts={otherAlerts}
      dark={role !== 'customer'}
      onPress={() => setSwitcherOpen(true)}
    />
  );

  if (!snapshot) {
    return (
      <View style={{ flex: 1, backgroundColor: webTokens.customer.canvas, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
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
      {role === 'customer' && <CustomerWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'cashier' && <CashierWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'waiter' && <WaiterWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'kitchen' && <KitchenWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'manager' && <ManagerWorkspace snapshot={snapshot} error={error} act={act} qaTrigger={qaTrigger} />}
      {role === 'owner' && <OwnerWorkspace snapshot={snapshot} qaTrigger={qaTrigger} />}

      <RoleSwitcherModal
        visible={switcherOpen}
        activeRole={role}
        badges={roleBadges}
        onSelect={setRole}
        onClose={() => setSwitcherOpen(false)}
      />
    </View>
  );
}
