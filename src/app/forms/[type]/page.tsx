import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SubmissionForm } from '@/components/submission-form';
export const dynamic='force-dynamic';
export default async function FormPage({params,searchParams}:{params:Promise<{type:string}>;searchParams:Promise<{job?:string}>}){
 const {type}=await params;if(type!=='po'&&type!=='vpo')notFound();
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||(type==='po'&&profile.role!=='admin'))redirect('/dashboard');
 const {job:jobId}=await searchParams;
 let initial: {project:string;address:string;lot:string;superintendent:string;superPhone:string;lines:Array<{description:string;quantity:string;unit:string;unitPrice:string}>}|undefined;
 if(type==='vpo'&&jobId){
  const {data:job}=await supabase.from('jobs').select('id,subdivision,project_address,lot,superintendent,superintendent_phone').eq('id',jobId).maybeSingle();
  if(!job)redirect('/jobs');
  const {data:extras}=await supabase.from('job_additional_work').select('description,quantity,unit,estimated_unit_price').eq('job_id',job.id).is('vpo_submission_id',null);
  initial={project:job.subdivision,address:job.project_address,lot:job.lot,superintendent:job.superintendent,superPhone:job.superintendent_phone,lines:(extras||[]).map(x=>({description:x.description,quantity:String(x.quantity),unit:x.unit,unitPrice:String(x.estimated_unit_price||0)}))};
 }
 return <main><a href="/dashboard">← Dashboard</a><div className="brand" style={{marginTop:24}}>CEDAR LAKE CARPENTRY</div><h1>{type==='po'?'Purchase Order':'Vendor Purchase Order'}</h1><p>Enter project details and each line item. You will review the details before submitting.</p><SubmissionForm type={type} initial={initial} jobId={type==='vpo'?jobId:undefined}/></main>;
}
