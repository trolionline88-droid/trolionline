export type PricingRequestItem = { productId: string; variantId?: string | null; quantity: number };
export type PricingVariant = { id: string; product_id: string; name: string; price: number | null; stock: number | null; is_active: boolean | null };
export type PricingProduct = {
  id: string;
  type?: string;
  name: string;
  price: number;
  stock: number | null;
  is_active: boolean | null;
  image_urls?: unknown;
  reseller_price?: number | null;
  reseller_min_qty?: number | null;
  reseller_tiers?: unknown;
};
export type PricingPromo = {
  id: string;
  kind: string;
  code: string | null;
  product_ids: string[] | null;
  discount_type: string;
  discount_value: number;
  minimum_order: number;
  max_discount: number | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  flash_start?: string | null;
  flash_end?: string | null;
  flash_stock?: number | null;
};
export type PricingErrorCode =
  | 'PRODUCT_UNAVAILABLE'
  | 'INSUFFICIENT_STOCK'
  | 'INVALID_PRICE'
  | 'INVALID_COUPON'
  | 'COUPON_MINIMUM_NOT_MET';

export class CheckoutPricingError extends Error {
  public readonly code: PricingErrorCode;
  constructor(code: PricingErrorCode) {
    super(code);
    this.code = code;
    this.name = 'CheckoutPricingError';
  }
}

export type CheckoutPricingResult = {
  items: Array<{
    product_id: string;
    name: string;
    quantity: number;
    unit_price: number;
    price_type: 'harga_grosir' | 'normal';
    line_discount: number;
    line_total: number;
    image_urls: unknown;
    flash_promo_id: string | null;
    variant_id: string | null;
    variant_name: string | null;
  }>;
  subtotal: number;
  discount: number;
  insuranceFee: number;
  total: number;
  promoId: string | null;
  promoCode: string | null;
};

function isPromoValid(promo: PricingPromo, now: number): boolean {
  const value = Number(promo.discount_value);
  const minimum = Number(promo.minimum_order);
  const cap = promo.max_discount === null ? null : Number(promo.max_discount);
  return promo.is_active &&
    (promo.kind !== 'flash_sale' || (Number.isSafeInteger(Number(promo.flash_stock)) && Number(promo.flash_stock) > 0 && !!promo.flash_start && !!promo.flash_end && new Date(promo.flash_start).getTime() <= now && new Date(promo.flash_end).getTime() > now)) &&
    Number.isSafeInteger(value) && value > 0 &&
    (promo.discount_type === 'fixed' || (promo.discount_type === 'percent' && value <= 100)) &&
    Number.isSafeInteger(minimum) && minimum >= 0 &&
    (cap === null || (Number.isSafeInteger(cap) && cap > 0)) &&
    (!promo.starts_at || new Date(promo.starts_at).getTime() <= now) &&
    (!promo.ends_at || new Date(promo.ends_at).getTime() > now);
}

export function calculateCheckoutPricing(input: {
  products: PricingProduct[];
  variants?: PricingVariant[];
  requested: PricingRequestItem[];
  promos: PricingPromo[];
  promoCode: string;
  insurance: boolean;
  now?: number;
}): CheckoutPricingResult {
  const { products, requested, promos, promoCode, insurance } = input;
  const variantsById = new Map((input.variants || []).map((variant) => [variant.id, variant]));
  const now = input.now ?? Date.now();
  const byId = new Map(products.map((product) => [product.id, product]));
  const activePromos = promos.filter((promo) => isPromoValid(promo, now));
  const activeDiscounts = activePromos.filter((promo) => promo.kind === 'diskon');
  const activeFlashSales = activePromos.filter((promo) => promo.kind === 'flash_sale');
  const coupon = promoCode
    ? activePromos.find((promo) => promo.kind === 'kupon' && promo.code === promoCode)
    : undefined;
  if (promoCode && !coupon) throw new CheckoutPricingError('INVALID_COUPON');

  const items: CheckoutPricingResult['items'] = [];
  let subtotal = 0;
  let productDiscount = 0;
  let discountedSubtotal = 0;
  let physicalDiscountedSubtotal = 0;

  for (const requestedItem of requested) {
    const product = byId.get(requestedItem.productId);
    if (!product || !product.is_active) throw new CheckoutPricingError('PRODUCT_UNAVAILABLE');
    const variant = requestedItem.variantId ? variantsById.get(requestedItem.variantId) : undefined;
    if (requestedItem.variantId && (!variant || variant.product_id !== product.id || !variant.is_active)) {
      throw new CheckoutPricingError('PRODUCT_UNAVAILABLE');
    }
    const isDigital = product.type === 'digital';
    if (isDigital && variant) throw new CheckoutPricingError('PRODUCT_UNAVAILABLE');
    const availableStock = isDigital ? requestedItem.quantity : variant ? Number(variant.stock || 0) : Number(product.stock || 0);
    if (requestedItem.quantity > availableStock) throw new CheckoutPricingError('INSUFFICIENT_STOCK');

    const basePrice = variant && Number(variant.price) > 0 ? Number(variant.price) : Number(product.price);
    const tiers = Array.isArray(product.reseller_tiers)
      ? product.reseller_tiers.map((item: unknown) => {
          if (typeof item !== 'object' || item === null) return null;
          const raw = item as { min_qty?: unknown; price?: unknown };
          const min_qty = Number(raw.min_qty);
          const price = Number(raw.price);
          return Number.isInteger(min_qty) && min_qty >= 2 &&
            Number.isSafeInteger(price) && price > 0 && price < Number(product.price)
            ? { min_qty, price }
            : null;
        }).filter((tier): tier is { min_qty: number; price: number } => tier !== null)
      : [];
    tiers.sort((a, b) => a.min_qty - b.min_qty);
    if (Array.isArray(product.reseller_tiers) && (product.reseller_tiers.length > 10 ||
        tiers.length !== product.reseller_tiers.length ||
        tiers.some((tier, index) => index > 0 &&
          (tier.min_qty <= tiers[index - 1].min_qty || tier.price >= tiers[index - 1].price)))) {
      throw new CheckoutPricingError('INVALID_PRICE');
    }
    // A tier is defined against the product's regular price. A cheaper variant may
    // not qualify for that tier; skip only the incompatible tier instead of
    // rejecting the entire checkout or charging above the variant price.
    const selectedTier = [...tiers].reverse().find((tier) =>
      requestedItem.quantity >= tier.min_qty && tier.price < basePrice
    );
    const legacyMin = Number(product.reseller_min_qty || 5);
    const legacyPrice = Number(product.reseller_price || 0);
    const useLegacy = !selectedTier && Number.isInteger(legacyMin) && legacyMin >= 2 &&
      requestedItem.quantity >= legacyMin && Number.isSafeInteger(legacyPrice) &&
      legacyPrice > 0 && legacyPrice <= basePrice;
    const unitPrice = selectedTier?.price || (useLegacy ? legacyPrice : basePrice);
    const priceType = selectedTier || useLegacy ? 'harga_grosir' : 'normal';
    const grossLine = unitPrice * requestedItem.quantity;
    if (!Number.isSafeInteger(basePrice) || basePrice < 1 ||
        !Number.isSafeInteger(unitPrice) || unitPrice < 1 ||
        !Number.isSafeInteger(grossLine) || grossLine < 1 ||
        !Number.isSafeInteger(subtotal + grossLine)) {
      throw new CheckoutPricingError('INVALID_PRICE');
    }

    const bestProductPromo = activeDiscounts
      .filter((promo) => !promo.product_ids?.length || promo.product_ids.includes(product.id))
      .map((promo) => {
        const value = Number(promo.discount_value);
        const perUnit = promo.discount_type === 'percent'
          ? Math.round(unitPrice * value / 100)
          : Math.min(unitPrice, value);
        let amount = Math.min(grossLine, perUnit * requestedItem.quantity);
        if (promo.max_discount !== null) amount = Math.min(amount, Number(promo.max_discount));
        return Math.max(0, amount);
      })
      .sort((a, b) => b - a)[0] || 0;

    const bestFlashSale = activeFlashSales
      .filter((promo) => !isDigital && promo.product_ids?.includes(product.id))
      .map((promo) => {
        const value = Number(promo.discount_value);
        const perUnit = promo.discount_type === 'percent'
          ? Math.round(unitPrice * value / 100)
          : Math.min(unitPrice, value);
        const amount = Math.min(grossLine, perUnit * requestedItem.quantity);
        return { promo, amount };
      })
      .sort((a, b) => b.amount - a.amount)[0];
    const useFlashSale = !!bestFlashSale && bestFlashSale.amount > bestProductPromo;
    const selectedDiscount = useFlashSale ? bestFlashSale.amount : bestProductPromo;
    const lineTotal = grossLine - selectedDiscount;
    subtotal += grossLine;
    productDiscount += selectedDiscount;
    discountedSubtotal += lineTotal;
    if (!isDigital) physicalDiscountedSubtotal += lineTotal;
    items.push({
      product_id: product.id,
      name: variant ? product.name + ' - ' + variant.name : product.name,
      quantity: requestedItem.quantity,
      unit_price: unitPrice,
      price_type: priceType,
      line_discount: selectedDiscount,
      line_total: lineTotal,
      image_urls: product.image_urls || [],
      flash_promo_id: useFlashSale ? bestFlashSale!.promo.id : null,
      variant_id: variant?.id || null,
      variant_name: variant?.name || null,
    });
  }

  let couponDiscount = 0;
  if (coupon) {
    if (discountedSubtotal < Number(coupon.minimum_order || 0)) {
      throw new CheckoutPricingError('COUPON_MINIMUM_NOT_MET');
    }
    couponDiscount = coupon.discount_type === 'percent'
      ? Math.round(discountedSubtotal * Number(coupon.discount_value) / 100)
      : Math.min(discountedSubtotal, Number(coupon.discount_value));
    if (coupon.max_discount !== null) couponDiscount = Math.min(couponDiscount, Number(coupon.max_discount));
    couponDiscount = Math.max(0, Math.min(discountedSubtotal, couponDiscount));
  }

  const discount = productDiscount + couponDiscount;
  const netSubtotal = Math.max(0, discountedSubtotal - couponDiscount);
  const physicalCouponShare = discountedSubtotal > 0
    ? Math.round(couponDiscount * physicalDiscountedSubtotal / discountedSubtotal)
    : 0;
  const insuredPhysicalSubtotal = Math.max(0, physicalDiscountedSubtotal - physicalCouponShare);
  const insuranceFee = insurance ? Math.round(insuredPhysicalSubtotal * 0.005) : 0;
  const total = netSubtotal + insuranceFee;
  if (!Number.isSafeInteger(discount) || !Number.isSafeInteger(total)) {
    throw new CheckoutPricingError('INVALID_PRICE');
  }

  return {
    items,
    subtotal,
    discount,
    insuranceFee,
    total,
    promoId: coupon?.id || null,
    promoCode: coupon ? promoCode : null,
  };
}
