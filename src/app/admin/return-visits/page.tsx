import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
const reasons:Record<string,string>={materials_missing:'Materials missing',area_not_ready:'Area not ready',shoe_hardware:'Shoe & Hardware',other:'Other'};
export default async function ReturnVisits(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')redirect('/dashboard');
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return <main><p className="alert">Server configuration missing.</p></main>;
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:jobs,error}=await admin.from('jobs').select('id,subdivision,lot,builder_po_number,status').neq('status','archived').order('created_at',{ascending:false}).limit(200);
 if(error)return <main><p className="alert">Unable to load jobs.</p></main>;
 const ids=(jobs||[]).map(j=>j.id);
 if(!ids.length)return <main><Link href="/admin">← Admin</Link><h1>Return Visits</h1><p>No jobs have been imported yet.</p></main>;
 const [{data:items},{data:checks},{data:blockers},{data:submitted}]=await Promise.all([
  admin.from('job_scope_items').select('id,job_id,builder_line_number,description').in('job_id',ids),
  admin.from('job_completion_checks').select('scope_item_id').in('job_id',ids),
  admin.from('job_return_items').select('scope_item_id,reason,notes').in('job_id',ids),
  admin.from('submissions').select('job_id').in('job_id',ids).eq('form_type','po')
 ]);
 const finished=new Set((checks||[]).map(c=>c.scope_item_id));
 const blocked=new Map((blockers||[]).map(x=>[x.scope_item_id,x]));
 const remaining=(items||[]).filter(x=>!finished.has(x.id));
 const reportedJobs=new Set((submitted||[]).map(s=>s.job_id));
 const flaggedItems=new Set((blockers||[]).map(b=>b.scope_item_id));
 const groups=(jobs||[]).map(j=>({job:j,items:remaining.filter(x=>x.job_id===j.id)})).filter(x=>x.items.length&&(reportedJobs.has(x.job.id)||x.items.some(item=>flaggedItems.has(item.id))));
 return <main><Link href="/admin">← Admin Dashboard</Link><h1>Return Visits</h1>
 <p>Incomplete builder PO work, organized by subdivision and lot. Use these notes when planning another visit in Google Calendar.</p>
 <div className="history">{groups.map(({job,items:pending})=><div className="card" key={job.id}>
  <div className="topline"><div><h2>{job.subdivision} — Lot {job.lot}</h2><p className="muted">PO {job.builder_po_number} · {pending.length} incomplete item{pending.length===1?'':'s'}</p></div><Link href={'/jobs/'+job.id}>Open job</Link></div>
  {pending.map(item=>{const blocker=blocked.get(item.id);return <div key={item.id} className="line-editor">
   <strong>{item.builder_line_number} — {item.description}</strong>
   <p className="muted">{blocker?(reasons[blocker.reason]||blocker.reason):'Reason not reported'}{blocker?.notes?' · '+blocker.notes:''}</p>
  </div>})}
 </div>)}</div>
 {!groups.length&&<p>All imported builder scope items are marked complete.</p>}
 </main>;
}
