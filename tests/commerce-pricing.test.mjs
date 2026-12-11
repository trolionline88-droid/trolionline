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


test('diskon toko hanya mengenai produk yang dipilih dan menghormati batas potongan', () => {
  const scoped = { ...discount, product_ids: ['product-2'], discount_value: 50, max_discount: 5000 };
  const products = [
    { ...product, reseller_tiers: [] },
    { ...product, id: 'product-2', name: 'Produk Kedua', reseller_tiers: [] },
  ];
  const result = calculateCheckoutPricing({
    products, requested: [{ productId: 'product-1', quantity: 1 }, { productId: 'product-2', quantity: 1 }],
    promos: [scoped], promoCode: '', insurance: false,
  });
  assert.equal(result.items[0].line_discount, 0);
  assert.equal(result.items[1].line_discount, 5000);
  assert.equal(result.total, 195000);
});

test('promo nonaktif dan di luar jendela waktu tidak memotong harga', () => {
  const base = { ...product, reseller_tiers: [] };
  const inactive = { ...discount, is_active: false };
  const notStarted = { ...discount, starts_at: '2026-12-07T00:00:00Z' };
  const ended = { ...discount, ends_at: '2026-12-06T12:00:00Z' };
  for (const promo of [inactive, notStarted, ended]) {
    const result = calculateCheckoutPricing({
      products: [base], requested: [{ productId: 'product-1', quantity: 1 }],
      promos: [promo], promoCode: '', insurance: false, now: Date.parse('2026-12-06T12:00:00Z'),
    });
    assert.equal(result.items[0].line_discount, 0);
    assert.equal(result.total, 100000);
  }
});

test('tingkat grosir memakai ambang tertinggi yang tercapai dan harga normal di bawah ambang', () => {
  const base = { ...product, reseller_tiers: [{ min_qty: 3, price: 85000 }, { min_qty: 5, price: 70000 }] };
  const atThree = calculateCheckoutPricing({ products: [base], requested: [{ productId: 'product-1', quantity: 3 }], promos: [], promoCode: '', insurance: false });
  const belowThree = calculateCheckoutPricing({ products: [base], requested: [{ productId: 'product-1', quantity: 2 }], promos: [], promoCode: '', insurance: false });
  assert.equal(atThree.items[0].unit_price, 85000);
  assert.equal(atThree.total, 255000);
  assert.equal(belowThree.items[0].unit_price, 100000);
  assert.equal(belowThree.items[0].price_type, 'normal');
});

test('kupon persentase menerapkan batas maksimum dan promo invalid tidak diterima', () => {
  const capped = { ...coupon, discount_value: 50, max_discount: 10000, minimum_order: 0 };
  const result = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }], requested: [{ productId: 'product-1', quantity: 2 }],
    promos: [capped], promoCode: 'HEMAT10', insurance: false,
  });
  assert.equal(result.discount, 10000);
  assert.equal(result.total, 190000);
  const invalid = { ...discount, discount_type: 'percent', discount_value: 101 };
  const noDiscount = calculateCheckoutPricing({
    products: [{ ...product, reseller_tiers: [] }], requested: [{ productId: 'product-1', quantity: 1 }],
    promos: [invalid], promoCode: '', insurance: false,
  });
  assert.equal(noDiscount.total, 100000);
});

test('variasi produk memakai harga dan stok variasi, bukan stok induk', () => {
  const base = { ...product, price: 100000, stock: 0, reseller_tiers: [] };
  const variant = { id: 'variant-1', product_id: 'product-1', name: 'Ukuran L', price: 125000, stock: 4, is_active: true };
  const result = calculateCheckoutPricing({
    products: [base],
    variants: [variant],
    requested: [{ productId: 'product-1', variantId: 'variant-1', quantity: 2 }],
    promos: [],
    promoCode: '',
    insurance: false,
  });
  assert.equal(result.items[0].name, 'Produk Uji - Ukuran L');
  assert.equal(result.items[0].variant_id, 'variant-1');
  assert.equal(result.items[0].variant_name, 'Ukuran L');
  assert.equal(result.items[0].unit_price, 125000);
  assert.equal(result.total, 250000);
  assert.throws(() => calculateCheckoutPricing({
    products: [base],
    variants: [{ ...variant, stock: 1 }],
    requested: [{ productId: 'product-1', variantId: 'variant-1', quantity: 2 }],
    promos: [], promoCode: '', insurance: false,
  }), (error) => error instanceof CheckoutPricingError && error.code === 'INSUFFICIENT_STOCK');
});

test('dua variasi dari produk yang sama dapat dihitung sebagai dua baris pesanan', () => {
  const base = { ...product, stock: 0, reseller_tiers: [] };
  const variants = [
    { id: 'variant-a', product_id: 'product-1', name: 'Merah', price: 110000, stock: 2, is_active: true },
    { id: 'variant-b', product_id: 'product-1', name: 'Biru', price: 120000, stock: 3, is_active: true },
  ];
  const result = calculateCheckoutPricing({
    products: [base], variants,
    requested: [
      { productId: 'product-1', variantId: 'variant-a', quantity: 1 },
      { productId: 'product-1', variantId: 'variant-b', quantity: 2 },
    ],
    promos: [], promoCode: '', insurance: false,
  });
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].name, 'Produk Uji - Merah');
  assert.equal(result.items[1].name, 'Produk Uji - Biru');
  assert.equal(result.total, 350000);
});

test('produk digital dapat dihitung tanpa stok fisik dan menolak variasi', () => {
  const digital = { ...product, type: 'digital', stock: 0, reseller_tiers: [] };
  const result = calculateCheckoutPricing({
    products: [digital],
    requested: [{ productId: 'product-1', quantity: 4 }],
    promos: [],
    promoCode: '',
    insurance: false,
  });
  assert.equal(result.items[0].quantity, 4);
  assert.equal(result.total, 400000);
  assert.throws(() => calculateCheckoutPricing({
    products: [digital],
    variants: [{ id: 'digital-variant', product_id: 'product-1', name: 'Lisensi', price: 100000, stock: 10, is_active: true }],
    requested: [{ productId: 'product-1', variantId: 'digital-variant', quantity: 1 }],
    promos: [],
    promoCode: '',
    insurance: false,
  }), (error) => error instanceof CheckoutPricingError && error.code === 'PRODUCT_UNAVAILABLE');
});


test('produk digital tidak memakai flash sale karena kuota flash hanya direservasi untuk stok fisik', () => {
  const digital = { ...product, type: 'digital', stock: 0, reseller_tiers: [] };
  const flash = {
    id: 'flash-digital', kind: 'flash_sale', code: null, product_ids: ['product-1'],
    discount_type: 'percent', discount_value: 30, minimum_order: 0, max_discount: null,
    starts_at: null, ends_at: null, flash_start: '2026-12-06T00:00:00Z',
    flash_end: '2026-12-07T00:00:00Z', flash_stock: 10, is_active: true,
  };
  const result = calculateCheckoutPricing({
    products: [digital], requested: [{ productId: 'product-1', quantity: 2 }],
    promos: [flash], promoCode: '', insurance: false, now: Date.parse('2026-12-06T12:00:00Z'),
  });
  assert.equal(result.items[0].line_discount, 0);
  assert.equal(result.items[0].flash_promo_id, null);
  assert.equal(result.total, 200000);
});


test('asuransi pesanan campuran hanya dihitung dari nilai produk fisik', () => {
  const physical = { ...product, reseller_tiers: [] };
  const digital = { ...product, id: 'digital-1', type: 'digital', name: 'File Digital', price: 200000, stock: 0, reseller_tiers: [] };
  const result = calculateCheckoutPricing({
    products: [physical, digital],
    requested: [{ productId: 'product-1', quantity: 1 }, { productId: 'digital-1', quantity: 1 }],
    promos: [], promoCode: '', insurance: true,
  });
  assert.equal(result.subtotal, 300000);
  assert.equal(result.insuranceFee, 500);
  assert.equal(result.total, 300500);
});


test('variasi yang lebih murah tidak membuat checkout gagal karena tingkat grosir di atas harga variasi', () => {
  const withVariants = { ...product, price: 100000, reseller_tiers: [{ min_qty: 3, price: 80000 }, { min_qty: 5, price: 70000 }] };
  const variants = [
    { id: 'variant-cheap-tier', product_id: 'product-1', name: 'Varian A', price: 75000, stock: 10, is_active: true },
    { id: 'variant-below-all-tiers', product_id: 'product-1', name: 'Varian B', price: 65000, stock: 10, is_active: true },
  ];
  const eligible = calculateCheckoutPricing({ products: [withVariants], variants, requested: [{ productId: 'product-1', variantId: 'variant-cheap-tier', quantity: 3 }], promos: [], promoCode: '', insurance: false });
  assert.equal(eligible.items[0].unit_price, 70000);
  assert.equal(eligible.items[0].price_type, 'harga_grosir');
  const ineligible = calculateCheckoutPricing({ products: [withVariants], variants, requested: [{ productId: 'product-1', variantId: 'variant-below-all-tiers', quantity: 5 }], promos: [], promoCode: '', insurance: false });
  assert.equal(ineligible.items[0].unit_price, 65000);
  assert.equal(ineligible.items[0].price_type, 'normal');
});
