import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SubmissionForm } from '@/components/submission-form';
export const dynamic='force-dynamic';
export default async function FormPage({params}:{params:Promise<{type:string}>}){
 const {type}=await params;if(type!=='po'&&type!=='vpo')notFound();
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||(type==='po'&&profile.role!=='admin'))redirect('/dashboard');
 return <main><a href="/dashboard">← Dashboard</a><div className="brand" style={{marginTop:24}}>CEDAR LAKE CARPENTRY</div><h1>{type==='po'?'Purchase Order':'Vendor Purchase Order'}</h1><p>Enter project details and each line item. You will review the details before submitting.</p><SubmissionForm type={type}/></main>;
}
