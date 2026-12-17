import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {ImportBuilderPo} from '@/components/import-builder-po';
export const dynamic='force-dynamic';
export default async function BuilderImport(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('active').eq('id',user.id).maybeSingle();
 if(!profile?.active)redirect('/dashboard');
 return <main><Link href="/dashboard">← Dashboard</Link><div className="brand" style={{marginTop:24}}>CEDAR LAKE CARPENTRY</div><h1>Import Builder PO</h1><p>Upload a Robertson Brothers PO and review the prefilled checklist before submitting it to the office.</p><ImportBuilderPo/></main>;
}
