import { createAdminClient } from '../supabase/admin';
import { resolveFulfillmentOrigins } from '../commerce/fulfillment-origin';

export type CheckoutQuoteRate = {
  courier: string;
  service: string;
  serviceCode: string;
  price: number;
  estimatedDate: string;
  cargo: boolean;
  minimumWeightCargo: number;
  unsupportedCod: boolean;
  codFee: number;
};
export type CheckoutQuoteGroup = {
  warehouseId: string;
  warehouse: string;
  weightKg: number;
  weightGrams: number;
  quantity: number;
  estimates: CheckoutQuoteRate[];
};
export type CheckoutQuoteResult =
  | { ok: true; groups: CheckoutQuoteGroup[] }
  | { ok: false; status: number; error: string };

const COURIERS = new Map([
  ['jne','JNE'],['sicepat','SiCepat'],['sap','SAP'],['idexpress','iDexpress'],
  ['jt','J&T'],['jnt','J&T'],['ninja','Ninja'],['lion','Lion Parcel'],
  ['anteraja','AnterAja'],['pos','POS Indonesia'],['tiki','TIKI'],['wahana','Wahana'],
]);
function parseRates(payload: unknown): CheckoutQuoteRate[] {
  const data = (payload as {data?: unknown})?.data;
  const rows: Array<[string, Record<string, unknown>]> = Array.isArray(data)
    ? data.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map((x,i)=>[String(i),x])
    : data && typeof data === 'object'
      ? Object.entries(data as Record<string,unknown>).filter((x): x is [string,Record<string,unknown>] => !!x[1] && typeof x[1] === 'object')
      : [];
  return rows.map(([key,v]) => {
    const raw = String(v.courier || v.courier_name || v.courier_code || v.code || v.COURIER_CODE || v.COURIER_NAME || key);
    const cargo = /cargo$/i.test(raw) || /cargo$/i.test(key) || v.cargo === true;
    const base = raw.replace(/cargo$/i,'');
    const serviceCode = String(v.SERVICE_CODE || v.service_code || v.service || v.service_name || '');
    return {
      courier: COURIERS.get(base.toLowerCase()) || base.toUpperCase(),
      service: String(v.service || v.service_name || v.SERVICE_NAME || serviceCode || (cargo ? 'Cargo' : 'Reguler')),
      serviceCode,
      price: Number(cargo
        ? (v.cargoEstimatedSpecialPrice ?? v.cargoEstimatedPrice ?? v.estimatedSpecialPrice ?? v.estimatedPrice ?? v.price ?? 0)
        : (v.estimatedSpecialPrice ?? v.estimatedPrice ?? v.price ?? 0)),
      estimatedDate: String(v.estimatedDate || v.estimate_delivery || ''),
      cargo,
      minimumWeightCargo: Number(v.minimumWeightCargo || 0),
      unsupportedCod: v.unsupported_cod === true,
      codFee: Math.round(Number(v.codFee || 0)),
    };
  }).filter((x,i) => { const source=rows[i]?.[1]; return !!x.courier && x.courier !== 'UNKNOWN' && source?.unsupported !== true && source?.unsupportedPickup !== true && source?.unsupportedOriginSicepat !== true && source?.unsupportedOrigin !== true && Number.isFinite(x.price) && x.price > 0; });
}

export async function getStorefrontShippingQuotes(
  storeId: string,
  requested: Array<{productId: string; quantity: number}>,
  destinationId: string,
  codAmount: number | Record<string,number> = 0,
): Promise<CheckoutQuoteResult> {
  if (!/^[a-f0-9]{24}$/i.test(destinationId)) {
    return {ok:false,status:400,error:'Alamat tujuan belum cocok dengan katalog Mengantar. Pilih kelurahan dan kode pos yang memiliki tujuan Mengantar agar ongkir dapat dihitung.'};
  }
  const apiKey = process.env.MENGANTAR_API_KEY;
  if (!apiKey) return {ok:false,status:503,error:'Integrasi ongkir Mengantar belum diaktifkan.'};
  const admin = createAdminClient();
  const quantityByProduct = new Map<string,number>();
  for (const item of requested) quantityByProduct.set(item.productId,(quantityByProduct.get(item.productId)||0)+item.quantity);
  const ids = [...quantityByProduct.keys()];
  const {data: products,error: productError} = await admin.from('products')
    .select('id,owner_id,name,type,price,weight_gram,warehouse_id,source_dropship_product_id,is_active,allow_cod')
    .eq('owner_id',storeId).in('id',ids);
  if (productError || !products || products.length !== ids.length) {
    return {ok:false,status:409,error:'Data produk untuk menghitung ongkir belum lengkap.'};
  }
  if (products.some(p=>p.is_active !== true)) return {ok:false,status:409,error:'Salah satu produk sudah tidak aktif di toko.'};
  const physical = products.filter(p=>p.type !== 'digital');
  if (!physical.length) return {ok:true,groups:[]};
  const origins = await resolveFulfillmentOrigins(admin,storeId,products);
  if (!origins.ok) return {ok:false,status:409,error:origins.error};
  const warehouseIds = [...new Set(physical.map(p=>origins.warehouseByProductId.get(p.id)).filter((id):id is string=>!!id))];
  const {data: warehouses,error: warehouseError} = await admin.from('warehouses')
    .select('id,name,is_active,address_region_id,mengantar_address_id')
    .in('id',warehouseIds);
  if (warehouseError || !warehouses || warehouses.length !== warehouseIds.length) {
    return {ok:false,status:409,error:'Data gudang asal belum dapat diperiksa.'};
  }
  const groups: CheckoutQuoteGroup[] = [];
  for (const warehouseId of warehouseIds) {
    const warehouse = warehouses.find(w=>w.id===warehouseId);
    if (!warehouse || !warehouse.is_active || !warehouse.mengantar_address_id || !/^[a-f0-9]{24}$/i.test(warehouse.address_region_id || '')) {
      return {ok:false,status:409,error:'Gudang '+(warehouse?.name || '')+' belum aktif atau belum disinkronkan ke Mengantar.'};
    }
    const items = physical.filter(p=>origins.warehouseByProductId.get(p.id)===warehouseId);
    let grams = 0;
    let quantity = 0;
    for (const product of items) {
      const qty = quantityByProduct.get(product.id) || 0;
      const weight = Number(product.weight_gram || 0);
      if (!Number.isSafeInteger(weight) || weight <= 0) {
        return {ok:false,status:409,error:'Berat produk '+product.name+' belum diisi dengan benar dalam gram.'};
      }
      grams += weight * qty;
      quantity += qty;
    }
    const weightKg = Math.max(0.1,Math.ceil(grams/100)/10);
    const endpoint = new URL('https://api-public.mengantar.com/api/public/'+encodeURIComponent(apiKey)+'/order/estimate');
    // Mengantar estimate requires the address-search _id (PICKUP_AUTOFILL), not the saved pickup-address _id.
    endpoint.searchParams.set('origin_id',warehouse.address_region_id);
    endpoint.searchParams.set('destination_id',destinationId);
    endpoint.searchParams.set('courier','all');
    endpoint.searchParams.set('weight',String(weightKg));
    const response = await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(15000)});
    const payload = await response.json() as {success?:boolean;message?:string;data?:unknown};
    if (!response.ok || !payload.success || !payload.data) {
      return {ok:false,status:502,error:'Tarif dari gudang '+warehouse.name+' belum tersedia: '+(payload.message || 'Mengantar tidak dapat menghitung rute ini.')};
    }
    let estimates = parseRates(payload).filter(rate=>!rate.cargo || weightKg>=Math.max(0,rate.minimumWeightCargo));
    const groupCodGoodsValue = typeof codAmount === 'number'
      ? items.reduce((sum,product)=>sum+Number(product.price||0)*(quantityByProduct.get(product.id)||0),0)
      : Number(codAmount[warehouseId]||0);
    if (groupCodGoodsValue > 0 && physical.every(product => product.allow_cod === true)) {
      estimates = await Promise.all(estimates.map(async rate => {
        const codEndpoint = new URL(endpoint.toString());
        codEndpoint.searchParams.set('courier', rate.courier === 'J&T' ? 'JT' : rate.courier);
        codEndpoint.searchParams.set('COD_AMOUNT', String(Math.round(groupCodGoodsValue + rate.price)));
        try {
          const codResponse = await fetch(codEndpoint,{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000)});
          const codPayload = await codResponse.json() as {success?:boolean;data?:unknown};
          const codRate = parseRates(codPayload).find(candidate => candidate.courier.toLowerCase() === rate.courier.toLowerCase() && candidate.cargo === rate.cargo);
          return {...rate,unsupportedCod:!codResponse.ok || !codPayload.success || !codRate || codRate.unsupportedCod,codFee:codRate?.codFee || 0};
        } catch {
          return {...rate,unsupportedCod:true,codFee:0};
        }
      }));
    }
    if (!estimates.length) {
      return {ok:false,status:404,error:'Tidak ada kurir NON-COD yang melayani rute dari gudang '+warehouse.name+' ke alamat pembeli.'};
    }
    groups.push({warehouseId,warehouse:warehouse.name,weightKg,weightGrams:grams,quantity,estimates});
  }
  return {ok:true,groups};
}
