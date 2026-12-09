import type {ReactNode} from 'react';
import {redirect} from 'next/navigation';
import DashboardShell from '../../components/dashboard-shell';
import {createClient} from '../../lib/supabase/server';

export default async function SellerLayout({children}:{children:ReactNode}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data}=await db.from('profiles').select('store_slug,domain_type,custom_domain,domain_status').eq('id',user.id).maybeSingle();
 const storeHost=data?.domain_type==='custom'&&data.domain_status==='active'&&data.custom_domain?data.custom_domain:data?.store_slug?data.store_slug+'.trolionline.com':null;
 const storeHref=storeHost?'https://'+storeHost:null;
 return <DashboardShell role="seller" storeHref={storeHref}>{children}</DashboardShell>;
}
