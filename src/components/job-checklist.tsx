'use client';
import {useRef,useState} from 'react';
type Line={id:string;builder_line_number:string;description:string;quantity:number;unit:string;unit_price:number;amount:number};
type Additional={id:string;description:string;quantity:number;unit:string;estimated_unit_price:number|null};
type ReturnItem={scope_item_id:string;reason:string;notes:string};
const reasonLabels:Record<string,string>={materials_missing:'Materials not on site',area_not_ready:'Work area not ready',shoe_hardware:'Shoe & Hardware',other:'Other reason'};
export function JobChecklist({jobId,lines,checked,additional,returnItems}:{jobId:string;lines:Line[];checked:string[];additional:Additional[];returnItems:ReturnItem[]}){
 const [done,setDone]=useState(checked),[error,setError]=useState('');
 const [savingIds,setSavingIds]=useState<string[]>([]);
 // Keep requested and confirmed states separate so fast repeated taps never reverse the final result.
 const desiredRef=useRef(new Set(checked));
 const confirmedRef=useRef(new Set(checked));
 const inFlightRef=useRef(new Set<string>());
 const [unsavedIds,setUnsavedIds]=useState<string[]>([]);
 const [saveError,setSaveError]=useState('');
 const [bulkSaving,setBulkSaving]=useState(false);
 const [returns,setReturns]=useState<Record<string,{reason:string;notes:string;saved:boolean}>>(
  Object.fromEntries(returnItems.map(item=>[item.scope_item_id,{reason:item.reason,notes:item.notes,saved:true}]))
 );
 const [reasonSaving,setReasonSaving]=useState<string|null>(null);
 const [reasonMessage,setReasonMessage]=useState('');
 const [bulkError,setBulkError]=useState('');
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
  if(value)setReturns(old=>{const next={...old};delete next[id];return next;});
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
 async function markAll(){
  if(bulkSaving||submitting)return;
  const previous=new Set(desiredRef.current);
  const previousConfirmed=new Set(confirmedRef.current);
  const previousReturns={...returns};
  desiredRef.current=new Set(lines.map(l=>l.id));
  setDone(Array.from(desiredRef.current));
  setBulkError('');setBulkSaving(true);setSaveError('');
  try{
   const started=Date.now();
   while(inFlightRef.current.size){
    if(Date.now()-started>20000)throw new Error('Earlier changes are still saving. Try again.');
    await new Promise(resolve=>setTimeout(resolve,80));
   }
   if(unsavedIds.length)throw new Error('Retry unsaved checkmarks first.');
   const r=await fetch('/api/jobs/'+jobId+'/check-all',{method:'POST'});
   if(!r.ok)throw new Error('Could not save all completed items.');
   confirmedRef.current=new Set(lines.map(l=>l.id));
   setReturns({});
   setUnsavedIds([]);setReasonMessage('');
  }catch(e){
   desiredRef.current=previous;
   confirmedRef.current=previousConfirmed;
   setDone(Array.from(previous));
   setReturns(previousReturns);
   setBulkError(e instanceof Error?e.message:'Bulk save failed.');
  }finally{setBulkSaving(false);}
 }
 function updateReason(id:string,key:'reason'|'notes',value:string){
  setReturns(old=>({...old,[id]:{reason:old[id]?.reason||'',notes:old[id]?.notes||'',[key]:value,saved:false}}));
  setReasonMessage('');
 }
 async function saveReason(id:string){
  const current=returns[id];
  if(!current?.reason)return;
  if(inFlightRef.current.has(id)){setReasonMessage('Finish saving this checkbox first.');return;}
  setReasonSaving(id);setReasonMessage('');
  try{
   const r=await fetch('/api/jobs/'+jobId+'/unfinished',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({scopeItemId:id,reason:current.reason,notes:current.notes})
   });
   const json=await r.json();
   if(!r.ok)throw new Error(json.error||'Could not save reason.');
   setReturns(old=>({...old,[id]:{...current,saved:true}}));
   setReasonMessage('Return-visit reason saved.');
  }catch(e){setReasonMessage(e instanceof Error?e.message:'Save failed.');}
  finally{setReasonSaving(null);}
 }
 async function addExtra(){
  if(!description.trim())return;setAdding(true);setError('');
  try{const r=await fetch('/api/jobs/'+jobId+'/additional',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:description.trim()})});
   const json=await r.json();if(!r.ok)throw new Error(json.error||'Could not add work.');
   setExtras(old=>[...old,json.item]);setDescription('');
  }catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setAdding(false);}
 }
 async function submitChecklist(){
  if(bulkSaving||reasonSaving||Object.values(returns).some(x=>!x.saved)){setError('Save unfinished-work reasons before submitting.');return;}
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
 <div className="actions">
  <button type="button" className="secondary" disabled={bulkSaving||submitting||done.length===lines.length} onClick={()=>void markAll()}>{bulkSaving?'Saving all…':'✓ Mark All Complete'}</button>
  <span className="muted">Review first. Leave unfinished items unchecked and record the reason.</span>
 </div>
 {bulkError&&<p role="alert" className="alert">{bulkError}</p>}
 <p className="muted">Tap each completed item. Checkmarks respond instantly and save in the background.</p>
 {savingIds.length>0&&<p className="muted" role="status">Saving {savingIds.length} checkmark{savingIds.length===1?'':'s'}…</p>}
 {saveError&&<div className="alert" role="alert">{saveError} <button type="button" className="secondary" onClick={retrySaves}>Retry saves ({unsavedIds.length})</button></div>}
 {error&&<p className="alert" role="alert">{error}</p>}
 <div className="import-checklist">{lines.map(l=><div className="import-item" key={l.id}>
  <label className="check-row"><input type="checkbox" checked={done.includes(l.id)} disabled={submitting||bulkSaving} onChange={e=>toggle(l.id,e.target.checked)}/>
   <span><strong>{l.builder_line_number}</strong> — {l.description}{unsavedIds.includes(l.id)&&<small style={{color:"#a13b24"}}>Not saved — retry required</small>}<small>Quantity: {l.quantity} {l.unit} · Amount: ${Number(l.amount).toFixed(2)}</small></span>
  </label>
  {!done.includes(l.id)&&<details className="unfinished-editor">
   <summary>{returns[l.id]?.saved?'Unfinished: '+(reasonLabels[returns[l.id].reason]||'Other'):'Report reason if unfinished'}</summary>
   <label htmlFor={'reason-'+l.id}>If unfinished, why?</label>
   <select id={'reason-'+l.id} value={returns[l.id]?.reason||''} onChange={e=>updateReason(l.id,'reason',e.target.value)}>
    <option value="">Select a reason (optional)</option>
    {Object.entries(reasonLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
   </select>
   {returns[l.id]?.reason&&<>
    <label htmlFor={'reason-notes-'+l.id}>Details for return visit</label>
    <textarea id={'reason-notes-'+l.id} maxLength={500} rows={2} value={returns[l.id]?.notes||''} onChange={e=>updateReason(l.id,'notes',e.target.value)} placeholder="What's needed before the crew can finish?"/>
    <button type="button" className="secondary" disabled={reasonSaving!==null||bulkSaving||returns[l.id]?.saved} onClick={()=>void saveReason(l.id)}>{reasonSaving===l.id?'Saving…':returns[l.id]?.saved?'Reason saved':'Save reason'}</button>
   </>}
  </details>}
  </div>)}</div>
 {reasonMessage&&<p role="status" className="muted">{reasonMessage}</p>}
 <h2>Work missing from the builder PO</h2><p className="muted">Add extra work here, then create a VPO for the same lot if needed.</p>
 {extras.map(x=><div key={x.id} className="line-editor">{x.description}</div>)}
 <label htmlFor="extra-desc">Description of missing work</label><textarea id="extra-desc" rows={2} maxLength={1000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. Notch 3 stair stringers"/>
 <button className="secondary" disabled={adding||!description.trim()} type="button" onClick={()=>void addExtra()}>{adding?'Adding…':'+ Add missing work'}</button>
 {submitted?<div role="status" className="line-editor"><strong>{submitted.emailed?'Completed PO submitted and emailed.':'Completed PO saved. Office email needs attention.'}</strong><p>Submission reference: {submitted.id}</p>{submitted.emailError&&<p className="alert">{submitted.emailError}</p>}</div>:<div><h2>End-of-day submission</h2><p className="muted">Review any unchecked items and missing work. Submit to create the completed PO PDF and notify the office.</p><button type="button" disabled={submitting||bulkSaving||reasonSaving!==null||savingIds.length>0||unsavedIds.length>0||Object.values(returns).some(x=>!x.saved)} className="full" onClick={()=>void submitChecklist()}>{submitting?'Submitting…':`Submit checklist (${done.length}/${lines.length} done)`}</button></div>}
 </div>;
}
