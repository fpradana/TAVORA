import Constants from 'expo-constants';
// Third, separate release package: no backend. Never combined with lab or production flags.
export function standaloneProfile():boolean {
  const config=Constants.expoConfig;
  return process.env.EXPO_PUBLIC_STANDALONE_QA==='1' && config?.extra?.tavoraStandaloneQA===true && config?.android?.package==='id.tavora.standaloneqa';
}
