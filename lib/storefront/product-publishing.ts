export type PublishableProduct = {
  type: string;
  name: string;
  price: number;
  warehouse_id: string | null;
  weight_gram: number | null;
  digital_link?: string | null;
};

export function getProductPublishError(
  product: PublishableProduct,
  activeWarehouseIds: readonly string[],
): string | null {
  if (!product.name.trim() || !Number.isSafeInteger(Number(product.price)) || Number(product.price) < 1) {
    return 'Nama produk dan harga jual harus valid sebelum produk ditampilkan.';
  }

  if (product.type === 'digital') {
    try {
      const link = new URL(product.digital_link || '');
      if (link.protocol !== 'http:' && link.protocol !== 'https:') throw new Error('Invalid protocol');
    } catch {
      return 'Tautan akses produk digital belum valid. Ubah produk dan simpan tautan yang benar.';
    }
    return null;
  }

  if (product.type !== 'fisik') {
    return 'Jenis produk belum dikenali. Ubah dan simpan kembali data produk.';
  }

  if (!product.warehouse_id || !activeWarehouseIds.includes(product.warehouse_id)) {
    return 'Produk fisik belum memiliki gudang aktif. Pilih gudang aktif pada data produk sebelum ditampilkan.';
  }

  if (!Number.isSafeInteger(Number(product.weight_gram)) || Number(product.weight_gram) < 1) {
    return 'Berat produk belum valid. Isi berat minimal 1 gram sebelum ditampilkan.';
  }

  return null;
}
