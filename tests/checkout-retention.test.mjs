import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync('app/api/checkout/route.ts', 'utf8');

test('failed checkout attempts retain an auditable cancelled order instead of deleting it', () => {
  assert.doesNotMatch(route, /from\('orders'\)\.delete\(/);
  assert.match(route, /status:'cancelled',note:'Checkout otomatis dibatalkan karena stok berubah/);
  assert.match(route, /status:'cancelled',note:'Checkout otomatis dibatalkan karena tautan akses/);
  assert.match(route, /order_checkout_stock_rejected/);
  assert.match(route, /order_checkout_token_failed/);
});

test('a checkout token failure releases the stock reservation before leaving the order cancelled', () => {
  const release = route.indexOf("from('order_stock_reservations').update({released_at:new Date().toISOString()})");
  const cancel = route.indexOf("status:'cancelled',note:'Checkout otomatis dibatalkan karena tautan akses");
  assert.ok(release >= 0, 'reservation release must be present');
  assert.ok(cancel > release, 'order cancellation follows reservation release');
  assert.match(route, /stock_released:!releaseError/);
});

test('stock reservation failure does not expose an order access token', () => {
  assert.match(route, /if\(reservationError\)[\s\S]*?status:409/);
  assert.match(route, /return NextResponse\.json\(\{ok:true,id:order\.id,code:order\.code,total:order\.total,discount,trackingToken:accessToken\}\)/);
});


test('digital checkout does not require a physical address or warehouse and still reserves through the shared order flow', () => {
  assert.match(route, /const physicalProducts=\(products\|\|\[\]\)\.filter\(p=>p\.type!=='digital'\)/);
  assert.match(route, /if\(hasPhysical&&\(!buyerAddress\|\|!validBuyerRegion/);
  assert.match(route, /const initialStatus='awaiting_payment'/);
  assert.match(route, /product_type:byId\.get\(item\.product_id\)\?\.type==='digital'\?'digital':'fisik'/);
  assert.match(route, /admin\.rpc\('reserve_order_stock'/);
});

test('private order page exposes digital links only after verified payment and a valid access token', () => {
  const page = readFileSync('app/pesanan/[code]/page.tsx', 'utf8');
  assert.match(page, /if\s*\(!token\s*\|\|\s*token\.length\s*<\s*40/);
  assert.match(page, /if\(order\.payment_status==='verified'\)/);
  assert.match(page, /digital_link/);
  assert.match(page, /order\.payment_status==='verified'&&digitalProducts\.length>0/);
  assert.doesNotMatch(route, /return NextResponse\.json\(\{[^}]*digital_link/);
});

test('checkout page distinguishes digital products and skips physical stock checks for them', () => {
  const page = readFileSync('app/toko/[slug]/checkout/page.tsx', 'utf8');
  assert.match(page, /select\('id,type,warehouse_id,source_dropship_product_id,allow_cod'\)/);
  assert.match(page, /setupWarnings=\{setupWarnings\}/);
  assert.match(page, /select\('id,reseller_tiers,reseller_price,reseller_min_qty'\)/);
  assert.match(page, /parseWholesaleTiers\(rules\?\.reseller_tiers,basePrice\)/);
  assert.match(page, /productType:\(typeById\.get\(p\.id\)==='digital'\?'digital':'fisik'\)/);
  assert.match(page, /x\.productType==='fisik'&&x\.quantity>x\.stock/);
});


test('public storefront classifies products using private product metadata without selecting digital links', () => {
  const page = readFileSync('app/toko/[slug]/page.tsx', 'utf8');
  assert.match(page, /select\('id,type,warehouse_id,source_dropship_product_id,marketplace_links,reseller_tiers,show_reseller_price'\)/);
  assert.match(page, /resellerTiers:p\.show_reseller_price&&Array\.isArray\(p\.reseller_tiers\)/);
  assert.match(page, /productType:\(meta\?\.type==='digital'\?'digital':'fisik'\)/);
  assert.match(page, /if\(productTypesError\|\|\(productTypes\|\|\[\]\)\.length!==base\.length\)notFound\(\)/);
  assert.doesNotMatch(page, /digital_link/);
});


test('admin shipping queue identifies digital-only orders and does not show shipping actions', () => {
  const page = readFileSync('app/admin/pengiriman/page.tsx', 'utf8');
  assert.match(page, /o\.items\.every\(\(item:any\)=>item\.product_type==='digital'\)/);
  assert.match(page, /Pesanan produk digital/);
  assert.match(page, /o\.items\.some\(\(item:any\)=>item\.product_type!=='digital'\)/);
});


test('seller order dashboard does not request shipping for digital-only orders', () => {
  const page = readFileSync('app/seller/pesanan/page.tsx', 'utf8');
  assert.match(page, /o\.items\.some\(item=>item\.product_type!=='digital'\)\?/);
  assert.match(page, /Tidak memerlukan alamat, ongkir, kurir, atau nomor resi/);
  assert.match(page, /o\.items\.some\(item=>item\.product_type!=='digital'\)&&o\.status==='awaiting_shipping_quote'/);
});


test('digital-only private order summary hides shipping and insurance rows', () => {
  const page = readFileSync('app/pesanan/[code]/page.tsx', 'utf8');
  assert.match(page, /!digitalOnly&&<>/);
  assert.match(page, /<span>Ongkos kirim<\/span>/);
  assert.match(page, /<span>Asuransi<\/span>/);
});


test('mixed physical and digital orders quote shipping only for physical products', () => {
  const route = readFileSync('app/api/seller/mengantar/estimate/route.ts', 'utf8');
  assert.match(route, /if\(product\?\.type==='digital'\)continue/);
  assert.match(route, /if\(grouped\.size===0\)return \{error:'Pesanan ini hanya berisi produk digital/);
  assert.match(route, /order\.status!=='awaiting_shipping_quote'/);
});


test('physical checkout requires a verified Mengantar destination before charging shipping', () => {
  assert.match(route, /buyerRegion\.id===''&&buyerRegion\.destinationCode===''&&buyerRegion\.originCode===''/);
  assert.match(route, /from\('indonesia_regions'\)\.select\('code,name,level'\)\.in\('code',codes\)/);
  assert.match(route, /chain\.length===4&&chain\.every\(Boolean\)/);
  assert.match(route, /administrativeRegionValid=![\s\S]*clean\(chain\[3\]\?\.name\)===clean\(buyerRegion\.village\)/);
  assert.match(route, /if\(!providerRegionValid\)return NextResponse\.json\(\{error:'Alamat tujuan belum memiliki ID tujuan Mengantar yang valid/);
  assert.match(route, /getStorefrontShippingQuotes\(store\.id/);
  assert.match(route, /from\('order_shipments'\)\.insert/);
  assert.match(route, /buyer_address_region_id:hasPhysical\?\(String\(buyerRegion!\.id\|\|''\)\|\|null\):null/);
  assert.match(route, /addressRegionId:buyerRegion!\.id\|\|null/);
});
