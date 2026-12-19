'use client';
import {useState,type ChangeEvent} from 'react';
import Link from 'next/link';
import type {BuilderLine,BuilderPo} from '@/lib/builder-po-parser';
type Imported=BuilderPo & {sourcePath:string};
const emptyExtra=():BuilderLine=>({lineNumber:'',description:'',quantity:1,unit:'LS',unitPrice:0,amount:0,completed:false,additional:true});
export function ImportBuilderPo(){
 const [imported,setImported]=useState<Imported|null>(null);
 const [loading,setLoading]=useState(false),[sending,setSending]=useState(false);
 const [error,setError]=useState(''),[success,setSuccess]=useState<{id:string;emailed:boolean;emailError?:string}|null>(null);
 const [extras,setExtras]=useState<BuilderLine[]>([]);
 const [completionDate,setCompletionDate]=useState('');
 const [notes,setNotes]=useState('');
 const [review,setReview]=useState(false);
 async function uploadFile(file:File){
  setLoading(true);setError('');setImported(null);setExtras([]);setReview(false);
  try{
   const body=new FormData();body.append('file',file);
   const response=await fetch('/api/import-builder-po',{method:'POST',body});
   const json=await response.json();
   if(!response.ok)throw new Error(json.error||'Unable to import PDF');
   setImported({...json.data,sourcePath:json.sourcePath});
  }catch(e){setError(e instanceof Error?e.message:'Unable to import.');}
  finally{setLoading(false);}
 }
 function change<K extends keyof BuilderPo>(key:K,value:BuilderPo[K]){
  setImported(old=>old?{...old,[key]:value}:old);
 }
 function updateLine(index:number,partial:Partial<BuilderLine>){
  setImported(old=>old?{...old,lines:old.lines.map((line,i)=>i===index?{...line,...partial}:line)}:old);
 }
 function updateExtra(index:number,partial:Partial<BuilderLine>){
  setExtras(old=>old.map((line,i)=>i===index?{...line,...partial}:line));
 }
 async function submit(){
  if(!imported)return;
  setError('');
  if(!imported.project.trim()||!imported.lines.length||imported.lines.some(l=>!l.description.trim()||!Number.isFinite(l.quantity)||l.quantity<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0)){
   setError('Review your subdivision and builder line item details.');setReview(false);return;
  }
  if(extras.some(l=>!l.description.trim()||!Number.isFinite(l.quantity)||l.quantity<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0)){
   setError('All additional work items need a description and valid quantity/price (use 0 if the price is not known).');setReview(false);return;
  }
  setSending(true);
  try{
   const response=await fetch('/api/submissions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    type:'po',project:imported.project,address:imported.address,lot:imported.lot,
    superintendent:imported.superintendent,superPhone:imported.superPhone,notes,
    lines:[...imported.lines,...extras],
    sourcePath:imported.sourcePath,builderPoNumber:imported.builderPoNumber,
    builderName:imported.builder,builderOrderDate:imported.orderDate,
    modelElevation:imported.modelElevation,completionDate,
    purchasingAgent:imported.purchasingAgent,terms:imported.terms,
    builderAuthorizedTotal:imported.builderAuthorizedTotal
   })});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Unable to save PO.');
   setSuccess(result);
  }catch(e){setError(e instanceof Error?e.message:'Unable to submit.');}
  finally{setSending(false);}
 }
 if(success)return <div className="panel"><h2>{success.emailed?'PO submitted and emailed':'PO saved — email needs attention'}</h2><p>The completed PDF was saved to your submission history. {success.emailed?'An email was sent to the office.':'The office should check email delivery before relying on this submission.'}</p><p>Reference: {success.id}</p><div className="actions"><Link href="/submissions">Submission history</Link><Link href="/dashboard">Dashboard</Link></div></div>;
 const done=imported?.lines.filter(i=>i.completed).length||0;
 const builderTotal=imported?.lines.reduce((s,l)=>s+Math.round(l.quantity*l.unitPrice*100),0)||0;
 const extraTotal=extras.reduce((s,l)=>s+Math.round(l.quantity*l.unitPrice*100),0)/100;
 return <div className="panel">
  <div className="import-upload" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const file=e.dataTransfer.files?.[0];if(file&&!loading&&!sending)void uploadFile(file);}}><label htmlFor="builderPdf">Upload builder PO (PDF) — choose a file or drag it here</label><input id="builderPdf" type="file" accept="application/pdf,.pdf" disabled={loading||sending} onChange={(e:ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(file)void uploadFile(file);}}/><p className="muted">For text-based Robertson Brothers / Newstar POs, up to 8 MB and 15 pages. Other builder formats and scans may need manual entry.</p></div>
  {loading&&<p role="status">Reading PO and extracting line items…</p>}
  {error&&<p className="alert" role="alert">{error}</p>}
  {imported&&<>
   <div className="import-summary"><strong>{imported.lines.length} builder items imported</strong><span>{done} marked done</span><span>Builder PO: {imported.builderPoNumber}</span></div>
   {imported.warnings.length>0&&<div className="alert"><strong>Review required</strong>{imported.warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
   {review?<div>
    <h2>Review before submitting</h2>
    <p><b>Builder PO:</b> {imported.builderPoNumber} · <b>Subdivision:</b> {imported.project} · <b>Lot:</b> {imported.lot}</p>
    <p><b>Completed:</b> {done} of {imported.lines.length} builder items</p>
    <p><b>Builder-authorized total:</b> ${imported.builderAuthorizedTotal.toFixed(2)} (unchanged by added work)</p>
    <p><b>Additional work:</b> {extras.length} items · ${extraTotal.toFixed(2)}</p>
    <p className="muted">Your PDF will include the original line numbers, completion checkmarks, extra work, and original PO reference.</p>
    <div className="actions"><button type="button" className="secondary" disabled={sending} onClick={()=>setReview(false)}>Back to checklist</button><button type="button" disabled={sending} onClick={submit}>{sending?'Submitting…':'Submit completed PO'}</button></div>
   </div>:<>
    <h2>Builder details</h2>
    <div className="two-col"><div><label htmlFor="po-num">Builder PO #</label><input id="po-num" value={imported.builderPoNumber} maxLength={80} onChange={e=>change('builderPoNumber',e.target.value)}/></div><div><label htmlFor="bld">Builder</label><input id="bld" value={imported.builder} maxLength={120} onChange={e=>change('builder',e.target.value)}/></div></div>
    <label htmlFor="subdivision">Subdivision / Project *</label><input id="subdivision" value={imported.project} maxLength={160} onChange={e=>change('project',e.target.value)}/>
    <label htmlFor="projectaddress">Project Address (two lines)</label><textarea id="projectaddress" rows={2} maxLength={240} value={imported.address} onChange={e=>change('address',e.target.value)}/>
    <div className="two-col"><div><label htmlFor="lot">Lot / Unit</label><input id="lot" maxLength={80} value={imported.lot} onChange={e=>change('lot',e.target.value)}/></div><div><label htmlFor="model">Model / Elevation</label><input id="model" maxLength={160} value={imported.modelElevation} onChange={e=>change('modelElevation',e.target.value)}/></div></div>
    <div className="two-col"><div><label htmlFor="origdate">Builder Order Date</label><input id="origdate" value={imported.orderDate} maxLength={30} onChange={e=>change('orderDate',e.target.value)}/></div><div><label htmlFor="completedate">Completion Date</label><input id="completedate" type="date" value={completionDate} onChange={e=>setCompletionDate(e.target.value)}/></div></div>
    <div className="two-col"><div><label htmlFor="sup">Superintendent</label><input id="sup" maxLength={120} value={imported.superintendent} onChange={e=>change('superintendent',e.target.value)}/></div><div><label htmlFor="supphone">Superintendent Phone</label><input id="supphone" maxLength={50} value={imported.superPhone} onChange={e=>change('superPhone',e.target.value)}/></div></div>
    <div className="two-col"><div><label htmlFor="agent">Purchasing Agent</label><input id="agent" maxLength={120} value={imported.purchasingAgent} onChange={e=>change('purchasingAgent',e.target.value)}/></div><div><label htmlFor="terms">Terms</label><input id="terms" maxLength={100} value={imported.terms} onChange={e=>change('terms',e.target.value)}/></div></div>
    <h2>Builder Scope Checklist</h2><p className="muted">Check each item when its assigned work is complete. Tap Edit to correct an imported detail.</p>
    <div className="import-checklist">{imported.lines.map((item,i)=><div className="import-item" key={i}>
     <label className="check-row"><input type="checkbox" checked={item.completed} onChange={e=>updateLine(i,{completed:e.target.checked})}/><span><strong>{item.lineNumber}</strong> — {item.description}<small>Qty {item.quantity} {item.unit} · ${item.unitPrice.toFixed(4)} / unit · ${(item.quantity*item.unitPrice).toFixed(2)}</small></span></label>
     <details><summary>Edit imported item</summary><label htmlFor={'line'+i}>Line #</label><input id={'line'+i} maxLength={12} value={item.lineNumber} onChange={e=>updateLine(i,{lineNumber:e.target.value})}/><label htmlFor={'desc'+i}>Description</label><textarea id={'desc'+i} rows={3} maxLength={1000} value={item.description} onChange={e=>updateLine(i,{description:e.target.value})}/><div className="three-col"><div><label>Quantity</label><input type="number" step="0.01" min="0.01" value={item.quantity} onChange={e=>updateLine(i,{quantity:Number(e.target.value)})}/></div><div><label>Unit</label><input maxLength={15} value={item.unit} onChange={e=>updateLine(i,{unit:e.target.value})}/></div><div><label>Unit Price</label><input type="number" step="0.0001" min="0" value={item.unitPrice} onChange={e=>updateLine(i,{unitPrice:Number(e.target.value)})}/></div></div></details>
    </div>)}</div>
    {Math.abs(builderTotal/100-imported.builderAuthorizedTotal)>.02&&<p className="alert">The edited builder lines now total ${(builderTotal/100).toFixed(2)} while the source PO shows ${imported.builderAuthorizedTotal.toFixed(2)}. Verify the original before submission.</p>}
    <h2>Additional Work — Not on Builder PO</h2>
    <p className="muted">Crew-added work is separated from the builder-authorized total and may require a VPO.</p>
    {extras.map((item,i)=><div key={i} className="line-editor"><div className="topline"><strong>Additional item {i+1}</strong><button type="button" className="text-button" onClick={()=>setExtras(old=>old.filter((_,j)=>j!==i))}>Remove</button></div><label>Description</label><textarea maxLength={1000} rows={3} value={item.description} onChange={e=>updateExtra(i,{description:e.target.value})}/><div className="three-col"><div><label>Qty</label><input type="number" min=".01" step=".01" value={item.quantity} onChange={e=>updateExtra(i,{quantity:Number(e.target.value)})}/></div><div><label>Unit</label><input maxLength={15} value={item.unit} onChange={e=>updateExtra(i,{unit:e.target.value})}/></div><div><label>Unit Price</label><input type="number" min="0" step=".01" value={item.unitPrice} onChange={e=>updateExtra(i,{unitPrice:Number(e.target.value)})}/></div></div><label className="check-row"><input type="checkbox" checked={item.completed} onChange={e=>updateExtra(i,{completed:e.target.checked})}/>Completed</label></div>)}
    <button type="button" className="secondary" onClick={()=>setExtras(old=>[...old,emptyExtra()])} disabled={extras.length>=30}>+ Add missing work</button>
    <div className="import-totals"><p><strong>Builder authorized total:</strong> ${imported.builderAuthorizedTotal.toFixed(2)}</p><p><strong>Additional work (separate):</strong> ${extraTotal.toFixed(2)}</p></div>
    <label htmlFor="notes">Notes for the office</label><textarea id="notes" rows={3} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/>
    <button type="button" className="full" onClick={()=>{setError('');setReview(true);window.scrollTo({top:0,behavior:'smooth'});}}>Review completed PO →</button>
   </>}
  </>}
 </div>;
}
