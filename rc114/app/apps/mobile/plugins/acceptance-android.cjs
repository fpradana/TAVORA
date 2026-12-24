const {withAndroidManifest, AndroidConfig} = require('expo/config-plugins');
module.exports = config => {
  if (!['offline','shared'].includes(config.extra?.tavoraAcceptanceKind) || config.android?.package !== 'id.tavora.'+config.extra.tavoraAcceptanceKind+'qa' || config.extra?.tavoraAcceptance !== true) throw Error('ACCEPTANCE_PLUGIN_WRONG_PACKAGE');
  return withAndroidManifest(config, config => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    // Synthetic loopback lab only. Never include this plugin in production.
    app.$['android:usesCleartextTraffic'] = 'true';
    app.$['android:allowBackup'] = 'false';
    return config;
  });
};
