'use client';
import {useState} from 'react';
type Person={id:string;name:string;role:string};
export function AdminAssignment({jobId,employees,assigned}:{jobId:string;employees:Person[];assigned:string[]}){
 const [ids,setIds]=useState(assigned),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function save(){
 setBusy(true);setMessage('');
 try{const r=await fetch('/api/admin/assign-job',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jobId,employeeIds:ids})});
 if(!r.ok)throw new Error('Could not save crew assignments');setMessage('Crew assignments saved.');}
 catch(e){setMessage(e instanceof Error?e.message:'Save failed.');}finally{setBusy(false);}
 }
 return <div><p className="muted">Assign crew members</p><div className="row-options">{employees.filter(e=>e.role==='employee').map(e=><label className="check-row" key={e.id}><input type="checkbox" checked={ids.includes(e.id)} onChange={x=>setIds(old=>x.target.checked?[...old,e.id]:old.filter(id=>id!==e.id))}/>{e.name}</label>)}</div>
 <button type="button" className="secondary" disabled={busy} onClick={save}>{busy?'Saving…':'Save assignments'}</button>{message&&<p role="status" className="muted">{message}</p>}</div>;
}
