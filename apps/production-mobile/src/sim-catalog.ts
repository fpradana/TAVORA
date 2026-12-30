// Seeded synthetic restaurant catalog and exact integer IDR financial rules for TAVORA Product Experience Alpha.
// Standalone QA simulation only; never used as production authority.

export type SimRole = 'customer' | 'waiter' | 'kitchen' | 'cashier' | 'manager' | 'owner';

export const SIM_ROLES: readonly SimRole[] = ['customer', 'waiter', 'kitchen', 'cashier', 'manager', 'owner'];

export const SIM_ROLE_META: Record<SimRole, { label: string; short: string; subtitle: string }> = {
  customer: { label: 'Pelanggan', short: 'Pelanggan', subtitle: 'Pesan mandiri dari meja' },
  waiter: { label: 'Pelayan', short: 'Pelayan', subtitle: 'Meja, konfirmasi & antar pesanan' },
  kitchen: { label: 'Dapur', short: 'Dapur', subtitle: 'Antrean tiket & status masak' },
  cashier: { label: 'Kasir', short: 'Kasir', subtitle: 'Shift, POS, pembayaran & struk' },
  manager: { label: 'Manajer', short: 'Manajer', subtitle: 'Operasional harian & persetujuan' },
  owner: { label: 'Pemilik', short: 'Pemilik', subtitle: 'Pendapatan, tren & rekonsiliasi' },
};

export interface SimCategory {
  id: string;
  name: string;
}

export interface SimVariant {
  id: string;
  name: string;
  price: number;
}

export interface SimModifierOption {
  id: string;
  name: string;
  price: number;
}

export interface SimModifierGroup {
  id: string;
  name: string;
  min: number;
  max: number;
  options: SimModifierOption[];
  defaultOptionIds?: string[];
}

export interface SimMenuItem {
  id: string;
  image?: { uri: string; headers: Record<string,string> };
  sku: string;
  name: string;
  categoryId: string;
  price: number;
  description: string;
  prepMinutes: number;
  badge?: string;
  accentBg: string;
  accentFg: string;
  monogram: string;
  variants: SimVariant[];
  modifierGroups: SimModifierGroup[];
}

export interface SimTable {
  id: string;
  name: string;
  areaName: string;
  capacity: number;
  qrCode: string;
}

export interface SimRestaurantInfo {
  name: string;
  branch: string;
  address: string;
  serviceBps: number;
  taxBps: number;
  largeOpeningWarningIdr: number;
}

export const SIM_RESTAURANT: SimRestaurantInfo = {
  name: 'TAVORA Bistro',
  branch: 'Kemang · QA Mandiri',
  address: 'Jl. Kemang Raya No. 18, Jakarta Selatan (Data Sintetis)',
  // QA-ONLY synthetic rates, not a production or regulatory policy. Orders snapshot their own bps.
  serviceBps: 500, // 5%
  taxBps: 1000, // 10% PB1 on (net + service), matching @tavora/poc-core
  largeOpeningWarningIdr: 50_000_000,
};

export const SIM_CATEGORIES: readonly SimCategory[] = [
  { id: 'food', name: 'Makanan' },
  { id: 'drink', name: 'Minuman' },
  { id: 'snack', name: 'Camilan' },
];

export const SIM_MENU: readonly SimMenuItem[] = [
  {
    id: 'rice',
    sku: 'NSG01',
    name: 'Nasi Goreng',
    categoryId: 'food',
    price: 35000,
    description: 'Nasi goreng bumbu rempah rumahan dengan acar segar dan kerupuk udang.',
    prepMinutes: 10,
    badge: 'Favorit',
    accentBg: '#F4E4D4',
    accentFg: '#8C3B19',
    monogram: 'NG',
    variants: [
      { id: 'rice-reg', name: 'Reguler', price: 35000 },
      { id: 'rice-jumbo', name: 'Porsi Jumbo', price: 45000 },
    ],
    modifierGroups: [
      {
        id: 'extras',
        name: 'Tambahan',
        min: 0,
        max: 2,
        options: [
          { id: 'egg', name: 'Telur Mata Sapi', price: 5000 },
          { id: 'sate-extra', name: 'Sate 2 Tusuk', price: 12000 },
        ],
      },
      {
        id: 'spice',
        name: 'Level Pedas',
        min: 0,
        max: 1,
        options: [
          { id: 'spice-mild', name: 'Tidak Pedas', price: 0 },
          { id: 'spice-med', name: 'Pedas Sedang', price: 0 },
          { id: 'spice-hot', name: 'Extra Pedas', price: 0 },
        ],
      },
    ],
  },
  {
    id: 'satay',
    sku: 'STE01',
    name: 'Sate Ayam',
    categoryId: 'food',
    price: 42000,
    description: '10 tusuk sate ayam bakar arang dengan bumbu kacang halus dan bawang merah.',
    prepMinutes: 14,
    badge: 'Andalan',
    accentBg: '#F1DFD0',
    accentFg: '#7A3516',
    monogram: 'SA',
    variants: [],
    modifierGroups: [
      {
        id: 'satay-side',
        name: 'Pelengkap',
        min: 0,
        max: 1,
        options: [
          { id: 'lontong', name: 'Lontong', price: 6000 },
          { id: 'nasi-putih', name: 'Nasi Putih', price: 7000 },
        ],
      },
    ],
  },
  {
    id: 'geprek',
    sku: 'GPK01',
    name: 'Ayam Geprek',
    categoryId: 'food',
    price: 38000,
    description: 'Ayam goreng renyah digeprek sambal bawang segar, lalapan, dan nasi hangat.',
    prepMinutes: 12,
    accentBg: '#F6DFDA',
    accentFg: '#992E24',
    monogram: 'AG',
    variants: [],
    modifierGroups: [
      {
        id: 'geprek-sambal',
        name: 'Pilihan Sambal',
        min: 0,
        max: 1,
        options: [
          { id: 'sambal-bawang', name: 'Sambal Bawang', price: 0 },
          { id: 'sambal-matah', name: 'Sambal Matah', price: 3000 },
        ],
      },
    ],
  },
  {
    id: 'noodles',
    sku: 'MIE01',
    name: 'Mie Goreng',
    categoryId: 'food',
    price: 32000,
    description: 'Mie telur tumis kecap manis, sawi hijau, bakso ayam, dan bawang goreng.',
    prepMinutes: 9,
    accentBg: '#F3E7CC',
    accentFg: '#7D5411',
    monogram: 'MG',
    variants: [],
    modifierGroups: [
      {
        id: 'extras',
        name: 'Tambahan',
        min: 0,
        max: 1,
        options: [{ id: 'egg', name: 'Telur Mata Sapi', price: 5000 }],
      },
    ],
  },
  {
    id: 'omelette',
    sku: 'TLR01',
    name: 'Telur Dadar',
    categoryId: 'food',
    price: 12000,
    description: 'Telur dadar renyah daun bawang dan cabai iris tipis.',
    prepMinutes: 5,
    accentBg: '#F6ECCF',
    accentFg: '#7C5A0D',
    monogram: 'TD',
    variants: [],
    modifierGroups: [],
  },
  {
    id: 'tea',
    sku: 'TEH01',
    name: 'Es Teh',
    categoryId: 'drink',
    price: 15000,
    description: 'Teh melati seduh segar disajikan dingin dengan es kristal.',
    prepMinutes: 3,
    badge: 'Segar',
    accentBg: '#DFECE3',
    accentFg: '#1D563B',
    monogram: 'ET',
    variants: [
      { id: 'tea-iced', name: 'Dingin', price: 15000 },
      { id: 'tea-hot', name: 'Hangat', price: 15000 },
    ],
    modifierGroups: [
      {
        id: 'sugar',
        name: 'Tingkat Gula',
        min: 0,
        max: 1,
        options: [
          { id: 'sugar-normal', name: 'Gula Normal', price: 0 },
          { id: 'sugar-less', name: 'Sedikit Gula', price: 0 },
          { id: 'sugar-zero', name: 'Tawar', price: 0 },
        ],
      },
    ],
  },
  {
    id: 'coffee',
    sku: 'KOP01',
    name: 'Es Kopi Susu',
    categoryId: 'drink',
    price: 24000,
    description: 'Espresso house blend dengan susu segar dan gula aren organik.',
    prepMinutes: 4,
    badge: 'Favorit',
    accentBg: '#EAE0D6',
    accentFg: '#593A23',
    monogram: 'KS',
    variants: [
      { id: 'coffee-reg', name: 'Reguler', price: 24000 },
      { id: 'coffee-large', name: 'Large', price: 29000 },
    ],
    modifierGroups: [
      {
        id: 'coffee-extra',
        name: 'Tambahan',
        min: 0,
        max: 2,
        options: [
          { id: 'extra-shot', name: 'Extra Shot Espresso', price: 6000 },
          { id: 'oat-milk', name: 'Ganti Oat Milk', price: 8000 },
        ],
      },
    ],
  },
  {
    id: 'orange',
    sku: 'JER01',
    name: 'Es Jeruk',
    categoryId: 'drink',
    price: 18000,
    description: 'Perasan jeruk Medan segar tanpa sirup tambahan.',
    prepMinutes: 3,
    accentBg: '#F9E8CF',
    accentFg: '#9D520A',
    monogram: 'EJ',
    variants: [],
    modifierGroups: [],
  },
  {
    id: 'mineral',
    sku: 'AIR01',
    name: 'Air Mineral',
    categoryId: 'drink',
    price: 8000,
    description: 'Air mineral botol 330 ml dingin atau suhu ruang.',
    prepMinutes: 1,
    accentBg: '#DDEAF0',
    accentFg: '#1B556B',
    monogram: 'AM',
    variants: [],
    modifierGroups: [],
  },
  {
    id: 'banana',
    sku: 'PSG01',
    name: 'Pisang Goreng',
    categoryId: 'snack',
    price: 18000,
    description: 'Pisang kepok goreng krispi dengan taburan gula palem.',
    prepMinutes: 7,
    accentBg: '#F5E8C8',
    accentFg: '#825512',
    monogram: 'PG',
    variants: [],
    modifierGroups: [
      {
        id: 'banana-top',
        name: 'Topping',
        min: 0,
        max: 1,
        options: [
          { id: 'cheese-choco', name: 'Keju & Cokelat', price: 5000 },
          { id: 'palm-sugar', name: 'Gula Aren', price: 0 },
        ],
      },
    ],
  },
];

export const SIM_TABLES: readonly SimTable[] = [
  { id: 't1', name: 'Meja 01', areaName: 'Ruang Utama', capacity: 2, qrCode: 'TVR-MEJA-01' },
  { id: 't2', name: 'Meja 02', areaName: 'Ruang Utama', capacity: 4, qrCode: 'TVR-MEJA-02' },
  { id: 't3', name: 'Meja 03', areaName: 'Ruang Utama', capacity: 6, qrCode: 'TVR-MEJA-03' },
  { id: 't4', name: 'Meja 04', areaName: 'Ruang Utama', capacity: 4, qrCode: 'TVR-MEJA-04' },
  { id: 't5', name: 'Meja 05', areaName: 'Teras', capacity: 2, qrCode: 'TVR-MEJA-05' },
  { id: 't6', name: 'Meja 06', areaName: 'Teras', capacity: 4, qrCode: 'TVR-MEJA-06' },
];

export interface CartSelectionInput {
  itemId: string;
  qty: number;
  variantId?: string | null;
  optionIds?: string[];
  note?: string;
}

export interface PricedLine {
  itemId: string;
  sku: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  optionIds: string[];
  optionNames: string[];
  qty: number;
  unitPrice: number;
  modifierPrice: number;
  lineTotal: number;
  note: string;
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  net: number;
  serviceBps: number;
  service: number;
  taxBps: number;
  tax: number;
  total: number;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.trunc(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp${abs}`;
}

export function parseCashAmount(raw: string, total: number): { ok: true; value: number } | { ok: false; error: string } {
  if (!Number.isSafeInteger(total) || total < 0 || total > 1e12) {
    return { ok: false, error: 'Tagihan tidak valid.' };
  }
  const cleaned = raw.trim();
  if (!cleaned) return { ok: false, error: 'Uang diterima wajib diisi.' };
  if (!/^\d+$/.test(cleaned) || !Number.isSafeInteger(Number(cleaned)) || Number(cleaned) > 1e12) {
    return { ok: false, error: 'Masukkan nominal rupiah bulat yang valid.' };
  }
  const value = Number(cleaned);
  if (value < total) {
    return { ok: false, error: `Uang diterima kurang ${formatRupiah(total - value)}.` };
  }
  return { ok: true, value };
}

export function quickCashDenominations(total: number): number[] {
  if (total <= 0) return [0];
  const candidates = new Set<number>([total]);
  const roundUp = (step: number) => Math.ceil(total / step) * step;
  for (const step of [10000, 20000, 50000, 100000]) {
    const rounded = roundUp(step);
    if (rounded >= total) candidates.add(rounded);
  }
  for (const bill of [50000, 100000, 200000, 500000]) {
    if (bill >= total) candidates.add(bill);
  }
  return Array.from(candidates)
    .sort((a, b) => a - b)
    .slice(0, 4);
}

// Exact BigInt half-up rounding matching @tavora/poc-core/core.js:calculate().
function bigIntInt(v: number, max = 1e12): bigint {
  if (!Number.isSafeInteger(v) || v < 0 || v > max) throw Error('INVALID_INTEGER_AMOUNT');
  return BigInt(v);
}

function roundedDiv(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / 2n) / denominator;
}

function safeNum(v: bigint): number {
  if (v < 0n || v > BigInt(1e12)) throw Error('AMOUNT_OUT_OF_RANGE');
  return Number(v);
}

export function priceSelection(input: CartSelectionInput): PricedLine {
  const item = SIM_MENU.find(m => m.id === input.itemId);
  if (!item) throw Error(`ITEM_UNAVAILABLE:${input.itemId}`);
  if (!Number.isSafeInteger(input.qty) || input.qty < 1 || input.qty > 10000) {
    throw Error('INVALID_QTY');
  }
  let variant: SimVariant | null = null;
  if (input.variantId) {
    variant = item.variants.find(v => v.id === input.variantId) ?? null;
    if (!variant) throw Error(`INVALID_VARIANT:${input.variantId}`);
  }
  const optIds = Array.isArray(input.optionIds) ? input.optionIds : [];
  if (optIds.length > 20 || new Set(optIds).size !== optIds.length) {
    throw Error('INVALID_OPTIONS');
  }
  const allOptions = item.modifierGroups.flatMap(g => g.options.map(o => ({ ...o, groupId: g.id })));
  let modifierPrice = 0;
  const optionNames: string[] = [];
  for (const oid of optIds) {
    const found = allOptions.find(o => o.id === oid);
    if (!found) throw Error(`INVALID_OPTION:${oid}`);
    modifierPrice += found.price;
    optionNames.push(found.name);
  }
  for (const group of item.modifierGroups) {
    const count = optIds.filter(oid => group.options.some(o => o.id === oid)).length;
    if (count < group.min || count > group.max) throw Error(`MODIFIER_LIMIT:${group.id}`);
  }
  const unitPrice = variant ? variant.price : item.price;
  const lineTotal = safeNum(BigInt(input.qty) * (BigInt(unitPrice) + BigInt(modifierPrice)));
  const note = (input.note ?? '').trim().slice(0, 140);
  return {
    itemId: item.id,
    sku: item.sku,
    name: item.name,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    optionIds: [...optIds],
    optionNames,
    qty: input.qty,
    unitPrice,
    modifierPrice,
    lineTotal,
    note,
  };
}

export function calculateOrderTotals(
  lines: readonly PricedLine[],
  discount = 0,
  serviceBps = SIM_RESTAURANT.serviceBps,
  taxBps = SIM_RESTAURANT.taxBps,
): OrderTotals {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 100) {
    throw Error('INVALID_LINES');
  }
  let gross = 0n;
  for (const line of lines) {
    const q = bigIntInt(line.qty, 10000);
    if (q <= 0n) throw Error('INVALID_QTY');
    gross += q * (bigIntInt(line.unitPrice) + bigIntInt(line.modifierPrice));
  }
  safeNum(gross);
  const disc = bigIntInt(discount);
  if (disc > gross) throw Error('DISCOUNT_EXCEEDS_GROSS');
  const net = gross - disc;
  const service = roundedDiv(net * bigIntInt(serviceBps, 10000), 10000n);
  const tax = roundedDiv((net + service) * bigIntInt(taxBps, 10000), 10000n);
  const total = net + service + tax;
  return {
    subtotal: safeNum(gross),
    discount: safeNum(disc),
    net: safeNum(net),
    serviceBps,
    service: safeNum(service),
    taxBps,
    tax: safeNum(tax),
    total: safeNum(total),
  };
}
