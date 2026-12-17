import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let MenuCard;
let MenuCustomizationModal;
let MenuFormModal;
let MenuCatalogTable;
let OrderSummaryPanel;
let DEFAULT_CUSTOMIZATION;
let buildCartKey;
let isChickenMenu;
let isGeneralStockMenu;

const CHICKEN_MENU = {
  id: 'm1',
  name: 'Nasi Ayam Geprek Original',
  category: 'Makanan',
  price: 15000,
  available: true,
  stokDada: 3,
  stokPahaBawah: 0,
  stokSayap: 2,
  stokPahaAtas: 0,
};

before(async () => {
  vite = await createServer({
    server: { middlewareMode: true, watch: null },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  ({ MenuCard, MenuCustomizationModal, MenuFormModal, MenuCatalogTable, OrderSummaryPanel } =
    await vite.ssrLoadModule('/src/components/organisms/index.js'));
  ({ DEFAULT_CUSTOMIZATION } = await vite.ssrLoadModule('/src/constants/domain.js'));
  ({ buildCartKey } = await vite.ssrLoadModule('/src/hooks/useOrderDraft.js'));
  ({ isChickenMenu, isGeneralStockMenu } = await vite.ssrLoadModule('/src/utils/chicken.js'));
});

test('menu kategori Makanan memakai stok ayam hanya jika namanya menyebut ayam atau chicken', () => {
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Dori Katsu' }), false);
  assert.equal(isGeneralStockMenu({ category: 'Makanan', name: 'Dori Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Nasi Chicken Katsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'ChickenKatsu' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'AyamGeprek' }), true);
  assert.equal(isChickenMenu({ category: 'Makanan', name: 'Nasi Ayam Geprek' }), true);
  assert.equal(isGeneralStockMenu({ category: 'Minuman', name: 'Es Ayam?' }), false);
});

after(async () => {
  await vite?.close();
});

test('MenuCard menu ayam menampilkan sisa stok dan badge stok habis; menu non-ayam tidak', () => {
  const withStock = renderToStaticMarkup(
    React.createElement(MenuCard, { menu: CHICKEN_MENU, qty: 0, remainingStock: 5, onCustomize: () => {} })
  );
  assert.ok(withStock.includes('Stok ayam tersedia: 5 potong'));
  assert.ok(withStock.includes('Tambah'));

  const soldOut = renderToStaticMarkup(
    React.createElement(MenuCard, { menu: CHICKEN_MENU, qty: 0, remainingStock: 0, onCustomize: () => {} })
  );
  assert.ok(soldOut.includes('Stok ayam habis'));
  assert.equal(soldOut.includes('>Tambah<'), false);

  const drink = renderToStaticMarkup(
    React.createElement(MenuCard, {
      menu: { ...CHICKEN_MENU, category: 'Minuman' },
      qty: 0,
      remainingStock: null,
    })
  );
  assert.equal(drink.includes('Stok ayam'), false);
});

test('MenuCustomizationModal merender 3 grup opsi tanpa nasi dicetak, menonaktifkan bagian stok 0, dan konfirmasi nonaktif bila bagian terpilih habis', () => {
  const remainingByPart = { dada: 3, pahaBawah: 0, sayap: 2, pahaAtas: 0 };
  const html = renderToStaticMarkup(
    React.createElement(MenuCustomizationModal, {
      open: true,
      menu: CHICKEN_MENU,
      customization: DEFAULT_CUSTOMIZATION,
      remainingByPart,
      onChange: () => {},
      onConfirm: () => {},
      onClose: () => {},
    })
  );
  assert.ok(html.includes('role="dialog"'));
  assert.ok(html.includes('aria-labelledby="customization-title"'));
  for (const legend of ['1. Pilih bagian ayam', '2. Pakai timun?', '3. Pilih jenis nasi']) {
    assert.ok(html.includes(legend), legend);
  }
  assert.equal(html.includes('Nasi dicetak'), false);
  assert.equal((html.match(/type="radio"/g) || []).length, 4 + 2 + 2);
  assert.equal((html.match(/type="radio"[^>]*disabled/g) || []).length, 2);
  assert.ok(html.includes('3 potong tersedia'));
  assert.equal(html.includes('focus:outline-none'), false);
  assert.equal(html.includes('#8C7E73'), false);
  assert.equal(html.includes('—'), false);

  const soldOutHtml = renderToStaticMarkup(
    React.createElement(MenuCustomizationModal, {
      open: true,
      menu: CHICKEN_MENU,
      customization: { ...DEFAULT_CUSTOMIZATION, chickenPart: 'pahaBawah' },
      remainingByPart,
    })
  );
  assert.match(soldOutHtml, /<button[^>]*disabled[^>]*>Tambahkan ke Pesanan<\/button>/);
});

test('MenuFormModal menampilkan input stok hanya untuk kategori ayam, dengan label terhubung dan pesan error per-field', () => {
  const form = { name: 'Ayam', category: 'Makanan', price: '15000', description: '', available: true, stokDada: 0, stokPahaBawah: 0, stokSayap: 0, stokPahaAtas: 0 };
  const props = { open: true, editingId: null, categories: ['Makanan', 'Minuman'], onChangeForm: () => {}, onSave: () => {}, onClose: () => {} };

  const html = renderToStaticMarkup(
    React.createElement(MenuFormModal, { ...props, form, fieldErrors: { stokSayap: 'Stok ayam sayap harus berupa bilangan bulat minimal 0.' } })
  );
  for (const id of ['menu-stokDada', 'menu-stokPahaBawah', 'menu-stokSayap', 'menu-stokPahaAtas']) {
    assert.ok(html.includes(`for="${id}"`) && html.includes(`id="${id}"`), id);
  }
  assert.ok(html.includes('Stok ayam sayap harus berupa bilangan bulat minimal 0.'));

  const drinkHtml = renderToStaticMarkup(
    React.createElement(MenuFormModal, { ...props, form: { ...form, category: 'Minuman' }, fieldErrors: {} })
  );
  assert.equal(drinkHtml.includes('menu-stokDada'), false);

  const doriHtml = renderToStaticMarkup(
    React.createElement(MenuFormModal, {
      ...props,
      form: { ...form, name: 'Dori Katsu', category: 'Makanan', stokUmum: 8 },
      fieldErrors: {},
    })
  );
  assert.ok(doriHtml.includes('Pengaturan Stok Menu'));
  assert.ok(doriHtml.includes('id="menu-stokUmum"'));
  assert.equal(doriHtml.includes('menu-stokDada'), false);
});

test('MenuCatalogTable menampilkan stok per bagian untuk menu ayam saja', () => {
  const html = renderToStaticMarkup(
    React.createElement(MenuCatalogTable, {
      menus: [CHICKEN_MENU, { id: 'm5', name: 'Es Teh Manis', category: 'Minuman', price: 5000, available: true }],
    })
  );
  assert.ok(html.includes('Stok Ayam'));
  assert.ok(html.includes('Paha bawah'));
  assert.ok(html.includes('Tidak berlaku'));
  assert.ok(html.includes('text-rose-700'), 'stok 0 ditandai');
});

test('OrderSummaryPanel menampilkan opsi kustomisasi dan membedakan label aksi per baris', () => {
  const options = { chickenPart: 'sayap', timun: 'tidak', jenisNasi: 'daun-jeruk' };
  const html = renderToStaticMarkup(
    React.createElement(OrderSummaryPanel, {
      cartItems: [
        { menuId: 'm1', cartKey: buildCartKey('m1', options), name: 'Nasi Ayam Geprek Original', price: 15000, qty: 2, options },
        { menuId: 'm5', name: 'Es Teh Manis', price: 5000, qty: 1 },
      ],
      totalItems: 3,
      totalAmount: 35000,
    })
  );
  assert.ok(html.includes('Ayam sayap • Tanpa timun • Nasi daun jeruk'));
  assert.equal(html.includes('Nasi dicetak'), false);
  assert.ok(html.includes('aria-label="Tambah Nasi Ayam Geprek Original (Ayam sayap'));
  assert.ok(html.includes('aria-label="Tambah Es Teh Manis"'));
});
