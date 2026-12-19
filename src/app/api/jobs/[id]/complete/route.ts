import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
import {renderCLCImportedPO} from '@/lib/clc-po-template';
export const runtime='nodejs';
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
export async function POST(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[a-f0-9-]{36}$/i.test(id))return fail('Job not found.',404);
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return fail('Please sign in.',401);
 const {data:profile}=await supabase.from('profiles').select('full_name,active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active)return fail('Inactive employee account.',403);
 // Job visibility is enforced by row-level security (assigned employee or administrator).
 const {data:job}=await supabase.from('jobs').select('*').eq('id',id).maybeSingle();
 if(!job)return fail('This job is not assigned to you.',403);
 const required=['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','RESEND_API_KEY','FORMS_FROM_EMAIL','FORMS_TO_EMAIL'] as const;
 if(required.some(k=>!process.env[k]))return fail('The office must finish configuring PDF email delivery.',503);
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const [{data:items,error:scopeError},{data:checks,error:checksError},{data:extras,error:extraError},{data:returnItems,error:returnError}]=await Promise.all([
  supabase.from('job_scope_items').select('id,builder_line_number,description,quantity,unit,unit_price').eq('job_id',id).order('sort_order'),
  supabase.from('job_completion_checks').select('scope_item_id').eq('job_id',id),
  supabase.from('job_additional_work').select('description,quantity,unit,estimated_unit_price').eq('job_id',id).is('vpo_submission_id',null),
  supabase.from('job_return_items').select('scope_item_id,reason,notes').eq('job_id',id)
 ]);
 if(scopeError||checksError||extraError||returnError||!items?.length)return fail('Could not load the builder checklist.',500);
 const checked=new Set((checks||[]).map(x=>x.scope_item_id));
 const reasonLabels:Record<string,string>={materials_missing:'Materials missing',area_not_ready:'Work area not ready',shoe_hardware:'Shoe & Hardware',other:'Other'};
 const pending=items.filter(i=>!checked.has(i.id));
 const reasons=new Map((returnItems||[]).map(item=>[item.scope_item_id,item]));
 const returnSummary=pending.map(item=>{
  const r=reasons.get(item.id);
  return 'Line '+item.builder_line_number+': '+item.description.slice(0,75)+' — '+(r?(reasonLabels[r.reason]||r.reason)+(r.notes?' ('+r.notes+')':''):'Reason not provided');
 }).join('\n');
 const lines=[...items.map(item=>({lineNumber:item.builder_line_number,description:item.description,quantity:Number(item.quantity),unit:item.unit,unitPrice:Number(item.unit_price),completed:checked.has(item.id),additional:false})),
  ...(extras||[]).map(item=>({lineNumber:'',description:item.description,quantity:Number(item.quantity),unit:item.unit,unitPrice:Number(item.estimated_unit_price)||0,completed:false,additional:true}))];
 const payload={
  type:'po',project:job.subdivision,address:job.project_address,lot:job.lot,superintendent:job.superintendent,superPhone:job.superintendent_phone,
  notes:'Crew-verified builder scope. Unchecked items are not marked complete. Additional work requires separate authorization.'+(pending.length?'\nUnfinished work / return visit:\n'+returnSummary:''),
  lines,builderPoNumber:job.builder_po_number,builderName:job.builder_name,builderOrderDate:job.builder_order_date,
  modelElevation:job.model_elevation,purchasingAgent:job.purchasing_agent,terms:job.terms,
  builderAuthorizedTotal:Number(job.authorized_total),sourcePath:job.original_pdf_path
 };
 const {data:template,error:templateError}=await admin.storage.from('forms').download('templates/clc-purchase-order.pdf');
 if(templateError||!template)return fail('The office must upload the Cedar Lake PO template in Job Management before crew submissions.',503);
 const submissionId=crypto.randomUUID();
 const {error:insertError}=await admin.from('submissions').insert({
  id:submissionId,job_id:id,employee_id:user.id,form_type:'po',project_name:payload.project,
  address:payload.address,lot:payload.lot,superintendent:payload.superintendent,superintendent_phone:payload.superPhone,
  notes:payload.notes,items:lines,total:Number(job.authorized_total),email_status:'processing',
  builder_po_number:payload.builderPoNumber,builder_name:payload.builderName,builder_order_date:payload.builderOrderDate,
  model_elevation:payload.modelElevation,purchasing_agent:payload.purchasingAgent,terms:payload.terms,
  builder_authorized_total:Number(job.authorized_total),source_pdf_path:job.original_pdf_path
 });
 if(insertError)return fail('Could not save the completed PO.',500);
 let pdfSaved=false;
 try{
  const bytes=await renderCLCImportedPO(await template.arrayBuffer(),{
   builder_po_number:job.builder_po_number,subdivision:job.subdivision,lot:job.lot,project_address:job.project_address,
   model_elevation:job.model_elevation,builder_order_date:job.builder_order_date,superintendent:job.superintendent,
   purchasing_agent:job.purchasing_agent,terms:job.terms,authorized_total:Number(job.authorized_total)
  },items.map(item=>({
   builder_line_number:item.builder_line_number,description:item.description,quantity:Number(item.quantity),
   unit:item.unit,unit_price:Number(item.unit_price),amount:Number(item.quantity)*Number(item.unit_price),
   completed:checked.has(item.id)
  })),{
   completionDate:new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',month:'2-digit',day:'2-digit',year:'numeric'}).format(new Date()),
   notes:payload.notes,
   additionalWork:(extras||[]).map(item=>({description:item.description,quantity:Number(item.quantity),unit:item.unit,unitPrice:Number(item.estimated_unit_price)||0}))
  });
  const filename=`CLC-Completed-PO-${job.builder_po_number.replace(/[^A-Za-z0-9._-]/g,'_')}-${submissionId}.pdf`;
  const objectPath=`${user.id}/${filename}`;
  const {error:storageError}=await admin.storage.from('forms').upload(objectPath,bytes,{contentType:'application/pdf',upsert:false});
  if(storageError)throw new Error('PDF storage failed.');
  pdfSaved=true;
  const {error:updateError}=await admin.from('submissions').update({pdf_path:objectPath,email_status:'pending'}).eq('id',submissionId);
  if(updateError)throw new Error('Submission update failed.');
  const count=checked.size;
  const response=await fetch('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},
   body:JSON.stringify({
    from:process.env.FORMS_FROM_EMAIL,to:[process.env.FORMS_TO_EMAIL],
    subject:`Completed Cedar Lake PO #${job.builder_po_number} | ${job.subdivision} Lot ${job.lot}`,
    text:`Employee: ${profile.full_name||user.email}\nSubdivision: ${job.subdivision}\nLot: ${job.lot}\nBuilder PO: ${job.builder_po_number}\nCompleted builder items: ${count} / ${items.length}\nUnfinished work / return visit:\n${returnSummary||'None'}\nAdditional work: ${extras?.length||0} item(s) (not builder-authorized).\nSubmission: ${submissionId}`,
    attachments:[{filename,content:Buffer.from(bytes).toString('base64')}]
   })
  });
  if(!response.ok)throw new Error('Office email could not be delivered.');
  await admin.from('submissions').update({email_status:'sent',emailed_at:new Date().toISOString()}).eq('id',submissionId);
  return NextResponse.json({id:submissionId,emailed:true});
 }catch(e){
  console.error('End-of-day PO failure:',e instanceof Error?e.message:e);
  await admin.from('submissions').update({email_status:'failed'}).eq('id',submissionId);
  if(!pdfSaved)return NextResponse.json({error:'The completed PO PDF could not be created. The office should check this submission before trying again.',id:submissionId},{status:500});
  return NextResponse.json({id:submissionId,emailed:false,emailError:'The PDF was saved, but email delivery failed. Please contact the office.'});
 }
}
