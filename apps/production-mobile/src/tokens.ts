// Authoritative RC114 TAVORA design tokens shared by Production Mobile.
export const tokens = {
  canvas: '#F5F6F4',
  surface: '#FFFFFF',
  barBg: '#202829',
  primary: '#243B34',
  accent: '#B93E29',
  ink: '#232A2B',
  muted: '#62696B',
  line: '#E2E5E5',
  kdsBg: '#182325',
  kdsPaper: '#FDFDF9',
  kdsBar: '#678F8C',
  ownerHero: '#203D35',
  dangerBg: '#FFF1EF',
  dangerInk: '#8B2929',
  successBg: '#E8F2E9',
  successInk: '#23573B',
} as const;

export function formatIdr(amount: number): string {
  if (!Number.isSafeInteger(amount)) throw new Error('INVALID_IDR_INTEGER');
  const sign = amount < 0 ? '-' : '';
  return `${sign}Rp${String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}
