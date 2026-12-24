import Constants from 'expo-constants';
// The only release-build lab exceptions are distinct synthetic loopback packages.
export function acceptanceProfile():boolean {
  const config=Constants.expoConfig;
  const kind=config?.extra?.tavoraAcceptanceKind;
  return config?.extra?.tavoraAcceptance===true && (kind==='offline'||kind==='shared') && config?.android?.package==='id.tavora.'+kind+'qa' && process.env.EXPO_PUBLIC_AUTH_API_URL==='http://127.0.0.1:4310' && process.env.EXPO_PUBLIC_UNIFIED_LAB==='1' && process.env.EXPO_PUBLIC_OFFLINE_LAB===(kind==='offline'?'1':'0') && process.env.EXPO_PUBLIC_KITCHEN_LAB==='0';
}
