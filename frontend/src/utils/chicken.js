import {
  CHICKEN_MENU_CATEGORIES,
  CHICKEN_PARTS,
  CHICKEN_STOCK_FIELDS,
} from '../constants/domain.js';

export function isChickenMenu(menu) {
  return (
    menu?.category === 'Paket' ||
    (menu?.category === 'Makanan' &&
      /(?:ayam|chicken)/i.test(menu?.name || '') &&
      !/chicken\s+katsu/i.test(menu?.name || ''))
  );
}

export function isInventoryTrackedMenu(menu) {
  return CHICKEN_MENU_CATEGORIES.includes(menu?.category);
}

export function isGeneralStockMenu(menu) {
  return isInventoryTrackedMenu(menu) && !isChickenMenu(menu);
}

const DORI_NAME_RE = /\bdori\b/i;
const NON_DORI_FISH_RE =
  /\b(?:lele|nila|gurame|gurami|patin|tongkol|tuna|salmon|kakap|kembung|bandeng|mujair|mujahir|bawal|cakalang|tenggiri|kerapu|baronang|teri|belut)\b/i;

/** Mengidentifikasi menu ayam fillet yang memakai stok umum (contoh: chicken katsu). */
export function isChickenFilletMenu(menu) {
  return isGeneralStockMenu(menu) && /(?:ayam|chicken)/i.test(menu?.name || '');
}

/** Mendeteksi penyebutan jenis ikan selain ikan dori pada nama menu. */
export function hasDisallowedFishName(name) {
  const clean = String(name || '').trim();
  if (!clean) return false;
  if (NON_DORI_FISH_RE.test(clean)) return true;
  return /\bikan\b/i.test(clean) && !DORI_NAME_RE.test(clean);
}

/** Mengecek apakah menu merupakan menu ikan dori (satu-satunya ikan yang tersedia). */
export function isDoriFishMenu(menu) {
  return (
    isGeneralStockMenu(menu) &&
    DORI_NAME_RE.test(menu?.name || '') &&
    !NON_DORI_FISH_RE.test(menu?.name || '')
  );
}

export function getChickenPart(partValue) {
  return CHICKEN_PARTS.find((part) => part.value === partValue) || null;
}

export function getPartStock(menu, partValue) {
  const part = getChickenPart(partValue);
  if (!part) return 0;
  return Math.max(0, Number(menu?.[part.stockField]) || 0);
}

export function normalizeStockValue(value, label = 'Stok ayam') {
  const number = Number(value ?? 0);
  if (value === '' || value === null || !Number.isInteger(number) || number < 0) {
    throw new Error(`${label} harus berupa bilangan bulat minimal 0.`);
  }
  return number;
}

const LEGACY_MENU_DESCRIPTIONS = {
  'nasi ayam geprek original': {
    legacy: new Set(['ayam crispy digeprek sambal bawang pedas, nasi hangat, lalapan.']),
    description: 'Nasi hangat dengan ayam crispy digeprek sambal bawang pedas dan lalapan.',
  },
  'nasi ayam bakar madu': {
    legacy: new Set(['ayam ungkep dibakar bumbu madu kecap manis, sambal terasi.']),
    description: 'Nasi hangat dengan ayam ungkep bakar bumbu madu kecap manis dan sambal terasi.',
  },
  'nasi ayam goreng kremes': {
    legacy: new Set([
      'ayam goreng gurih dengan taburan kremesan renyah.',
      'potongan tersedia: dada, paha atas, paha bawah, sayap. ayam goreng + kremesan',
    ]),
    description: 'Nasi hangat dengan ayam goreng gurih dan taburan kremesan renyah.',
  },
  'nasi ayam goreng bawang putih': {
    legacy: new Set(['potongan tersedia: dada, paha atas, paha bawah, sayap. ayam goreng bumbu bawang putih']),
    description: 'Nasi hangat dengan ayam goreng bumbu bawang putih.',
  },
  'nasi ayam bakar kalasan': {
    legacy: new Set(['potongan tersedia: dada, paha atas, paha bawah, sayap. ayam bakar bumbu kalasan']),
    description: 'Nasi hangat dengan ayam bakar bumbu kalasan.',
  },
  'nasi chicken katsu': {
    legacy: new Set(['potongan tersedia: dada, paha atas, paha bawah, sayap. ayam katsu']),
    description: 'Nasi hangat dengan chicken katsu goreng tepung.',
  },
  'nasi ayam bumbu madura': {
    legacy: new Set(['potongan tersedia: dada, paha atas, paha bawah, sayap. ayam bumbu madura']),
    description: 'Nasi hangat dengan ayam bumbu Madura.',
  },
  'nasi dori katsu': {
    legacy: new Set(['ikan dori fillet (bukan ayam) - tidak memakai stok potongan ayam']),
    description: 'Nasi hangat dengan ikan dori fillet katsu (bukan ayam).',
  },
  'paket geprek komplit + es teh': {
    legacy: new Set(['nasi ayam geprek, tahu tempe goreng, dan es teh manis.']),
    description: 'Nasi Ayam Geprek, tempe goreng, dan Es Teh Manis.',
  },
  'es jeruk peras': {
    legacy: new Set(['perasan jeruk asli tanpa sirup buatan.']),
    description: 'Perasan jeruk asli dengan es batu tanpa sirup buatan.',
  },
  'tempe goreng (4 pcs)': {
    legacy: new Set(['lauk pendamping hangat dengan bumbu ketumbar.']),
    description: 'Tempe goreng hangat dengan bumbu ketumbar (4 pcs).',
  },
};

function stripTahuFromDescription(text) {
  return String(text || '')
    .replace(/\btahu\s*(?:&|dan)\s*/gi, '')
    .replace(/,?\s*(?:&|dan)\s*\btahu\b/gi, '')
    .replace(/\btahu\s*,\s*/gi, '')
    .replace(/\btahu\b\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .replace(/^[\s,]+/, '')
    .trim();
}

export function normalizeMenuName(name) {
  const cleaned = String(name || '')
    .replace(/\btahu\s*(?:&|dan)\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function normalizeMenuDescription(menu) {
  const rawDescription = String(menu?.description || '').trim();
  if (!rawDescription) return '';

  const nameKey = String(menu?.name || '').trim().toLowerCase();
  const normalizedRaw = rawDescription.replace(/\s+/g, ' ').toLowerCase();
  const mapped = LEGACY_MENU_DESCRIPTIONS[nameKey];
  if (mapped && mapped.legacy.has(normalizedRaw)) {
    return mapped.description;
  }

  let next = rawDescription;
  if (!isChickenMenu(menu)) {
    next = next.replace(/^potongan tersedia:[^.]*\.\s*/i, '');
  }
  return stripTahuFromDescription(next);
}

export function normalizeMenuStock(menu) {
  const normalized = { ...menu };
  normalized.stokUmum = Math.max(0, Number(menu?.stokUmum) || 0);
  for (const field of CHICKEN_STOCK_FIELDS) {
    normalized[field] = Math.max(0, Number(menu?.[field]) || 0);
  }
  return normalized;
}

/** Menormalkan stok, nama (tanpa tahu), dan keterangan bawaan menu agar selaras dengan namanya. */
export function normalizeMenuItem(menu) {
  const withStock = normalizeMenuStock(menu);
  const name = normalizeMenuName(withStock.name);
  const description = normalizeMenuDescription({ ...withStock, name });
  return {
    ...withStock,
    name,
    description,
  };
}

export function normalizeMenus(menus = []) {
  return (menus || [])
    .filter(Boolean)
    .map(normalizeMenuItem)
    .filter((menu) => !/\btahu\b/i.test(menu.name || ''));
}

// Jumlah porsi di keranjang untuk satu menu dan satu bagian ayam.
export function getCartPartQty(cartItems = [], menuId, partValue) {
  return cartItems.reduce((sum, item) => {
    if (item.menuId === menuId && item.options?.chickenPart === partValue) {
      return sum + item.qty;
    }
    return sum;
  }, 0);
}

export function getRemainingPartStock(menu, partValue, cartItems = []) {
  return Math.max(0, getPartStock(menu, partValue) - getCartPartQty(cartItems, menu?.id, partValue));
}

export function getMenuRemainingStock(menu, cartItems = []) {
  return CHICKEN_PARTS.reduce(
    (sum, part) => sum + getRemainingPartStock(menu, part.value, cartItems),
    0
  );
}

export function getGeneralRemainingStock(menu, cartItems = []) {
  const inCart = cartItems.reduce(
    (sum, item) => sum + (String(item.menuId) === String(menu?.id) ? item.qty : 0),
    0
  );
  return Math.max(0, (Number(menu?.stokUmum) || 0) - inCart);
}

export function describeOrderOptions(options = {}) {
  if (!options) return '';
  const details = [];

  const part = getChickenPart(options.chickenPart);
  if (part) details.push(`Ayam ${part.label.toLowerCase()}`);
  if (options.timun) details.push(options.timun === 'ya' ? 'Pakai timun' : 'Tanpa timun');
  if (options.jenisNasi) {
    details.push(options.jenisNasi === 'daun-jeruk' ? 'Nasi daun jeruk' : 'Nasi putih');
  }

  return details.join(' • ');
}
