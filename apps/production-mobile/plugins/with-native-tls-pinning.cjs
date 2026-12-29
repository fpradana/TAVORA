// Expo Config Plugin: writes Android res/xml/network_security_config.xml with native TLS pin-set & allowBackup=false.
const fs = require('node:fs');
const path = require('node:path');

function buildNetworkSecurityConfigXml({ isProd, hubHost, pinSha256Base64 }) {
  const cleartext = isProd ? 'false' : 'true';
  const pinSection = hubHost && pinSha256Base64
    ? `  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">${hubHost}</domain>
    <pin-set expiration="2028-01-01">
      <pin digest="SHA-256">${pinSha256Base64}</pin>
    </pin-set>
  </domain-config>\n`
    : '';
  return `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${cleartext}">
    <trust-anchors>
      <certificates src="system" />
    </trust-anchors>
  </base-config>
${pinSection}</network-security-config>
`;
}

function withNativeTlsPinning(config, options = {}) {
  let withAndroidManifest, withDangerousMod;
  try {
    ({ withAndroidManifest, withDangerousMod } = require('@expo/config-plugins'));
  } catch {
    return config;
  }
  config = withDangerousMod(config, ['android', async cfg => {
    const xmlDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(xmlDir, { recursive: true });
    fs.writeFileSync(path.join(xmlDir, 'network_security_config.xml'), buildNetworkSecurityConfigXml(options), 'utf8');
    return cfg;
  }]);
  config = withAndroidManifest(config, cfg => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$['android:allowBackup'] = 'false';
      app.$['android:usesCleartextTraffic'] = options.isProd ? 'false' : 'true';
      app.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    }
    return cfg;
  });
  return config;
}

module.exports = withNativeTlsPinning;
module.exports.buildNetworkSecurityConfigXml = buildNetworkSecurityConfigXml;
