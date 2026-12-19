import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SignOut } from '@/components/sign-out';
export const dynamic='force-dynamic';
export default async function Dashboard(){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('full_name,role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active)return <main><div className="panel"><h1>Account not active</h1><p>Please contact the office for access.</p><SignOut/></div></main>;
 const {data:pendingLots,error:returnCountError}=profile.role==='admin'
  ?await supabase.from('job_return_items').select('job_id').limit(10000)
  :{data:null,error:null};
 const returnLotCount=returnCountError?null:new Set((pendingLots||[]).map(item=>item.job_id)).size;
 return <main><div className="topline"><div className="brand">CEDAR LAKE CARPENTRY</div><SignOut/></div><h1>{profile.role==='admin'?'Office Dashboard':'My Jobs & Forms'}</h1><p>Welcome, {profile.full_name}. Select a form to fill out and submit. You may submit multiple forms each day.</p>{profile.role==='admin'&&<Link className="card tile return-visits-card" href="/admin/return-visits">
  <div className="topline"><div><h2>Return Visits</h2><p>Review unfinished work and reasons crews need to revisit a lot.</p></div>
  <div className="return-count">{returnLotCount===null?'—':returnLotCount}<small>lots flagged</small></div></div>
  <strong>Review return visits →</strong>
 </Link>}
 <div className="cards">
 <Link className="card tile" href="/jobs"><h2>{profile.role==='admin'?'All Jobs':'My Assigned Jobs'}</h2><p>Open job checklists and verify completed work.</p><strong>View jobs →</strong></Link>
 <Link className="card tile" href="/schedule"><h2>Schedule</h2><p>View upcoming job dates.</p><strong>View schedule →</strong></Link>
 {profile.role==='admin'&&<Link className="card tile" href="/admin"><h2>Manage Jobs</h2><p>Publish builder POs and assign crews.</p><strong>Office dashboard →</strong></Link>}{profile.role==='admin'&&<Link className="card tile" href="/forms/import-po"><h2>Import Builder PO</h2><p>Upload a Robertson Brothers PDF and check off the builder scope.</p><strong>Upload PDF →</strong></Link>}{profile.role==='admin'&&<Link className="card tile" href="/forms/po"><h2>Purchase Order</h2><p>Complete a PO and send it to the office.</p><strong>New PO →</strong></Link>}<Link className="card tile" href="/forms/vpo"><h2>Vendor Purchase Order</h2><p>Record extra work or vendor items.</p><strong>New VPO →</strong></Link><Link className="card tile" href="/submissions"><h2>Submission History</h2><p>Review and download submitted PDFs.</p><strong>View forms →</strong></Link></div>{profile.role==='admin'&&<p className="muted">Administrator: history includes submissions from all crew members.</p>}</main>;
}
