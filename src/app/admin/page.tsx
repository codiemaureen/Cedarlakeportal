import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
import {AdminAssignment} from '@/components/admin-assignment';
import {AdminPoTemplate} from '@/components/admin-po-template';
export const dynamic='force-dynamic';
export default async function AdminDashboard(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')redirect('/dashboard');
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return <main><p className="alert">Server-side Supabase key is not configured in Netlify.</p></main>;
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const [{data:jobs},{data:employees},{data:assignments}]=await Promise.all([
  admin.from('jobs').select('id,subdivision,lot,builder_po_number,scheduled_start,status').order('created_at',{ascending:false}).limit(150),
  admin.from('profiles').select('id,full_name,role,active').eq('active',true).order('full_name'),
  admin.from('job_assignments').select('job_id,employee_id')
 ]);
 return <main><Link href="/dashboard">← Dashboard</Link><h1>Office · Job Management</h1>
 <p>Only administrators can import POs and assign crews. Crew members open the assigned job and check off the builder scope.</p>
 <p><Link href="/forms/import-po">+ Import builder PO</Link> · <Link href="/schedule">Crew schedule</Link> · <Link href="/admin/return-visits">Return visits / incomplete work</Link></p>
 <AdminPoTemplate/>
 <div className="history">{(jobs||[]).map(j=><div className="card" key={j.id}>
  <div className="topline"><div><strong>{j.subdivision} — Lot {j.lot||'—'}</strong><p className="muted">PO {j.builder_po_number}{j.scheduled_start?' · '+new Date(j.scheduled_start).toLocaleDateString('en-US'):''}</p></div><div className="actions"><Link href={'/jobs/'+j.id}>Open checklist</Link><a href={'/api/admin/jobs/'+j.id+'/clc-po'}>Download CLC PO</a></div></div>
  <AdminAssignment jobId={j.id} employees={(employees||[]).map(e=>({id:e.id,name:e.full_name,role:e.role}))} assigned={(assignments||[]).filter(a=>a.job_id===j.id).map(a=>a.employee_id)}/>
 </div>)}</div>{jobs?.length===0&&<p>No builder POs yet. Import one to create the first job.</p>}
 </main>;
}
