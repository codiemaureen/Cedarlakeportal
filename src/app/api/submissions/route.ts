import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
import {makePdf,type SubmissionPayload} from '@/lib/submission-pdf';
export const runtime='nodejs';
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
function valid(value:unknown):value is SubmissionPayload{
 if(!value||typeof value!=='object')return false;
 const v=value as Record<string,unknown>;
 const str=(key:string,max:number,required=false)=>typeof v[key]==='string'&&(v[key] as string).length<=max&&(!required||(v[key] as string).trim().length>0);
 const optional=(key:string,max:number)=>v[key]===undefined||str(key,max);
 const metadata=['builderPoNumber','builderName','builderOrderDate','modelElevation','completionDate','purchasingAgent','terms','sourcePath'] as const;
 if(metadata.some(k=>!optional(k,k==='sourcePath'?160:160)))return false;
 if(v.builderAuthorizedTotal!==undefined&&(typeof v.builderAuthorizedTotal!=='number'||!Number.isFinite(v.builderAuthorizedTotal)||v.builderAuthorizedTotal<0||v.builderAuthorizedTotal>100000000))return false;
 return (v.type==='po'||v.type==='vpo')&&str('project',160,true)&&str('address',240)&&str('lot',80)&&str('superintendent',120)&&str('superPhone',50)&&str('notes',1000)
  &&Array.isArray(v.lines)&&v.lines.length>0&&v.lines.length<=100
  &&v.lines.every((row:unknown)=>{
   if(!row||typeof row!=='object')return false;
   const l=row as Record<string,unknown>;
   return typeof l.description==='string'&&l.description.trim().length>0&&l.description.length<=1000
    &&typeof l.unit==='string'&&l.unit.length<=15
    &&typeof l.quantity==='number'&&Number.isFinite(l.quantity)&&l.quantity>0&&l.quantity<=100000
    &&typeof l.unitPrice==='number'&&Number.isFinite(l.unitPrice)&&l.unitPrice>=0&&l.unitPrice<=10000000
    &&(l.lineNumber===undefined||(typeof l.lineNumber==='string'&&l.lineNumber.length<=16))
    &&(l.completed===undefined||typeof l.completed==='boolean')
    &&(l.additional===undefined||typeof l.additional==='boolean');
  });
}
export async function POST(request:Request){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return fail('Please sign in again.',401);
 const {data:profile,error:profileError}=await supabase.from('profiles').select('full_name,active,role').eq('id',user.id).single();
 if(profileError||!profile?.active)return fail('Your employee account is not active.',403);
 const required=['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','RESEND_API_KEY','FORMS_FROM_EMAIL','FORMS_TO_EMAIL'] as const;
 if(required.some(k=>!process.env[k]))return fail('The office must finish configuring PDF email delivery.',503);
 let payload:unknown;
 try{if(Number(request.headers.get('content-length')||0)>200000)return fail('Form is too large.',413);payload=await request.json();}
 catch{return fail('Invalid request.');}
 if(!valid(payload))return fail('Please review the form fields.');
 const data=payload;
 const jobId=(payload as SubmissionPayload & {jobId?:string}).jobId;
 if(jobId){
  if(data.type!=='vpo'||typeof jobId!=='string'||!/^[a-f0-9-]{36}$/i.test(jobId))return fail('Invalid VPO job reference.',400);
  const {data:assignedJob}=await supabase.from('jobs')
   .select('id,subdivision,project_address,lot,superintendent,superintendent_phone')
   .eq('id',jobId).maybeSingle();
  if(!assignedJob)return fail('This job is not assigned to your account.',403);
  // The builder job is the authoritative source for the VPO's lot and subdivision.
  // Reject stale or modified job references rather than submitting for the wrong lot.
  if(data.project!==assignedJob.subdivision||data.lot!==assignedJob.lot||
   data.address!==assignedJob.project_address||data.superintendent!==assignedJob.superintendent||
   data.superPhone!==assignedJob.superintendent_phone)
   return fail('This job information has changed. Reopen the VPO from the job checklist to refresh its lot details.',409);
 }
 if(data.type==='po'&&profile.role!=='admin')return fail('Only the office can create purchase orders. Use the assigned job checklist.',403);
 const imported=Boolean(data.builderPoNumber);
 if(imported){
  if(data.type!=='po'||!data.sourcePath||!data.sourcePath.startsWith('source/'+user.id+'/')||!/^source\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(data.sourcePath))
   return fail('The original builder PDF is missing or does not belong to this user.',403);
 }
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 if(imported){
  const {error:originalError}=await admin.storage.from('forms').info(data.sourcePath!);
  if(originalError)return fail('The original builder PO could not be located. Import it again.',422);
 }
 const id=crypto.randomUUID();
 const builderSum=data.lines.filter(l=>!l.additional).reduce((t,l)=>t+Math.round(l.quantity*l.unitPrice*100),0)/100;
 const sum=imported?(data.builderAuthorizedTotal??builderSum):data.lines.reduce((t,l)=>t+Math.round(l.quantity*l.unitPrice*100),0)/100;
 const {error:insertError}=await admin.from('submissions').insert({
  id,job_id:jobId||null,employee_id:user.id,form_type:data.type,project_name:data.project,address:data.address,lot:data.lot,
  superintendent:data.superintendent,superintendent_phone:data.superPhone,notes:data.notes,items:data.lines,
  total:sum,email_status:'processing',
  builder_po_number:data.builderPoNumber||null,builder_name:data.builderName||null,
  builder_order_date:data.builderOrderDate||null,completion_date:data.completionDate||null,
  model_elevation:data.modelElevation||null,purchasing_agent:data.purchasingAgent||null,
  terms:data.terms||null,builder_authorized_total:imported?sum:null,source_pdf_path:data.sourcePath||null
 });
 if(insertError){console.error('Submission insert:',insertError.message);return fail('Could not save the form. Verify that the builder PO database migration is applied.',500);}
 try{
  const bytes=await makePdf(data,id,profile.full_name||user.email||'Crew Member');
  const filename=`CLC-${data.type.toUpperCase()}-${id}.pdf`;
  const path=`${user.id}/${filename}`;
  const {error:storageError}=await admin.storage.from('forms').upload(path,bytes,{contentType:'application/pdf',upsert:false});
  if(storageError)throw new Error('Unable to store completed PDF.');
  await admin.from('submissions').update({pdf_path:path,email_status:'pending'}).eq('id',id);
  const extras=data.lines.filter(l=>l.additional);
  const description=imported?
   `Builder PO: ${data.builderPoNumber}\nCompleted builder items: ${data.lines.filter(l=>!l.additional&&l.completed).length} / ${data.lines.filter(l=>!l.additional).length}\nAdditional work: ${extras.length} item(s), separately priced at $${extras.reduce((t,l)=>t+l.quantity*l.unitPrice,0).toFixed(2)}\n`:'';
  const email=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({
   from:process.env.FORMS_FROM_EMAIL,to:[process.env.FORMS_TO_EMAIL],
   subject:`Cedar Lake ${data.type.toUpperCase()}${data.builderPoNumber?' #'+data.builderPoNumber:''} | ${data.project}`,
   text:`New ${data.type.toUpperCase()} submitted by ${profile.full_name||user.email}.\nProject: ${data.project}\nLot: ${data.lot}\n${description}Builder authorized / PO total: $${sum.toFixed(2)}\nReference: ${id}`,
   attachments:[{filename,content:Buffer.from(bytes).toString('base64')}]
  })});
  if(!email.ok){
   await admin.from('submissions').update({email_status:'failed'}).eq('id',id);
   return NextResponse.json({id,emailed:false,emailError:'Email delivery failed; the PDF is saved for the office.'});
  }
  await admin.from('submissions').update({email_status:'sent',emailed_at:new Date().toISOString()}).eq('id',id);
  return NextResponse.json({id,emailed:true});
 }catch(e){
  console.error('Submission PDF/email failed:',e instanceof Error?e.message:e);
  await admin.from('submissions').update({email_status:'failed'}).eq('id',id);
  return NextResponse.json({id,emailed:false,emailError:'PDF generation or email failed. Contact the office.'});
 }
}
