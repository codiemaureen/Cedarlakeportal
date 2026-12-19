'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
type Job={id:string;subdivision:string;lot:string;google_calendar_event_id:string|null};
export function CalendarLink({uid,jobs}:{uid:string;jobs:Job[]}){
 const router=useRouter();const current=jobs.find(j=>j.google_calendar_event_id===uid)?.id||'';
 const [jobId,setJobId]=useState(current),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){
  if(!jobId)return;setBusy(true);setError('');
  try{const r=await fetch('/api/admin/link-calendar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jobId,eventUid:uid})});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Unable to link event');router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Unable to link event');}finally{setBusy(false);}
 }
 return <div><label htmlFor={'event-'+uid.replace(/[^a-zA-Z0-9-]/g,'')}>Link to a builder PO / lot</label>
 <select id={'event-'+uid.replace(/[^a-zA-Z0-9-]/g,'')} value={jobId} onChange={e=>setJobId(e.target.value)} style={{width:'100%',maxWidth:420,padding:10,borderRadius:8}}>
  <option value="">Select an imported job</option>{jobs.map(j=><option value={j.id} key={j.id}>{j.subdivision} — Lot {j.lot}</option>)}
 </select>
 <button className="secondary" type="button" disabled={busy||!jobId||jobId===current} onClick={save}>{busy?'Saving…':'Link event'}</button>{error&&<p className="alert">{error}</p>}
 </div>;
}
