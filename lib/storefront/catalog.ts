export type CatalogCategorySource = { category?: string | null };

export function getCatalogCategories(products: readonly CatalogCategorySource[]): string[] {
  const names = products
    .map((product) => product.category?.trim() || '')
    .filter(Boolean);
  return ['Semua kategori', ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, 'id-ID'))];
}

export function matchesCatalogCategory(category: string | null | undefined, selected: string): boolean {
  return selected === 'Semua kategori' || (category?.trim() || '') === selected;
}
