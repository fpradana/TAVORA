// Bundled acceptance variants: synthetic loopback only, never production.
const base = require('./app.json').expo;
module.exports = ({config}) => {
  const mode = process.env.TAVORA_ACCEPTANCE_BUILD;
  if (!mode || mode === '0') return config;
  if (!['1','shared'].includes(mode)) throw Error('ACCEPTANCE_BUILD_UNKNOWN_PROFILE');
  const shared = mode === 'shared';
  if (process.env.EXPO_PUBLIC_AUTH_API_URL !== 'http://127.0.0.1:4310' || process.env.EXPO_PUBLIC_UNIFIED_LAB !== '1' || process.env.EXPO_PUBLIC_OFFLINE_LAB !== (shared?'0':'1') || process.env.EXPO_PUBLIC_KITCHEN_LAB !== '0') throw Error('ACCEPTANCE_BUILD_REQUIRES_FIXED_LOOPBACK_PROFILE');
  const kind=shared?'shared':'offline', name=shared?'TAVORA Shared QA':'TAVORA Offline QA', id='id.tavora.'+kind+'qa', slug='tavora-'+kind+'-qa';
  return {...base,...config,name,slug,scheme:slug,android:{...base.android,...config.android,package:id},ios:{...base.ios,...config.ios,bundleIdentifier:id},extra:{...config.extra,tavoraAcceptance:true,tavoraAcceptanceKind:kind},plugins:[...base.plugins,'./plugins/acceptance-android.cjs']};
};
