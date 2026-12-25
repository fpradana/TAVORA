const fs = require('node:fs');
const path = require('node:path');
const {withAndroidManifest, withDangerousMod, AndroidConfig} = require('expo/config-plugins');
const NETWORK_SECURITY_XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">127.0.0.1</domain>
    <domain includeSubdomains="false">localhost</domain>
  </domain-config>
</network-security-config>
`;
module.exports = config => {
  const prod = [process.env.APP_ENV, process.env.TAVORA_ENV, process.env.EAS_BUILD_PROFILE].some(v => typeof v === 'string' && v.toLowerCase() === 'production');
  if (prod) throw Error('ACCEPTANCE_PLUGIN_FORBIDDEN_IN_PRODUCTION');
  const kind = config.extra?.tavoraAcceptanceKind;
  if (!['offline','shared'].includes(kind) || config.android?.package !== 'id.tavora.'+kind+'qa' || config.extra?.tavoraAcceptance !== true || process.env.TAVORA_ACCEPTANCE_BUILD !== (kind === 'shared' ? 'shared' : '1') || process.env.EXPO_PUBLIC_AUTH_API_URL !== 'http://127.0.0.1:4310') throw Error('ACCEPTANCE_PLUGIN_WRONG_PACKAGE');
  config = withDangerousMod(config, ['android', async cfg => {
    const xmlDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(xmlDir, {recursive: true});
    fs.writeFileSync(path.join(xmlDir, 'tavora_qa_network_security_config.xml'), NETWORK_SECURITY_XML, 'utf8');
    return cfg;
  }]);
  return withAndroidManifest(config, cfg => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    // Synthetic loopback lab only. Never include this plugin in production.
    delete app.$['android:usesCleartextTraffic'];
    app.$['android:networkSecurityConfig'] = '@xml/tavora_qa_network_security_config';
    app.$['android:allowBackup'] = 'false';
    return cfg;
  });
};
