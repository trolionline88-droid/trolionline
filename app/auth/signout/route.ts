import {NextResponse} from 'next/server';
import {createClient} from '../../../lib/supabase/server';

export async function POST(request:Request){
 const db=await createClient();
 await db.auth.signOut();
 const destination=new URL('/',request.url);
 const hostname=destination.hostname.toLowerCase();
 if(hostname.endsWith('.trolionline.com')) destination.hostname='trolionline.com';
 destination.search='';
 destination.hash='';
 return NextResponse.redirect(destination,303);
}
