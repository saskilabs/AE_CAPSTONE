import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCartQuantityDelta, deriveCartItems } from '../../src/hooks/useOrderDraft.js';

test('deriveCartItems memetakan id menu menjadi item pesanan dengan qty positif', () => {
  const menus = [
    { id: 'm1', name: 'Nasi Ayam Geprek', price: 15000 },
    { id: 'm2', name: 'Es Teh Manis', price: 5000 },
  ];
  const items = deriveCartItems({ m1: 2, m2: 0, missing: 1 }, menus);
  assert.deepEqual(items, [
    { menuId: 'm1', name: 'Nasi Ayam Geprek', price: 15000, qty: 2 },
  ]);
});

test('applyCartQuantityDelta menambah, mengurangi, dan menghapus item saat qty <= 0', () => {
  let cart = applyCartQuantityDelta({}, 'm1', 1);
  assert.deepEqual(cart, { m1: 1 });

  cart = applyCartQuantityDelta(cart, 'm1', 2);
  assert.deepEqual(cart, { m1: 3 });

  cart = applyCartQuantityDelta(cart, 'm1', -3);
  assert.deepEqual(cart, {});
});

test('buildCartKey/parseCartKey konsisten: menu biasa memakai id, menu kustomisasi memakai id|opsi', async () => {
  const { buildCartKey, parseCartKey, sumCartQtyForPart } = await import(
    '../../src/hooks/useOrderDraft.js'
  );
  assert.equal(buildCartKey('m5'), 'm5');
  assert.deepEqual(parseCartKey('m5'), { menuId: 'm5', options: null });

  const a = buildCartKey('m1', { jenisNasi: 'putih', chickenPart: 'dada' });
  const b = buildCartKey('m1', { chickenPart: 'dada', jenisNasi: 'putih', nasiDicetak: 'ya' });
  assert.equal(a, b);
  assert.deepEqual(parseCartKey(a), {
    menuId: 'm1',
    options: { chickenPart: 'dada', jenisNasi: 'putih' },
  });
  assert.equal(sumCartQtyForPart({ [a]: 2, m5: 4 }, 'm1', 'dada'), 2);
});

test('deriveCartItems menyertakan cartKey dan options untuk baris kustomisasi, baris berbeda tidak digabung', async () => {
  const { buildCartKey } = await import('../../src/hooks/useOrderDraft.js');
  const menus = [{ id: 'm1', name: 'Nasi Ayam Geprek', price: 15000 }];
  const dada = buildCartKey('m1', { chickenPart: 'dada', timun: 'ya' });
  const sayap = buildCartKey('m1', { chickenPart: 'sayap', timun: 'ya' });
  const items = deriveCartItems({ [dada]: 1, [sayap]: 2 }, menus);
  assert.equal(items.length, 2);
  assert.equal(items[0].cartKey, dada);
  assert.deepEqual(items[1].options, { chickenPart: 'sayap', timun: 'ya' });
  assert.equal(items[1].qty, 2);
});
