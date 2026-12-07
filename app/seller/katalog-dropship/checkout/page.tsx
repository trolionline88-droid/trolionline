import DropshipCheckout from './checkout-client';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{product?:string;qty?:string;price?:string}>}){
 const params=await searchParams;
 return <DropshipCheckout productId={params.product||''} initialQty={params.qty||'1'} initialPrice={params.price||''}/>;
}
