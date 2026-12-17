'use client';
import {useState} from 'react';
type Line={id:string;builder_line_number:string;description:string;quantity:number;unit:string;unit_price:number;amount:number};
type Additional={id:string;description:string;quantity:number;unit:string;estimated_unit_price:number|null};
export function JobChecklist({jobId,lines,checked,additional}:{jobId:string;lines:Line[];checked:string[];additional:Additional[]}){
 const [done,setDone]=useState(checked),[busy,setBusy]=useState<string|null>(null),[error,setError]=useState('');
 const [submitting,setSubmitting]=useState(false),[submitted,setSubmitted]=useState<{id:string;emailed:boolean;emailError?:string}|null>(null);
 const [extras,setExtras]=useState(additional),[description,setDescription]=useState(''),[adding,setAdding]=useState(false);
 async function toggle(id:string,value:boolean){
  setBusy(id);setError('');
  try{const r=await fetch('/api/jobs/'+jobId+'/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scopeItemId:id,checked:value})});
   if(!r.ok)throw new Error('Could not save this checkmark.');
   setDone(old=>value?[...old.filter(x=>x!==id),id]:old.filter(x=>x!==id));
  }catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setBusy(null);}
 }
 async function addExtra(){
  if(!description.trim())return;setAdding(true);setError('');
  try{const r=await fetch('/api/jobs/'+jobId+'/additional',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:description.trim()})});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Could not add work.');
   setExtras(old=>[...old,json.item]);setDescription('');
  }catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setAdding(false);}
 }
 async function submitChecklist(){
  setSubmitting(true);setError('');
  try{
   const r=await fetch('/api/jobs/'+jobId+'/complete',{method:'POST'});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Could not submit completed PO.');
   setSubmitted(json);
  }catch(e){setError(e instanceof Error?e.message:'Submission failed.');}
  finally{setSubmitting(false);}
 }
 return <div className="panel"><div className="topline"><h2>Builder Scope Checklist</h2><strong>{done.length} / {lines.length}</strong></div>
 <p className="muted">Check each item when its assigned work is complete. Changes are saved immediately and shared with the assigned crew.</p>
 {error&&<p className="alert" role="alert">{error}</p>}
 <div className="import-checklist">{lines.map(l=><div className="import-item" key={l.id}>
  <label className="check-row"><input type="checkbox" checked={done.includes(l.id)} disabled={busy!==null} onChange={e=>void toggle(l.id,e.target.checked)}/>
   <span><strong>{l.builder_line_number}</strong> — {l.description}<small>Quantity: {l.quantity} {l.unit} · Amount: ${Number(l.amount).toFixed(2)}</small></span>
  </label></div>)}</div>
 <h2>Work missing from the builder PO</h2><p className="muted">Add extra work here, then create a VPO for the same lot if needed.</p>
 {extras.map(x=><div key={x.id} className="line-editor">{x.description}</div>)}
 <label htmlFor="extra-desc">Description of missing work</label><textarea id="extra-desc" rows={2} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. Notch 3 stair stringers"/>
 <button className="secondary" disabled={adding||!description.trim()} type="button" onClick={()=>void addExtra()}>{adding?'Adding…':'+ Add missing work'}</button>
 {submitted?<div role="status" className="line-editor"><strong>{submitted.emailed?'Completed PO submitted and emailed.':'Completed PO saved. Office email needs attention.'}</strong><p>Submission reference: {submitted.id}</p>{submitted.emailError&&<p className="alert">{submitted.emailError}</p>}</div>:<div><h2>End-of-day submission</h2><p className="muted">Review any unchecked items and missing work. Submit to create the completed PO PDF and notify the office.</p><button type="button" disabled={submitting||busy!==null} className="full" onClick={()=>void submitChecklist()}>{submitting?'Submitting…':`Submit checklist (${done.length}/${lines.length} done)`}</button></div>}
 </div>;
}
