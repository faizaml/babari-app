export const BUSINESS_TYPE_GROUPS = [
  {
    groupLabel: 'Toko Retail / Siap Jual (Tanpa Dapur)',
    mode: 'retail',
    options: [
      { value: 'Toko Kelontong & Sembako', defaultMargin: 10, defaultDeadstock: 30 },
      { value: 'Minimarket / Warung Modern', defaultMargin: 12, defaultDeadstock: 30 },
      { value: 'Toko Buah & Fresh', defaultMargin: 18, defaultDeadstock: 7 },
      { value: 'Toko Retail / UMKM Lainnya', defaultMargin: 15, defaultDeadstock: 30 },
    ],
  },
  {
    groupLabel: 'Kafe & Kuliner F&B (Dengan Antrean Dapur)',
    mode: 'fnb',
    options: [
      { value: 'Kopi & Minuman', defaultMargin: 15, defaultDeadstock: 20 },
      { value: 'Resto / Warung Makan', defaultMargin: 20, defaultDeadstock: 14 },
      { value: 'Bakery & Kue', defaultMargin: 22, defaultDeadstock: 7 },
      { value: 'Snack & Gorengan', defaultMargin: 18, defaultDeadstock: 14 },
    ],
  },
];

export const ALL_BUSINESS_TYPES = BUSINESS_TYPE_GROUPS.flatMap((g) => g.options);

const RETAIL_KEYWORDS = [
  'kelontong',
  'sembako',
  'minimarket',
  'warung modern',
  'toko buah',
  'fresh',
  'retail',
  'mart',
  'umkm lainnya',
];

export function isRetailBusiness(businessType) {
  const lower = String(businessType || '').toLowerCase();
  return RETAIL_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getBusinessDefaults(businessType) {
  const found = ALL_BUSINESS_TYPES.find((opt) => opt.value === businessType);
  if (found) {
    return {
      min_margin_pct: found.defaultMargin,
      deadstock_days: found.defaultDeadstock,
    };
  }
  return isRetailBusiness(businessType)
    ? { min_margin_pct: 10, deadstock_days: 30 }
    : { min_margin_pct: 15, deadstock_days: 20 };
}

export function getBusinessMeta(businessType) {
  const retail = isRetailBusiness(businessType);
  return {
    isRetail: retail,
    modeBadge: retail
      ? 'Mode Retail • Tanpa Dapur (langsung selesai saat dibayar)'
      : 'Mode F&B • Dengan Antrean Dapur (Menunggu → Dimasak → Siap)',
    navStoreLabel: retail ? 'Kasir & Barang' : 'Kasir & Menu',
    itemNoun: retail ? 'Barang' : 'Menu',
    itemNounLower: retail ? 'barang' : 'menu',
    catalogTabLabel: retail ? 'Katalog & Stok Barang' : 'Katalog & Admin Menu',
    thirdTabLabel: retail ? 'Riwayat Transaksi' : 'Antrean Dapur',
    searchPlaceholder: retail ? 'Cari barang atau kode SKU...' : 'Cari menu atau kode SKU...',
    notesPlaceholder: retail
      ? 'Catatan transaksi (opsional, mis. kantong plastik / antar)'
      : 'Catatan dapur (opsional, mis. less sugar)',
    headerSubtitle: retail
      ? 'Kelola stok barang, terima pembayaran (potong stok otomatis), dan pantau riwayat transaksi real-time'
      : 'Kelola menu, terima pembayaran (potong stok otomatis), dan pantau antrean dapur real-time',
  };
}
