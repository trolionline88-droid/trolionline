import type {ReactNode} from 'react';
import DashboardShell from '../../components/dashboard-shell';
import {createClient} from '../../lib/supabase/server';

export default async function SellerLayout({children}:{children:ReactNode}){
 const db=await createClient();
 const {data:{user}}=await db.auth.getUser();
 let storeHref:string|null=null;
 if(user){const {data}=await db.from('profiles').select('store_slug').eq('id',user.id).maybeSingle();if(data?.store_slug)storeHref='/toko/'+data.store_slug;}
 return <DashboardShell role="seller" storeHref={storeHref}>{children}</DashboardShell>;
}
