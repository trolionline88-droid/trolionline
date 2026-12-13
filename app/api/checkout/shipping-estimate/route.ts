import {NextResponse} from 'next/server';
import {createAdminClient} from '../../../../lib/supabase/admin';
import {getStorefrontShippingQuotes} from '../../../../lib/mengantar/checkout-estimate';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request:Request) {
  try {
    const body=await request.json();
    const slug=String(body.storeSlug||'').toLowerCase();
    const destinationId=String(body.destinationId||'');
    const items: Array<{productId:string;quantity:number}>=Array.isArray(body.items)?body.items.map((x:unknown)=>({
      productId:String((x as {productId?:unknown})?.productId||''),
      quantity:Number((x as {quantity?:unknown})?.quantity),
    })):[];
    if (!/^[a-z0-9-]{2,60}$/.test(slug) || !/^[a-f0-9]{24}$/i.test(destinationId) ||
      !items.length || items.length>30 ||
      items.some(x=>!x.productId || !Number.isInteger(x.quantity) || x.quantity<1 || x.quantity>100)) {
      return NextResponse.json({error:'Data alamat atau produk untuk menghitung ongkir tidak valid.'},{status:400});
    }
    const admin=createAdminClient();
    const {data:store,error}=await admin.from('profiles')
      .select('id,seller_status,membership_status,membership_expires_at')
      .eq('store_slug',slug).maybeSingle();
    if (error || !store || store.seller_status!=='active' || store.membership_status!=='active' ||
      !store.membership_expires_at || new Date(store.membership_expires_at)<=new Date()) {
      return NextResponse.json({error:'Toko sedang tidak menerima pesanan.'},{status:404});
    }
    const quantities=new Map<string,number>();
    for(const item of items)quantities.set(item.productId,(quantities.get(item.productId)||0)+item.quantity);
    const normalizedItems=[...quantities].map(([productId,quantity])=>({productId,quantity}));
    if(normalizedItems.some(item=>item.quantity>3000))return NextResponse.json({error:'Jumlah produk terlalu banyak untuk dihitung ongkirnya.'},{status:400});
    const codAmount=Number(body.codAmount||0);
    if(!Number.isSafeInteger(codAmount)||codAmount<0||codAmount>1000000000)return NextResponse.json({error:'Nilai barang untuk menghitung biaya COD tidak valid.'},{status:400});
    const result=await getStorefrontShippingQuotes(store.id,normalizedItems,destinationId,codAmount);
    if (!result.ok) return NextResponse.json({error:result.error},{status:result.status});
    return NextResponse.json({data:result.groups},{headers:{'Cache-Control':'private, no-store'}});
  } catch(error) {
    console.error('Storefront Mengantar estimate failed',error);
    return NextResponse.json({error:'Tarif Mengantar belum dapat dihitung. Silakan coba kembali.'},{status:502});
  }
}
