import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeOrderOptions,
  getGeneralRemainingStock,
  getMenuRemainingStock,
  getRemainingPartStock,
  hasDisallowedFishName,
  isChickenFilletMenu,
  isGeneralStockMenu,
  isChickenMenu,
  isDoriFishMenu,
  normalizeMenuItem,
  normalizeMenus,
  normalizeMenuStock,
  normalizeStockValue,
} from '../../src/utils/chicken.js';

const MENU = {
  id: 'm1',
  category: 'Makanan',
  stokDada: 3,
  stokPahaBawah: 1,
  stokSayap: 0,
  stokPahaAtas: 2,
};

test('menu Makanan ayam ditentukan dari nama, sedangkan menu Paket tetap memakai stok ayam', () => {
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Ayam Geprek' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Chicken Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'ChickenKatsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Dori Katsu' }), false);
  assert.equal(isGeneralStockMenu({ category: 'Makanan', name: 'Dori Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Paket' }), true);
  assert.equal(isChickenMenu({ category: 'Minuman' }), false);
  assert.equal(isChickenMenu(undefined), false);
});

test('stok umum berkurang sesuai jumlah menu yang sudah berada di keranjang', () => {
  const menu = { id: 'm-dori', category: 'Makanan', name: 'Dori Katsu', stokUmum: 5 };
  assert.equal(getGeneralRemainingStock(menu, [{ menuId: 'm-dori', qty: 2 }]), 3);
  assert.equal(getGeneralRemainingStock(menu, [{ menuId: 'm-other', qty: 4 }]), 5);
});

test('sisa stok dikurangi qty di keranjang untuk menu dan bagian ayam yang sama', () => {
  const cartItems = [
    { menuId: 'm1', qty: 2, options: { chickenPart: 'dada' } },
    { menuId: 'm1', qty: 1, options: { chickenPart: 'dada', timun: 'tidak' } },
    { menuId: 'm2', qty: 9, options: { chickenPart: 'dada' } },
  ];
  assert.equal(getRemainingPartStock(MENU, 'dada', cartItems), 0);
  assert.equal(getRemainingPartStock(MENU, 'pahaAtas', cartItems), 2);
  assert.equal(getMenuRemainingStock(MENU, cartItems), 0 + 1 + 0 + 2);
});

test('normalizeStockValue menolak nilai bukan bilangan bulat >= 0, normalizeMenuStock mengisi default 0', () => {
  assert.equal(normalizeStockValue('5'), 5);
  assert.equal(normalizeStockValue(undefined), 0);
  assert.throws(() => normalizeStockValue(-1, 'Stok ayam dada'), /Stok ayam dada harus berupa bilangan bulat minimal 0/);
  assert.throws(() => normalizeStockValue(1.5));
  assert.throws(() => normalizeStockValue(''));

  const normalized = normalizeMenuStock({ id: 'x', stokDada: '4', stokSayap: -2 });
  assert.equal(normalized.stokUmum, 0);
  assert.equal(normalized.stokDada, 4);
  assert.equal(normalized.stokSayap, 0);
  assert.equal(normalized.stokPahaBawah, 0);
  assert.equal(normalized.stokPahaAtas, 0);
});

test('describeOrderOptions merangkum pilihan kustomisasi tanpa opsi nasi dicetak dan aman untuk opsi kosong', () => {
  assert.equal(describeOrderOptions(undefined), '');
  assert.equal(describeOrderOptions({}), '');
  assert.equal(
    describeOrderOptions({
      chickenPart: 'pahaBawah',
      timun: 'tidak',
      nasiDicetak: 'ya',
      jenisNasi: 'daun-jeruk',
    }),
    'Ayam paha bawah • Tanpa timun • Nasi daun jeruk'
  );
});

test('normalizeMenus menghilangkan tahu dan menyelaraskan keterangan menu dengan namanya tanpa menimpa deskripsi kustom', () => {
  const normalized = normalizeMenus([
    {
      id: 'm4',
      name: 'Nasi Chicken Katsu',
      category: 'Makanan',
      description: 'Potongan tersedia: dada, paha atas, paha bawah, sayap. Ayam katsu',
    },
    {
      id: 'm6',
      name: 'Nasi Dori Katsu',
      category: 'Makanan',
      description: 'Ikan dori fillet (bukan ayam) - tidak memakai stok potongan ayam',
    },
    {
      id: 'm7',
      name: 'Tahu & Tempe Goreng (4 pcs)',
      category: 'Tambahan',
      description: 'Lauk pendamping hangat dengan bumbu ketumbar.',
    },
    {
      id: 'm8',
      name: 'Tahu Goreng',
      category: 'Tambahan',
      description: 'Tahu goreng hangat.',
    },
    {
      id: 'm9',
      name: 'Nasi Chicken Katsu',
      category: 'Makanan',
      description: 'Chicken katsu saus teriyaki spesial pemilik.',
    },
  ]);

  assert.equal(normalized.length, 4);
  assert.equal(normalized[0].description, 'Nasi hangat dengan chicken katsu goreng tepung.');
  assert.equal(normalized[1].description, 'Nasi hangat dengan ikan dori fillet katsu (bukan ayam).');
  assert.equal(normalized[2].name, 'Tempe Goreng (4 pcs)');
  assert.equal(normalized[2].description, 'Tempe goreng hangat dengan bumbu ketumbar (4 pcs).');
  assert.equal(normalized[3].description, 'Chicken katsu saus teriyaki spesial pemilik.');
  assert.equal(
    normalizeMenuItem({
      name: 'Paket Geprek Komplit + Es Teh',
      category: 'Paket',
      description: 'Nasi Ayam Geprek, tahu tempe goreng, dan Es Teh Manis.',
    }).description,
    'Nasi Ayam Geprek, tempe goreng, dan Es Teh Manis.'
  );
});

test('isDoriFishMenu, hasDisallowedFishName, dan isChickenFilletMenu hanya mengizinkan ikan dori untuk kategori ikan', () => {
  assert.equal(isDoriFishMenu({ category: 'Makanan', name: 'Nasi Dori Katsu' }), true);
  assert.equal(isDoriFishMenu({ category: 'Makanan', name: 'Ikan Dori Fillet' }), true);
  assert.equal(isDoriFishMenu({ category: 'Makanan', name: 'Ikan Lele Goreng' }), false);
  assert.equal(isDoriFishMenu({ category: 'Minuman', name: 'Es Dori' }), false);

  assert.equal(hasDisallowedFishName('Nasi Dori Katsu'), false);
  assert.equal(hasDisallowedFishName('Ikan Dori Sambal Matah'), false);
  assert.equal(hasDisallowedFishName('Nasi Ayam Geprek'), false);
  assert.equal(hasDisallowedFishName('Ikan Lele Goreng'), true);
  assert.equal(hasDisallowedFishName('Nila Bakar'), true);
  assert.equal(hasDisallowedFishName('Ikan Bakar Spesial'), true);
  assert.equal(hasDisallowedFishName('Ikan Dori dan Nila'), true);

  assert.equal(isChickenFilletMenu({ category: 'Makanan', name: 'Nasi Chicken Katsu' }), true);
  assert.equal(isChickenFilletMenu({ category: 'Makanan', name: 'Nasi Ayam Geprek' }), false);
});
