// Strict build profile guard: returns true ONLY in QA builds (never in production APK).
import Constants from 'expo-constants';

export function standaloneProfile(): boolean {
  const extra = (Constants.expoConfig?.extra ?? {}) as { isProduction?: boolean; buildProfile?: string };
  if (extra.isProduction === true || extra.buildProfile === 'production') return false;
  return extra.isProduction === false || extra.buildProfile === 'qa';
}
