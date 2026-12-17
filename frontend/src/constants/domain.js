export const MENU_CATEGORIES = ['Makanan', 'Paket', 'Minuman', 'Tambahan'];
export const MENU_CATEGORY_FILTERS = ['Semua', ...MENU_CATEGORIES];

export const ORDER_STATUS_OPTIONS = ['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];
export const ORDER_STATUS_FILTERS = ['Semua', ...ORDER_STATUS_OPTIONS];

// Paket tetap memakai stok ayam; Makanan memakai stok ayam bila nama menyebut ayam/chicken.
export const CHICKEN_MENU_CATEGORIES = ['Makanan', 'Paket'];

export const CHICKEN_PARTS = [
  { value: 'dada', label: 'Dada', stockField: 'stokDada' },
  { value: 'pahaBawah', label: 'Paha bawah', stockField: 'stokPahaBawah' },
  { value: 'sayap', label: 'Sayap', stockField: 'stokSayap' },
  { value: 'pahaAtas', label: 'Paha atas', stockField: 'stokPahaAtas' },
];

export const CHICKEN_STOCK_FIELDS = CHICKEN_PARTS.map((part) => part.stockField);

// Pilihan kustomisasi pesanan untuk menu ayam (selain bagian ayam).
export const ORDER_CUSTOMIZATION_GROUPS = [
  {
    key: 'timun',
    title: 'Pakai timun?',
    options: [
      { value: 'ya', label: 'Ya, pakai timun' },
      { value: 'tidak', label: 'Tidak pakai timun' },
    ],
  },
  {
    key: 'jenisNasi',
    title: 'Pilih jenis nasi',
    options: [
      { value: 'putih', label: 'Nasi putih biasa' },
      { value: 'daun-jeruk', label: 'Nasi daun jeruk' },
    ],
  },
];

export const DEFAULT_CUSTOMIZATION = {
  timun: 'ya',
  jenisNasi: 'putih',
  chickenPart: 'dada',
};
