import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {JobChecklist} from '@/components/job-checklist';
export const dynamic='force-dynamic';
export default async function JobDetails({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();if(!profile?.active)redirect('/dashboard');
 const {data:job}=await db.from('jobs').select('*').eq('id',id).maybeSingle();if(!job)notFound();
 const [{data:lines},{data:checks},{data:extras},{data:returnItems}]=await Promise.all([
  db.from('job_scope_items').select('id,builder_line_number,description,quantity,unit,unit_price,amount').eq('job_id',id).order('sort_order'),
  db.from('job_completion_checks').select('scope_item_id').eq('job_id',id),
  db.from('job_additional_work').select('id,description,quantity,unit,estimated_unit_price').eq('job_id',id).order('created_at'),
  db.from('job_return_items').select('scope_item_id,reason,notes').eq('job_id',id)
 ]);
 return <main><Link href="/jobs">← Jobs</Link><div className="brand" style={{marginTop:20}}>CEDAR LAKE CARPENTRY</div>
 <h1>{job.subdivision} — Lot {job.lot}</h1><p>Builder PO #{job.builder_po_number} · {job.model_elevation}</p>
 <p>{job.project_address}</p><p><Link href={'/api/jobs/'+id+'/original'}>Download original builder PO</Link>{profile.role==='admin'&&<> · <a href={'/api/admin/jobs/'+id+'/clc-po'}>Download Cedar Lake PO</a></>}</p><JobChecklist jobId={id} subdivision={job.subdivision} lot={job.lot} lines={lines||[]} checked={(checks||[]).map(c=>c.scope_item_id)} additional={extras||[]} returnItems={returnItems||[]}/>
 <p className="muted">Builder-authorized amount: ${Number(job.authorized_total).toFixed(2)}. Crew-added work is tracked separately.</p>
 <Link href={'/forms/vpo?job='+encodeURIComponent(id)}>+ New VPO for this lot</Link>
 </main>;
}
