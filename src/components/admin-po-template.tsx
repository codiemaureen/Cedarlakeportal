'use client';
import {useEffect,useState} from 'react';
export function AdminPoTemplate(){
 const [configured,setConfigured]=useState<boolean|null>(null);
 const [uploading,setUploading]=useState(false);
 const [message,setMessage]=useState('');
 useEffect(()=>{void fetch('/api/admin/po-template').then(r=>r.json()).then(r=>setConfigured(Boolean(r.configured))).catch(()=>setConfigured(false));},[]);
 async function upload(file?:File){
  if(!file)return;setUploading(true);setMessage('');
  try{
   const body=new FormData();body.append('file',file);
   const r=await fetch('/api/admin/po-template',{method:'POST',body});
   const result=await r.json();
   if(!r.ok)throw new Error(result.error||'Unable to upload');
   setConfigured(true);setMessage('CLC PO template saved. Job downloads now use this layout.');
  }catch(e){setMessage(e instanceof Error?e.message:'Upload failed');}
  finally{setUploading(false);}
 }
 return <div className="panel">
  <h2>Cedar Lake PO Template</h2>
  <p className="muted">Upload your blank two-page CLC Purchase Order PDF once. The app fills its existing fields with each imported builder PO.</p>
  <p>{configured===null?'Checking template…':configured?'✓ Template ready':'Template not uploaded yet'}</p>
  <label htmlFor="clc-template">CLC Purchase Order template PDF</label>
  <input type="file" id="clc-template" accept=".pdf,application/pdf" disabled={uploading} onChange={e=>void upload(e.target.files?.[0])}/>
  {uploading&&<p>Uploading template…</p>}
  {message&&<p role="status">{message}</p>}
 </div>;
}
