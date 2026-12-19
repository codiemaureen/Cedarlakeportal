'use client';
import {useRef,useState} from 'react';
type Line={id:string;builder_line_number:string;description:string;quantity:number;unit:string;unit_price:number;amount:number};
type Additional={id:string;description:string;quantity:number;unit:string;estimated_unit_price:number|null};
export function JobChecklist({jobId,lines,checked,additional}:{jobId:string;lines:Line[];checked:string[];additional:Additional[]}){
 const [done,setDone]=useState(checked),[error,setError]=useState('');
 const [savingIds,setSavingIds]=useState<string[]>([]);
 // Keep requested and confirmed states separate so fast repeated taps never reverse the final result.
 const desiredRef=useRef(new Set(checked));
 const confirmedRef=useRef(new Set(checked));
 const inFlightRef=useRef(new Set<string>());
 const [unsavedIds,setUnsavedIds]=useState<string[]>([]);
 const [saveError,setSaveError]=useState('');
 const [submitting,setSubmitting]=useState(false),[submitted,setSubmitted]=useState<{id:string;emailed:boolean;emailError?:string}|null>(null);
 const [extras,setExtras]=useState(additional),[description,setDescription]=useState(''),[adding,setAdding]=useState(false);
 function syncSaving(){
  setSavingIds(Array.from(inFlightRef.current));
 }
 async function persist(id:string){
  if(inFlightRef.current.has(id))return;
  inFlightRef.current.add(id);
  setUnsavedIds(old=>old.filter(x=>x!==id));
  syncSaving();
  let failed=false;
  try{
   // Requests for the same item are serialized. Different items save concurrently.
   // The last local selection wins, even if an older request finishes later.
   while(desiredRef.current.has(id)!==confirmedRef.current.has(id)){
    const value=desiredRef.current.has(id);
    const response=await fetch('/api/jobs/'+jobId+'/check',{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({scopeItemId:id,checked:value})
    });
    if(!response.ok)throw new Error('Could not save one or more checkmarks.');
    if(value)confirmedRef.current.add(id);else confirmedRef.current.delete(id);
   }
  }catch{
   failed=true;
   // Keep the crew member's selection visible, but flag it as not saved.
   setUnsavedIds(old=>old.includes(id)?old:[...old,id]);
   setSaveError('Some checkmarks were not saved. Check your connection, then tap Retry saves.');
  }finally{
   inFlightRef.current.delete(id);
   syncSaving();
   // Taps made while the request was running are still preserved.
   if(!failed&&desiredRef.current.has(id)!==confirmedRef.current.has(id))void persist(id);
  }
 }
 function toggle(id:string,value:boolean){
  // Visual feedback is immediate; network/database latency is background-only.
  if(value)desiredRef.current.add(id);else desiredRef.current.delete(id);
  setDone(Array.from(desiredRef.current));
  setUnsavedIds(old=>old.filter(x=>x!==id));
  setSaveError('');
  void persist(id);
 }
 function retrySaves(){
  setSaveError('');
  for(const id of unsavedIds){
   if(desiredRef.current.has(id)===confirmedRef.current.has(id)){
    setUnsavedIds(old=>old.filter(x=>x!==id));
   }else void persist(id);
  }
 }
 async function addExtra(){
  if(!description.trim())return;setAdding(true);setError('');
  try{const r=await fetch('/api/jobs/'+jobId+'/additional',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:description.trim()})});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Could not add work.');
   setExtras(old=>[...old,json.item]);setDescription('');
  }catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setAdding(false);}
 }
 async function submitChecklist(){
  if(inFlightRef.current.size||unsavedIds.length||savingIds.length){setError('Finish saving all checkmarks before submitting.');return;}
  setSubmitting(true);setError('');
  try{
   const r=await fetch('/api/jobs/'+jobId+'/complete',{method:'POST'});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Could not submit completed PO.');
   setSubmitted(json);
  }catch(e){setError(e instanceof Error?e.message:'Submission failed.');}
  finally{setSubmitting(false);}
 }
 return <div className="panel"><div className="topline"><h2>Builder Scope Checklist</h2><strong>{done.length} / {lines.length}</strong></div>
 <p className="muted">Tap each completed item. Checkmarks respond instantly and save in the background.</p>
 {savingIds.length>0&&<p className="muted" role="status">Saving {savingIds.length} checkmark{savingIds.length===1?'':'s'}…</p>}
 {saveError&&<div className="alert" role="alert">{saveError} <button type="button" className="secondary" onClick={retrySaves}>Retry saves ({unsavedIds.length})</button></div>}
 {error&&<p className="alert" role="alert">{error}</p>}
 <div className="import-checklist">{lines.map(l=><div className="import-item" key={l.id}>
  <label className="check-row"><input type="checkbox" checked={done.includes(l.id)} disabled={submitting} onChange={e=>toggle(l.id,e.target.checked)}/>
   <span><strong>{l.builder_line_number}</strong> — {l.description}{unsavedIds.includes(l.id)&&<small style={{color:"#a13b24"}}>Not saved — retry required</small>}<small>Quantity: {l.quantity} {l.unit} · Amount: ${Number(l.amount).toFixed(2)}</small></span>
  </label></div>)}</div>
 <h2>Work missing from the builder PO</h2><p className="muted">Add extra work here, then create a VPO for the same lot if needed.</p>
 {extras.map(x=><div key={x.id} className="line-editor">{x.description}</div>)}
 <label htmlFor="extra-desc">Description of missing work</label><textarea id="extra-desc" rows={2} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. Notch 3 stair stringers"/>
 <button className="secondary" disabled={adding||!description.trim()} type="button" onClick={()=>void addExtra()}>{adding?'Adding…':'+ Add missing work'}</button>
 {submitted?<div role="status" className="line-editor"><strong>{submitted.emailed?'Completed PO submitted and emailed.':'Completed PO saved. Office email needs attention.'}</strong><p>Submission reference: {submitted.id}</p>{submitted.emailError&&<p className="alert">{submitted.emailError}</p>}</div>:<div><h2>End-of-day submission</h2><p className="muted">Review any unchecked items and missing work. Submit to create the completed PO PDF and notify the office.</p><button type="button" disabled={submitting||savingIds.length>0||unsavedIds.length>0} className="full" onClick={()=>void submitChecklist()}>{submitting?'Submitting…':`Submit checklist (${done.length}/${lines.length} done)`}</button></div>}
 </div>;
}
