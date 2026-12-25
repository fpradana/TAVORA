// Bundled acceptance variants: synthetic loopback only, never production.
const base = require('./app.json').expo;
module.exports = ({config}) => {
  const mode = process.env.TAVORA_ACCEPTANCE_BUILD;
  const prod = [process.env.APP_ENV, process.env.TAVORA_ENV, process.env.EAS_BUILD_PROFILE].some(v => typeof v === 'string' && v.toLowerCase() === 'production');
  const standaloneFlag = process.env.EXPO_PUBLIC_STANDALONE_QA === '1';
  if (prod) {
    if (standaloneFlag) throw Error('LAB_FLAGS_FORBIDDEN_IN_PRODUCTION');
    if (mode && mode !== '0') throw Error('ACCEPTANCE_BUILD_FORBIDDEN_IN_PRODUCTION');
    if (process.env.EXPO_PUBLIC_UNIFIED_LAB === '1' || process.env.EXPO_PUBLIC_OFFLINE_LAB === '1' || process.env.EXPO_PUBLIC_KITCHEN_LAB === '1') throw Error('LAB_FLAGS_FORBIDDEN_IN_PRODUCTION');
    if (process.env.EXPO_PUBLIC_AUTH_API_URL && !/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?\/?$/.test(process.env.EXPO_PUBLIC_AUTH_API_URL)) throw Error('CLEARTEXT_API_URL_FORBIDDEN_IN_PRODUCTION');
  }
  if (mode === 'standalone') {
    const off = v => !v || v === '0';
    if (!standaloneFlag || process.env.EXPO_PUBLIC_AUTH_API_URL || !off(process.env.EXPO_PUBLIC_UNIFIED_LAB) || !off(process.env.EXPO_PUBLIC_OFFLINE_LAB) || !off(process.env.EXPO_PUBLIC_KITCHEN_LAB)) throw Error('STANDALONE_QA_REQUIRES_ISOLATED_PROFILE');
    const id = 'id.tavora.standaloneqa', slug = 'tavora-standalone-qa';
    return {...base,...config,name:'TAVORA QA Mandiri',slug,scheme:slug,android:{...base.android,...config.android,package:id,allowBackup:false},ios:{...base.ios,...config.ios,bundleIdentifier:id},extra:{...config.extra,tavoraStandaloneQA:true}};
  }
  if (standaloneFlag) throw Error('STANDALONE_QA_FLAG_OUTSIDE_PROFILE');
  if (!mode || mode === '0') {
    const hasAcceptancePlugin = Array.isArray(config?.plugins) && config.plugins.some(p => String(Array.isArray(p) ? p[0] : p).includes('acceptance-android'));
    const hasQaPackage = /^id\.tavora\.(offline|shared|standalone)qa$/.test(config?.android?.package ?? '') || /^id\.tavora\.(offline|shared|standalone)qa$/.test(config?.ios?.bundleIdentifier ?? '');
    if (config?.extra?.tavoraStandaloneQA || config?.extra?.tavoraAcceptance || config?.extra?.tavoraAcceptanceKind || hasAcceptancePlugin || config?.android?.usesCleartextTraffic === true || Boolean(config?.android?.networkSecurityConfig) || hasQaPackage) {
      throw Error('NON_ACCEPTANCE_QA_CONFIG_FORBIDDEN');
    }
    return config;
  }
  if (!['1','shared'].includes(mode)) throw Error('ACCEPTANCE_BUILD_UNKNOWN_PROFILE');
  const shared = mode === 'shared';
  if (process.env.EXPO_PUBLIC_AUTH_API_URL !== 'http://127.0.0.1:4310' || process.env.EXPO_PUBLIC_UNIFIED_LAB !== '1' || process.env.EXPO_PUBLIC_OFFLINE_LAB !== (shared?'0':'1') || process.env.EXPO_PUBLIC_KITCHEN_LAB !== '0') throw Error('ACCEPTANCE_BUILD_REQUIRES_FIXED_LOOPBACK_PROFILE');
  const kind=shared?'shared':'offline', name=shared?'TAVORA Shared QA':'TAVORA Offline QA', id='id.tavora.'+kind+'qa', slug='tavora-'+kind+'-qa';
  return {...base,...config,name,slug,scheme:slug,android:{...base.android,...config.android,package:id},ios:{...base.ios,...config.ios,bundleIdentifier:id},extra:{...config.extra,tavoraAcceptance:true,tavoraAcceptanceKind:kind},plugins:[...base.plugins,'./plugins/acceptance-android.cjs']};
};
