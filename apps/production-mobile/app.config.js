// Priority 1: Production vs QA Expo configuration. Never bundles synthetic QA flags in production.
module.exports = () => {
  const profile = (process.env.TAVORA_BUILD_PROFILE || 'production').toLowerCase();
  if (!['production', 'qa'].includes(profile)) {
    throw new Error(`INVALID_TAVORA_BUILD_PROFILE: ${profile}`);
  }
  const isProd = profile === 'production';
  if (isProd) {
    if (process.env.EXPO_PUBLIC_STANDALONE_QA === '1' || process.env.TAVORA_QA_AUTO_CASH === '1') {
      throw new Error('QA_FLAGS_FORBIDDEN_IN_PRODUCTION_MOBILE');
    }
    const hubUrl = process.env.EXPO_PUBLIC_HUB_URL || '';
    if (hubUrl && !hubUrl.startsWith('https://')) {
      throw new Error('CLEARTEXT_HUB_URL_FORBIDDEN_IN_PRODUCTION');
    }
  }
  const pkg = isProd ? 'id.tavora.pos' : 'id.tavora.pos.qa';
  const pinSha256Base64 = process.env.EXPO_PUBLIC_HUB_CERT_PIN_SHA256 || '';
  const hubHost = process.env.EXPO_PUBLIC_HUB_HOST || '';

  return {
    expo: {
      name: isProd ? 'TAVORA POS' : 'TAVORA POS QA',
      slug: isProd ? 'tavora-pos' : 'tavora-pos-qa',
      scheme: isProd ? 'tavorapos' : 'tavoraposqa',
      version: '1.0.0-rc.1',
      orientation: 'default',
      platforms: ['android', 'ios'],
      android: {
        package: pkg,
        allowBackup: false,
        usesCleartextTraffic: !isProd,
      },
      ios: {
        bundleIdentifier: pkg,
      },
      extra: {
        buildProfile: profile,
        isProduction: isProd,
        hubUrl: process.env.EXPO_PUBLIC_HUB_URL || '',
        hubCertPinSha256: pinSha256Base64,
      },
      plugins: [
        'expo-router',
        'expo-secure-store',
        ['./plugins/with-native-tls-pinning.cjs', { isProd, hubHost, pinSha256Base64 }],
      ],
    },
  };
};
