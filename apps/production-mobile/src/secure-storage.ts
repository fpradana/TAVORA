// Hardware-backed credential persistence via expo-secure-store (never AsyncStorage or plaintext).
import * as SecureStore from 'expo-secure-store';
import type { DeviceCredentials } from './transport';

const KEY = 'tavora.prod.device.v1';

export async function loadDeviceCredentials(): Promise<DeviceCredentials | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as DeviceCredentials; } catch { return null; }
}

export async function saveDeviceCredentials(creds: DeviceCredentials): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(creds));
}

export async function clearDeviceCredentials(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}
