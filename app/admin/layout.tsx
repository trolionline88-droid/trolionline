import type {ReactNode} from 'react';
import {redirect} from 'next/navigation';
import DashboardShell from '../../components/dashboard-shell';
import {createClient} from '../../lib/supabase/server';
export default async function AdminLayout({children}:{children:ReactNode}){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/masuk');
 const {data:isAdmin,error}=await db.rpc('current_user_is_admin');if(error||!isAdmin)redirect('/seller');
 return <DashboardShell role="admin">{children}</DashboardShell>;
}