import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function History(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active)redirect('/dashboard');
 const {data,error}=await supabase.from('submissions')
  .select('id,created_at,form_type,project_name,total,email_status,pdf_path,source_pdf_path,builder_po_number,completion_date,items')
  .order('created_at',{ascending:false}).limit(100);
 return <main><Link href="/dashboard">← Dashboard</Link><h1>Submission History</h1>
  <p>{profile.role==='admin'?'Showing recent submissions from the crew.':'Showing your recent submissions.'}</p>
  {error&&<p className="alert">Unable to load submissions. Verify the Phase 3 migration and permissions.</p>}
  <div className="history">{(data||[]).map(r=>{
   const items=Array.isArray(r.items)?r.items as Array<{additional?:boolean;completed?:boolean}>:[];
   const builderItems=items.filter(l=>!l.additional);
   const done=builderItems.filter(l=>l.completed).length;
   return <div className="card history-item" key={r.id}><div>
    <strong>{r.form_type.toUpperCase()} — {r.project_name}</strong>
    <p className="muted">{new Date(r.created_at).toLocaleString('en-US')} · ${Number(r.total).toFixed(2)} · Email: {r.email_status}</p>
    {r.builder_po_number&&<p className="muted">Builder PO: {r.builder_po_number} · Checked {done}/{builderItems.length} · Completion Date: {r.completion_date||'not entered'}</p>}
   </div><div className="actions">{r.pdf_path&&<a href={'/api/submissions/'+r.id+'/pdf'}>Completed PDF</a>}{r.source_pdf_path&&<a href={'/api/submissions/'+r.id+'/pdf?original=1'}>Original builder PO</a>}</div></div>;
  })}</div>{!error&&data?.length===0&&<p>No submissions yet.</p>}
 </main>;
}
