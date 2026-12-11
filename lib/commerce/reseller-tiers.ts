export type ResellerTier = { min_qty: number; price: number };

/** Keeps wholesale tiers ordered and guarantees each larger quantity has a strictly lower unit price. */
export function isValidResellerTiers(tiers: readonly ResellerTier[], regularPrice: number): boolean {
  if (!Number.isSafeInteger(regularPrice) || regularPrice < 1 || tiers.length > 10) return false;
  let previousQuantity = 1;
  let previousPrice = regularPrice;
  for (const tier of tiers) {
    if (!Number.isSafeInteger(tier.min_qty) || tier.min_qty < 2 || tier.min_qty > 10000) return false;
    if (!Number.isSafeInteger(tier.price) || tier.price < 1 || tier.price >= previousPrice) return false;
    if (tier.min_qty <= previousQuantity) return false;
    previousQuantity = tier.min_qty;
    previousPrice = tier.price;
  }
  return true;
}
