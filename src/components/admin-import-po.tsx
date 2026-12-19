'use client';
import Link from 'next/link';
import {useState,type ChangeEvent} from 'react';
import type {BuilderPo,BuilderLine} from '@/lib/builder-po-parser';
type Imported=BuilderPo&{sourcePath:string};
export function AdminImportPo(){
 const [data,setData]=useState<Imported|null>(null),[error,setError]=useState('');
 const [busy,setBusy]=useState(false),[published,setPublished]=useState<string|null>(null);
 const [builder,setBuilder]=useState(''),[otherBuilder,setOtherBuilder]=useState('');
 const selectedBuilder=builder==='other'?otherBuilder.trim():builder;
 const supported=builder==='Robertson Brothers';
 const update=(key:keyof Imported,value:string)=>setData(d=>d?{...d,[key]:value}:d);
 const updateLine=(i:number,key:keyof BuilderLine,value:string|number)=>setData(d=>d?{...d,lines:d.lines.map((l,j)=>i===j?{...l,[key]:value}:l)}:d);
 async function upload(file?:File){
  if(!file)return;
  if(!selectedBuilder){setError('Select or enter the builder before uploading the PO.');return;}
  if(!supported){setError('This builder does not have an import template yet. The Robertson Brothers template will not be applied to another builder.');return;}
  setBusy(true);setError('');setPublished(null);
  try{const f=new FormData();f.append('file',file);f.append('builder',selectedBuilder);const r=await fetch('/api/import-builder-po',{method:'POST',body:f});const json=await r.json();
   if(!r.ok)throw new Error(json.error||'Unable to read file.');setData({...json.data,sourcePath:json.sourcePath});
  }catch(e){setError(e instanceof Error?e.message:'Import failed.');}finally{setBusy(false);}
 }
 async function publish(){
  if(!data)return;setBusy(true);setError('');
  try{const r=await fetch('/api/admin/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const json=await r.json();if(!r.ok)throw new Error(json.error||'Unable to save job.');
  setPublished(json.jobId);}catch(e){setError(e instanceof Error?e.message:'Unable to save job.');}finally{setBusy(false);}
 }
 if(published)return <div className="panel"><h2>Builder PO published</h2><p>It's saved as a job. You can assign employees to this lot from the admin dashboard.</p><Link href={'/jobs/'+published}>View job</Link> · <Link href="/admin">Admin dashboard</Link></div>;
 return <div className="panel" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)void upload(e.dataTransfer.files?.[0]);}}>
 <label htmlFor="builder-select">Builder *</label>
 <select id="builder-select" required value={builder} disabled={busy} onChange={e=>{setBuilder(e.target.value);setData(null);setError("");}} style={{width:"100%",padding:13,borderRadius:10,border:"1px solid #bccdc4",marginBottom:12}}>
  <option value="">Select builder...</option>
  <option value="Robertson Brothers">Robertson Brothers</option>
  <option value="Pulte Homes">Pulte Homes</option>
  <option value="Toll Brothers">Toll Brothers</option>
  <option value="other">Other — enter builder name</option>
 </select>
 {builder==="other"&&<><label htmlFor="other-builder">Builder name</label><input id="other-builder" maxLength={120} value={otherBuilder} onChange={e=>setOtherBuilder(e.target.value)} placeholder="Enter builder name"/></>}
 {builder&&!supported&&<p className="muted">We have not created a PDF import template for {selectedBuilder||"this builder"} yet. The app will need a sample PO from that builder to map its fields accurately.</p>}
 <label htmlFor="adminBuilderPdf">Upload PO PDF (after selecting the builder)</label><input type="file" id="adminBuilderPdf" accept=".pdf,application/pdf" disabled={busy||!supported} onChange={(e:ChangeEvent<HTMLInputElement>)=>void upload(e.target.files?.[0])}/>
 {error&&<p className="alert" role="alert">{error}</p>}{busy&&<p role="status">Processing…</p>}
 {data&&<><h2>Review builder PO details</h2>{data.warnings.map((w,i)=><p key={i} className="alert">{w}</p>)}
 <div className="two-col"><div><label>Builder PO #</label><input value={data.builderPoNumber} onChange={e=>update('builderPoNumber',e.target.value)}/></div><div><label>Builder</label><input value={data.builder} readOnly aria-readonly="true" title="Chosen before import"/></div></div>
 <label>Subdivision</label><input value={data.project} onChange={e=>update('project',e.target.value)}/>
 <label>Project Address</label><textarea rows={2} value={data.address} onChange={e=>update('address',e.target.value)}/>
 <div className="two-col"><div><label>Lot</label><input value={data.lot} onChange={e=>update('lot',e.target.value)}/></div><div><label>Model / Elevation</label><input value={data.modelElevation} onChange={e=>update('modelElevation',e.target.value)}/></div></div>
 <div className="two-col"><div><label>Superintendent</label><input value={data.superintendent} onChange={e=>update('superintendent',e.target.value)}/></div><div><label>Phone</label><input value={data.superPhone} onChange={e=>update('superPhone',e.target.value)}/></div></div>
 <p><strong>Original builder total: ${data.builderAuthorizedTotal.toFixed(2)}</strong></p>
 <h2>Review all {data.lines.length} items</h2>
 {data.lines.map((l,i)=><details className="line-editor" key={i}><summary><strong>{l.lineNumber}</strong> — {l.description.slice(0,90)}</summary>
 <label>Builder line #</label><input value={l.lineNumber} onChange={e=>updateLine(i,'lineNumber',e.target.value)}/>
 <label>Description</label><textarea rows={3} value={l.description} onChange={e=>updateLine(i,'description',e.target.value)}/>
 <div className="three-col"><div><label>Qty</label><input type="number" step=".01" value={l.quantity} onChange={e=>updateLine(i,'quantity',Number(e.target.value))}/></div>
 <div><label>Unit</label><input value={l.unit} onChange={e=>updateLine(i,'unit',e.target.value)}/></div>
 <div><label>Unit price</label><input type="number" step=".0001" value={l.unitPrice} onChange={e=>updateLine(i,'unitPrice',Number(e.target.value))}/></div></div></details>)}
 <button type="button" className="full" disabled={busy||!data.lines.length} onClick={publish}>Publish PO as job</button>
 <p className="muted">Only the office can publish a builder PO. Crew assignments are managed separately.</p></>}
 </div>;
}
