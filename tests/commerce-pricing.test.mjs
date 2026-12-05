import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCheckoutPricing, CheckoutPricingError } from '../lib/commerce/pricing.ts';

const product = {
  id: 'product-1',
  name: 'Produk Uji',
  price: 100000,
  stock: 20,
  is_active: true,
  reseller_tiers: [{ min_qty: 3, price: 80000 }, { min_qty: 5, price: 70000 }],
};
const discount = {
  id: 'discount-1',
  kind: 'diskon',
  code: null,
  product_ids: ['product-1'],
  discount_type: 'percent',
  discount_value: 10,
  minimum_order: 0,
  max_discount: null,
  starts_at: null,
  ends_at: null,
  is_active: true,
};
const coupon = {
  id: 'coupon-1',
  kind: 'kupon',
  code: 'HEMAT10',
  product_ids: [],
  discount_type: 'percent',
  discount_value: 10,
  minimum_order: 200000,
  max_discount: 20000,
  starts_at: null,
  ends_at: null,
  is_active: true,
};

test('tier grosir tertinggi, diskon produk, kupon maksimum, dan asuransi dihitung konsisten', () => {
  const result = calculateCheckoutPricing({
    products: [product],
    requested: [{ productId: 'product-1', quantity: 5 }],
    promos: [discount, coupon],
    promoCode: 'HEMAT10',
    insurance: true,
    now: Date.parse('2026-12-06T00:00:00Z'),
  });
  assert.equal(result.items[0].unit_price, 70000);
  assert.equal(result.items[0].price_type, 'harga_grosir');
  assert.equal(result.items[0].line_discount, 35000);
  assert.equal(result.items[0].line_total, 315000);
  assert.equal(result.subtotal, 350000);
  assert.equal(result.discount, 55000);
  assert.equal(result.insuranceFee, 1475);
  assert.equal(result.total, 296475);
  assert.equal(result.promoId, 'coupon-1');
});

test('harga reseller lama tetap didukung jika tingkat baru belum diatur', () => {
  const legacyProduct = { ...product, reseller_tiers: [], reseller_price: 75000, reseller_min_qty: 5 };
  const result = calculateCheckoutPricing({
    products: [legacyProduct],
    requested: [{ productId: 'product-1', quantity: 5 }],
    promos: [],
    promoCode: '',
    insurance: false,
  });
  assert.equal(result.items[0].unit_price, 75000);
  assert.equal(result.items[0].price_type, 'harga_grosir');
  assert.equal(result.total, 375000);
});

test('kupon nominal dibatasi subtotal dan minimal belanja diperiksa', () => {
  const fixedCoupon = { ...coupon, code: 'POTONG15', discount_type: 'fixed', discount_value: 15000, minimum_order: 0, max_discount: null };
  const result = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 2 }],
    promos: [fixedCoupon],
    promoCode: 'POTONG15',
    insurance: false,
  });
  assert.equal(result.discount, 15000);
  assert.equal(result.total, 185000);

  assert.throws(() => calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 1 }],
    promos: [coupon],
    promoCode: 'HEMAT10',
    insurance: false,
  }), (error) => error instanceof CheckoutPricingError && error.code === 'COUPON_MINIMUM_NOT_MET');
});

test('kupon kedaluwarsa dan stok tidak mencukupi ditolak', () => {
  const expired = { ...coupon, starts_at: '2026-01-01T00:00:00Z', ends_at: '2026-01-02T00:00:00Z' };
  assert.throws(() => calculateCheckoutPricing({
    products: [product],
    requested: [{ productId: 'product-1', quantity: 3 }],
    promos: [expired],
    promoCode: 'HEMAT10',
    insurance: false,
    now: Date.parse('2026-12-06T00:00:00Z'),
  }), (error) => error instanceof CheckoutPricingError && error.code === 'INVALID_COUPON');

  assert.throws(() => calculateCheckoutPricing({
    products: [product],
    requested: [{ productId: 'product-1', quantity: 21 }],
    promos: [],
    promoCode: '',
    insurance: false,
  }), (error) => error instanceof CheckoutPricingError && error.code === 'INSUFFICIENT_STOCK');
});


test('flash sale hanya berlaku pada jadwal aktif dan menyimpan id promo pada item', () => {
  const flash = {
    id: 'flash-1',
    kind: 'flash_sale',
    code: null,
    product_ids: ['product-1'],
    discount_type: 'percent',
    discount_value: 25,
    minimum_order: 0,
    max_discount: null,
    starts_at: null,
    ends_at: null,
    flash_start: '2026-12-06T00:00:00Z',
    flash_end: '2026-12-07T00:00:00Z',
    flash_stock: 8,
    is_active: true,
  };
  const result = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 2 }],
    promos: [flash],
    promoCode: '',
    insurance: false,
    now: Date.parse('2026-12-06T12:00:00Z'),
  });
  assert.equal(result.items[0].line_discount, 50000);
  assert.equal(result.items[0].line_total, 150000);
  assert.equal(result.items[0].flash_promo_id, 'flash-1');

  const expired = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 2 }],
    promos: [{ ...flash, flash_end: '2026-12-06T11:00:00Z' }],
    promoCode: '',
    insurance: false,
    now: Date.parse('2026-12-06T12:00:00Z'),
  });
  assert.equal(expired.items[0].line_discount, 0);
  assert.equal(expired.items[0].flash_promo_id, null);
});

test('diskon produk yang lebih besar dipilih daripada flash sale dan tidak memakai kuota flash', () => {
  const flash = {
    id: 'flash-2', kind: 'flash_sale', code: null, product_ids: ['product-1'],
    discount_type: 'percent', discount_value: 10, minimum_order: 0, max_discount: null,
    starts_at: null, ends_at: null, flash_start: '2026-12-06T00:00:00Z',
    flash_end: '2026-12-07T00:00:00Z', flash_stock: 5, is_active: true,
  };
  const betterDiscount = { ...discount, discount_value: 20 };
  const result = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 1 }],
    promos: [flash, betterDiscount],
    promoCode: '',
    insurance: false,
    now: Date.parse('2026-12-06T12:00:00Z'),
  });
  assert.equal(result.items[0].line_discount, 20000);
  assert.equal(result.items[0].flash_promo_id, null);
});


test('flash sale tanpa kuota atau sebelum jadwal mulai tidak memberi potongan', () => {
  const flash = {
    id: 'flash-invalid', kind: 'flash_sale', code: null, product_ids: ['product-1'],
    discount_type: 'fixed', discount_value: 30000, minimum_order: 0, max_discount: null,
    starts_at: null, ends_at: null, flash_start: '2026-12-07T00:00:00Z',
    flash_end: '2026-12-08T00:00:00Z', flash_stock: 0, is_active: true,
  };
  const result = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }],
    requested: [{ productId: 'product-1', quantity: 1 }],
    promos: [flash],
    promoCode: '',
    insurance: false,
    now: Date.parse('2026-12-06T12:00:00Z'),
  });
  assert.equal(result.items[0].line_discount, 0);
  assert.equal(result.items[0].flash_promo_id, null);
});
