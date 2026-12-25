// CP15: Integrated Standalone Restaurant Simulation shell.
// Strictly loaded only in id.tavora.standaloneqa (EXPO_PUBLIC_STANDALONE_QA === '1').

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SIM_RESTAURANT, SIM_ROLE_META, type SimRole } from './sim-catalog';
import { useSimStore } from './sim-store';
import { ActionButton, ds, RoleSwitcherModal, ScreenHeader, theme } from './design-system';
import { CashierWorkspace } from './sim-cashier';
import { CustomerWorkspace } from './sim-customer';
import { WaiterWorkspace } from './sim-waiter';
import { KitchenWorkspace } from './sim-kitchen';
import { ManagerWorkspace } from './sim-manager';
import { OwnerWorkspace } from './sim-owner';

export function StandaloneSimApp() {
  const { snapshot, loading, error, refresh, act } = useSimStore();
  const [role, setRole] = useState<SimRole>('cashier');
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

  const roleMeta = SIM_ROLE_META[role];
  const headerSubtitle = snapshot?.activeShift
    ? `${SIM_RESTAURANT.name} · ${snapshot.activeShift.shiftCode} Aktif`
    : `${SIM_RESTAURANT.name} · Shift Belum Dibuka`;

  return (
    <View style={ds.screen}>
      <ScreenHeader
        title={roleMeta.label}
        subtitle={headerSubtitle}
        activeRole={role}
        roleBadges={roleBadges}
        onOpenRoleSwitcher={() => setSwitcherOpen(true)}
      />

      {!snapshot ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
          {loading ? (
            <>
              <ActivityIndicator size="large" color={theme.brand} />
              <Text style={ds.muted}>Menyiapkan simulasi restoran lokal…</Text>
            </>
          ) : (
            <>
              <Text style={ds.sectionTitle}>Simulasi Tidak Dapat Dimuat</Text>
              <Text style={ds.muted}>{error || 'Terjadi kesalahan inisialisasi database lokal.'}</Text>
              <ActionButton label="Coba Lagi" onPress={() => void refresh()} />
            </>
          )}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {role === 'cashier' && <CashierWorkspace snapshot={snapshot} error={error} act={act} />}
          {role === 'customer' && <CustomerWorkspace snapshot={snapshot} error={error} act={act} />}
          {role === 'waiter' && <WaiterWorkspace snapshot={snapshot} error={error} act={act} />}
          {role === 'kitchen' && <KitchenWorkspace snapshot={snapshot} error={error} act={act} />}
          {role === 'manager' && <ManagerWorkspace snapshot={snapshot} error={error} act={act} />}
          {role === 'owner' && <OwnerWorkspace snapshot={snapshot} />}
        </View>
      )}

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
