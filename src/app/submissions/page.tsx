import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function History(){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();if(!profile?.active)redirect('/dashboard');
 const {data,error}=await supabase.from('submissions').select('id,created_at,form_type,project_name,total,email_status,pdf_path').order('created_at',{ascending:false}).limit(100);
 return <main><Link href="/dashboard">← Dashboard</Link><h1>Submission History</h1><p>{profile.role==='admin'?'Showing recent submissions from the crew.':'Showing your recent submissions.'}</p>{error&&<p className="alert">Unable to load submissions. Check the database migration and permissions.</p>}<div className="history">{(data||[]).map(r=><div className="card history-item" key={r.id}><div><strong>{r.form_type.toUpperCase()} — {r.project_name}</strong><p className="muted">{new Date(r.created_at).toLocaleString('en-US')} · ${Number(r.total).toFixed(2)}</p><span className="muted">Email: {r.email_status}</span></div>{r.pdf_path&&<a href={'/api/submissions/'+r.id+'/pdf'}>Download PDF</a>}</div>)}</div>{!error&&data?.length===0&&<p>No submissions yet.</p>}</main>;
}
