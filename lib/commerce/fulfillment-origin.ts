import type { createAdminClient } from '../supabase/admin';

type AdminClient = ReturnType<typeof createAdminClient>;
export type FulfillmentOriginProduct = {
  id: string;
  warehouse_id: string | null;
  source_dropship_product_id?: string | null;
  type?: string | null;
};
export type FulfillmentWarehouse = {
  id: string;
  owner_id: string | null;
  kind: string | null;
  is_active: boolean;
};
export type FulfillmentOriginResult =
  | { ok: true; warehouseByProductId: Map<string,string>; warehouses: FulfillmentWarehouse[] }
  | { ok: false; error: string };

/**
 * Resolve the shipping origin without weakening products' composite warehouse/owner FK.
 * Seller-owned products use products.warehouse_id. Imported dropship products use
 * dropship_products.warehouse_id, which must point to an active admin supplier warehouse.
 */
export async function resolveFulfillmentOrigins(
  admin: AdminClient,
  storeId: string,
  products: FulfillmentOriginProduct[],
): Promise<FulfillmentOriginResult> {
  const physical = products.filter(product => product.type !== 'digital');
  const sourceIds = [...new Set(physical.map(product => product.source_dropship_product_id).filter((id): id is string => !!id))];
  const sourceById = new Map<string,{warehouse_id:string|null;is_active:boolean}>();
  if (sourceIds.length) {
    const {data,error} = await admin.from('dropship_products').select('id,warehouse_id,is_active').in('id',sourceIds);
    if (error || !data || data.length !== sourceIds.length) return {ok:false,error:'Data sumber produk dropship belum dapat diperiksa.'};
    for (const source of data) sourceById.set(source.id,{warehouse_id:source.warehouse_id,is_active:source.is_active===true});
  }
  const warehouseByProductId = new Map<string,string>();
  for (const product of physical) {
    if (product.source_dropship_product_id) {
      const source = sourceById.get(product.source_dropship_product_id);
      if (!source || !source.is_active || !source.warehouse_id) return {ok:false,error:'Produk dropship belum memiliki supplier aktif dan gudang asal yang valid.'};
      warehouseByProductId.set(product.id,source.warehouse_id);
    } else if (product.warehouse_id) {
      warehouseByProductId.set(product.id,product.warehouse_id);
    } else {
      return {ok:false,error:'Salah satu produk fisik belum memiliki gudang asal.'};
    }
  }
  const warehouseIds = [...new Set(warehouseByProductId.values())];
  if (!warehouseIds.length) return {ok:true,warehouseByProductId,warehouses:[]};
  const {data,error} = await admin.from('warehouses').select('id,owner_id,kind,is_active').in('id',warehouseIds);
  if (error || !data || data.length !== warehouseIds.length) return {ok:false,error:'Data gudang asal belum dapat diperiksa.'};
  const warehouses = data as FulfillmentWarehouse[];
  const warehouseMap = new Map(warehouses.map(warehouse => [warehouse.id,warehouse]));
  for (const product of physical) {
    const warehouseId = warehouseByProductId.get(product.id);
    const warehouse = warehouseId ? warehouseMap.get(warehouseId) : null;
    const validOwner = product.source_dropship_product_id
      ? warehouse?.owner_id === null && warehouse?.kind === 'supplier'
      : warehouse?.owner_id === storeId;
    if (!warehouse || !warehouse.is_active || !validOwner) {
      return {ok:false,error:product.source_dropship_product_id
        ? 'Gudang supplier untuk produk dropship tidak aktif atau tidak cocok dengan data supplier admin.'
        : 'Gudang asal produk toko tidak aktif atau bukan milik toko ini.'};
    }
  }
  return {ok:true,warehouseByProductId,warehouses};
}
