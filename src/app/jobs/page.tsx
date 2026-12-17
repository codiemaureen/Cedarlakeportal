import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function Jobs(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();if(!profile?.active)redirect('/dashboard');
 const {data:jobs,error}=await db.from('jobs').select('id,subdivision,lot,builder_po_number,scheduled_start,status').neq('status','archived').order('scheduled_start',{ascending:true,nullsFirst:false}).limit(150);
 return <main><Link href="/dashboard">← Dashboard</Link><h1>{profile.role==='admin'?'All Jobs':'My Jobs'}</h1><p>Open a job to complete the builder checklist or create a VPO for that lot.</p>
 {error&&<p className="alert">Could not load job assignments.</p>}
 <div className="history">{(jobs||[]).map(j=><Link className="card tile" href={'/jobs/'+j.id} key={j.id}><h2>{j.subdivision} — Lot {j.lot||'—'}</h2><p>Builder PO {j.builder_po_number}{j.scheduled_start?' · '+new Date(j.scheduled_start).toLocaleString('en-US'):''}</p><strong>Open job →</strong></Link>)}</div>
 {!error&&jobs?.length===0&&<div className="panel"><p>No jobs assigned yet. Contact the office if you expect a job here.</p></div>}
 </main>;
}
