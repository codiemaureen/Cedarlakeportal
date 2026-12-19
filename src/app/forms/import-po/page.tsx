import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {AdminImportPo} from '@/components/admin-import-po';
export const dynamic='force-dynamic';
export default async function BuilderImport(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')redirect('/dashboard');
 return <main><Link href="/dashboard">← Dashboard</Link><div className="brand" style={{marginTop:24}}>CEDAR LAKE CARPENTRY</div><h1>Admin · Import Builder PO</h1><p>Select the builder, then upload its PO to create a job with the correct builder-specific field mapping.</p><AdminImportPo/></main>;
}
