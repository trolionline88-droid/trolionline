import type {ReactNode} from 'react';
import {redirect} from 'next/navigation';
import DashboardShell from '../../components/dashboard-shell';
import SellerPickupAutoSync from '../../components/seller-pickup-auto-sync';
import {createClient} from '../../lib/supabase/server';

export default async function SellerLayout({children}:{children:ReactNode}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data}=await db.from('profiles').select('store_slug,domain_type,custom_domain,domain_status,seller_status').eq('id',user.id).maybeSingle();
 if(data && ['submitted','under_review','revision_required','rejected','draft'].includes(data.seller_status||''))redirect('/status-pendaftaran');
 const storeHost=data?.domain_type==='custom'&&data.domain_status==='active'&&data.custom_domain?data.custom_domain:data?.store_slug?data.store_slug+'.trolionline.com':null;
 const storeHref=storeHost?'https://'+storeHost:null;
 return <DashboardShell role="seller" storeHref={storeHref}><SellerPickupAutoSync />{children}</DashboardShell>;
}
