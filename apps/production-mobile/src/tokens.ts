// Authoritative RC114 TAVORA design tokens shared by Production Mobile.
// Extracted from rc114/app/apps/mobile/src/design-system.tsx without modifying frozen rc114/.
export const webTokens = {
  customer: {
    canvas: '#F8F7F3',
    surface: '#FFFFFF',
    surfaceSoft: '#F4F3EE',
    heroBg: '#233D32',
    heroEyebrow: '#F2D2A5',
    heroDot: '#FFB096',
    heroSub: '#E0E8DF',
    brandMark: '#234637',
    primary: '#294A39',
    accent: '#B74330',
    accentSoft: '#F9E5DD',
    ink: '#202D27',
    muted: '#58645C',
    line: '#E0E4DA',
    pickedBorder: '#709676',
    pickedBg: '#EAF1E8',
    foodStage: '#F1EEE5',
    drinkStage: '#EAF0E5',
    snackStage: '#F5E9DC',
  },
  ops: {
    canvas: '#F5F6F4',
    surface: '#FFFFFF',
    surfaceSoft: '#F5F5F1',
    barBg: '#202829',
    barBorder: '#374244',
    brandDot: '#E77357',
    darkKpi: '#243B34',
    darkKpiSub: '#DCE9E0',
    accent: '#B93E29',
    accentSoft: '#FCEAE3',
    primary: '#244737',
    ink: '#232A2B',
    muted: '#62696B',
    line: '#E2E5E5',
    floorAreaBg: '#F3F5F1',
    tableFreeBg: '#E6E9DF',
    tableFreeBorder: '#CBD0C1',
    tableFreeDot: '#668A6E',
    tableOpenBg: '#F6D7CB',
    tableOpenBorder: '#D6A092',
    tableOpenDot: '#B7442E',
    tableWaitBg: '#F7E5C8',
    tableWaitBorder: '#DFC190',
    tableWaitDot: '#B47C28',
    checkoutTotalBg: '#282B26',
    changeBg: '#EAF1E8',
    changeInk: '#2B5637',
  },
  kds: {
    canvas: '#182325',
    topSurface: '#263537',
    topBorder: '#405354',
    laneQueuedBg: '#253335',
    laneQueuedBorder: '#425356',
    lanePrepBg: '#302E28',
    lanePrepBorder: '#6D634B',
    countQueuedBg: '#4B6061',
    countPrepBg: '#73613E',
    ticketPaper: '#FDFDF9',
    ticketInk: '#1C2C2B',
    ticketQueuedBar: '#678F8C',
    ticketPrepBar: '#D2A34A',
    ticketItemsBg: '#EEF1E9',
    btnStart: '#254B43',
    btnReady: '#6C4C18',
    text: '#EDF2EF',
    muted: '#B4C5C3',
  },
  owner: {
    canvas: '#F5F5F1',
    surface: '#FFFFFF',
    surfaceSoft: '#F6F7F4',
    heroBg: '#203D35',
    heroSub: '#DCE9E0',
    barFill: '#244737',
    barTrack: '#E6EAE6',
    ink: '#202D27',
    muted: '#58645C',
    line: '#E2E5E5',
  },
} as const;

export const tokens = {
  canvas: webTokens.ops.canvas,
  surface: webTokens.ops.surface,
  barBg: webTokens.ops.barBg,
  primary: webTokens.ops.darkKpi,
  accent: webTokens.ops.accent,
  ink: webTokens.ops.ink,
  muted: webTokens.ops.muted,
  line: webTokens.ops.line,
  kdsBg: webTokens.kds.canvas,
  kdsPaper: webTokens.kds.ticketPaper,
  kdsBar: webTokens.kds.ticketQueuedBar,
  ownerHero: webTokens.owner.heroBg,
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

export function parseIdrInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : 0;
}
