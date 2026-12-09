import type {ReactNode} from 'react';
import {redirect} from 'next/navigation';
import DashboardShell from '../../components/dashboard-shell';
import {createClient} from '../../lib/supabase/server';

export default async function SellerLayout({children}:{children:ReactNode}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/masuk');
 const {data}=await db.from('profiles').select('store_slug').eq('id',user.id).maybeSingle();
 const storeHref=data?.store_slug?'https://'+data.store_slug+'.trolionline.com':null;
 return <DashboardShell role="seller" storeHref={storeHref}>{children}</DashboardShell>;
}
