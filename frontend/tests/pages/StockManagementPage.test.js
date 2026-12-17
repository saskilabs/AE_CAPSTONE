import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let StockManagementPage;
let DEFAULT_DAILY_STOCK;
let partitionStockMenus;
let buildStockFormFromMenus;
let buildResetDailyStockForm;
let saveUnifiedStock;

const SAMPLE_MENUS = [
  {
    id: 'm1',
    name: 'Nasi Ayam Geprek Original',
    category: 'Makanan',
    price: 15000,
    available: true,
    stokDada: 8,
    stokPahaAtas: 5,
    stokPahaBawah: 3,
    stokSayap: 0,
    stokUmum: 0,
  },
  {
    id: 'm2',
    name: 'Nasi Ayam Bakar Madu',
    category: 'Makanan',
    price: 18000,
    available: true,
    stokDada: 8,
    stokPahaAtas: 5,
    stokPahaBawah: 3,
    stokSayap: 0,
    stokUmum: 0,
  },
  {
    id: 'm6',
    name: 'Nasi Dori Katsu',
    category: 'Makanan',
    price: 15000,
    available: true,
    stokUmum: 6,
  },
  {
    id: 'm9',
    name: 'Ikan Lele Goreng',
    category: 'Makanan',
    price: 14000,
    available: true,
    stokUmum: 5,
  },
  {
    id: 'm5',
    name: 'Es Teh Manis',
    category: 'Minuman',
    price: 5000,
    available: true,
  },
];

before(async () => {
  vite = await createServer({
    server: { middlewareMode: true, watch: null },
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  ({
    default: StockManagementPage,
    DEFAULT_DAILY_STOCK,
    partitionStockMenus,
    buildStockFormFromMenus,
    buildResetDailyStockForm,
    saveUnifiedStock,
  } = await vite.ssrLoadModule('/src/pages/StockManagementPage.jsx'));
});

after(async () => {
  await vite?.close();
});

test('partitionStockMenus dan buildStockFormFromMenus menghubungkan 4 bagian ayam serta ikan dori saja', () => {
  const { chickenMenus, doriFishMenus } = partitionStockMenus(SAMPLE_MENUS);
  assert.deepEqual(chickenMenus.map((m) => m.id), ['m1', 'm2']);
  assert.deepEqual(doriFishMenus.map((m) => m.id), ['m6']);

  assert.deepEqual(buildStockFormFromMenus(SAMPLE_MENUS), {
    dada: '8',
    pahaAtas: '5',
    pahaBawah: '3',
    sayap: '0',
    dori: '6',
  });

  assert.deepEqual(buildResetDailyStockForm(), {
    dada: String(DEFAULT_DAILY_STOCK),
    pahaAtas: String(DEFAULT_DAILY_STOCK),
    pahaBawah: String(DEFAULT_DAILY_STOCK),
    sayap: String(DEFAULT_DAILY_STOCK),
    dori: String(DEFAULT_DAILY_STOCK),
  });
});

test('StockManagementPage merender tampilan ringkas stok potongan ayam, ikan dori, status, dan tombol 44px', () => {
  const html = renderToStaticMarkup(
    React.createElement(StockManagementPage, { initialMenus: SAMPLE_MENUS })
  );

  assert.ok(html.includes('Manajemen Stok Ayam &amp; Ikan'));
  assert.ok(html.includes('Total <span class="font-semibold tabular-nums">22</span> porsi siap'));
  assert.ok(html.includes('Aktif Sinkron'));
  assert.ok(html.includes('Semua (5)'));
  assert.ok(html.includes('Ayam (4)'));
  assert.ok(html.includes('Ikan (Dori)'));

  assert.ok(html.includes('Stok Potongan Ayam'));
  assert.ok(html.includes('4 Bagian'));
  for (const label of ['Dada', 'Paha Atas', 'Paha Bawah', 'Sayap']) {
    assert.ok(html.includes(label));
  }
  assert.ok(html.includes('Dipakai di 2 menu ayam'));
  assert.ok(html.includes('Aman'));
  assert.ok(html.includes('Menipis'));
  assert.ok(html.includes('Habis'));
  assert.ok(html.includes('Stok kosong di pembeli'));

  assert.ok(html.includes('Stok Ikan'));
  assert.ok(html.includes('Hanya Ikan Dori'));
  assert.ok(html.includes('Ikan Dori Fillet'));
  assert.ok(html.includes('Menu ikan hanya tersedia Ikan Dori'));
  assert.equal(html.includes('Ikan Lele Goreng'), false);
  assert.equal(html.includes('Es Teh Manis'), false);

  assert.ok(html.includes('Reset Stok Harian'));
  assert.ok(html.includes('Simpan Stok'));

  assert.equal(html.includes('#8C7E73'), false);
  assert.equal(html.includes('focus:outline-none'), false);
  assert.equal(html.includes('—'), false);

  const buttons = html.match(/<button\b[^>]*>/g) || [];
  assert.equal(buttons.length, 15, 'Harus ada 3 tab + 10 stepper (-/+) + Reset Stok Harian + Simpan Stok');
  for (const btn of buttons) {
    assert.ok(btn.includes('min-h-[44px]'), `Tombol wajib min-h-[44px]: ${btn}`);
  }

  const svgs = html.match(/<svg[^>]*>/g) || [];
  assert.ok(svgs.length > 0);
  for (const svg of svgs) {
    assert.ok(svg.includes('aria-hidden="true"'), `SVG wajib aria-hidden="true": ${svg}`);
  }

  const emptyHtml = renderToStaticMarkup(
    React.createElement(StockManagementPage, { initialMenus: [] })
  );
  assert.ok(emptyHtml.includes('Belum ada menu ayam potongan.'));
  assert.ok(emptyHtml.includes('Belum ada menu ikan dori.'));
});

test('saveUnifiedStock memvalidasi input dan menyinkronkan stok ayam serta ikan dori ke seluruh menu terkait', async () => {
  const invalid = await saveUnifiedStock({
    menus: SAMPLE_MENUS,
    form: { dada: '-1', pahaAtas: '5', pahaBawah: '3', sayap: '0', dori: '6' },
    updateMenu: async () => {
      assert.fail('updateMenu tidak boleh dipanggil saat stok negatif');
    },
  });
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.dada, /bilangan bulat minimal 0/);

  const calls = [];
  const saved = await saveUnifiedStock({
    menus: SAMPLE_MENUS,
    form: { dada: '10', pahaAtas: '8', pahaBawah: '6', sayap: '4', dori: '12' },
    updateMenu: async (id, patch) => {
      calls.push({ id, patch });
      return { id, ...patch };
    },
  });

  assert.equal(saved.valid, true);
  assert.equal(saved.updatedChickenCount, 2);
  assert.equal(saved.updatedDoriCount, 1);
  assert.deepEqual(calls, [
    {
      id: 'm1',
      patch: { stokDada: 10, stokPahaAtas: 8, stokPahaBawah: 6, stokSayap: 4 },
    },
    {
      id: 'm2',
      patch: { stokDada: 10, stokPahaAtas: 8, stokPahaBawah: 6, stokSayap: 4 },
    },
    {
      id: 'm6',
      patch: { stokUmum: 12 },
    },
  ]);
});
