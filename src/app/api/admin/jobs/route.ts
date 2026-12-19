import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
type BuilderLine={lineNumber:string;description:string;quantity:number;unit:string;unitPrice:number;amount:number};
type JobDraft={builder:string;builderPoNumber:string;project:string;address:string;lot:string;modelElevation:string;superintendent:string;superPhone:string;purchasingAgent:string;terms:string;orderDate:string;builderAuthorizedTotal:number;sourcePath:string;lines:BuilderLine[]};
const bad=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function POST(request:Request){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return bad('Please sign in.',401);
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return bad('Administrator access required.',403);
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return bad('Server is missing its Supabase configuration.',503);
 let body:JobDraft;
 try{if(Number(request.headers.get('content-length')||0)>200000)return bad('Request too large.',413);body=await request.json();}catch{return bad('Invalid JSON.');}
 if(!body||!Array.isArray(body.lines)||body.lines.length===0||body.lines.length>100||!body.project?.trim()||!body.builderPoNumber?.trim()||!body.sourcePath)return bad('Import a builder PO and review the fields before publishing.');
 const strings=[body.builder,body.builderPoNumber,body.project,body.address,body.lot,body.modelElevation,body.superintendent,body.superPhone,body.purchasingAgent,body.terms,body.orderDate];
 if(strings.some(s=>typeof s!=='string'||s.length>240)||typeof body.builderAuthorizedTotal!=='number'||!Number.isFinite(body.builderAuthorizedTotal)||body.builderAuthorizedTotal<0||body.builderAuthorizedTotal>100000000)return bad('Invalid builder PO details.');
 const ownerPrefix='source/'+user.id+'/';
 if(!body.sourcePath.startsWith(ownerPrefix)||!/^source\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(body.sourcePath))return bad('Original PDF does not belong to this account.',403);
 if(body.lines.some(l=>!l||typeof l.lineNumber!=='string'||l.lineNumber.length>16||typeof l.description!=='string'||!l.description.trim()||l.description.length>1000||typeof l.unit!=='string'||l.unit.length>15||!Number.isFinite(l.quantity)||l.quantity<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0||!Number.isFinite(l.amount)))return bad('Please review the imported line items.');
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error:objectError}=await admin.storage.from('forms').info(body.sourcePath);
 if(objectError)return bad('Original PDF missing. Re-import the builder PO.',422);
 const {data:job,error}=await admin.from('jobs').insert({
  builder_name:body.builder,builder_po_number:body.builderPoNumber,subdivision:body.project,project_address:body.address,lot:body.lot,
  model_elevation:body.modelElevation,superintendent:body.superintendent,superintendent_phone:body.superPhone,
  purchasing_agent:body.purchasingAgent,terms:body.terms,builder_order_date:body.orderDate,
  authorized_total:body.builderAuthorizedTotal,original_pdf_path:body.sourcePath,created_by:user.id
 }).select('id').single();
 if(error||!job)return bad(error?.code==='23505'?'This builder PO has already been imported.':'Could not create job.',error?.code==='23505'?409:500);
 const rows=body.lines.map((l,i)=>({job_id:job.id,sort_order:i,builder_line_number:l.lineNumber,description:l.description,
  quantity:l.quantity,unit:l.unit,unit_price:l.unitPrice,amount:l.amount}));
 const {error:lineError}=await admin.from('job_scope_items').insert(rows);
 if(lineError){await admin.from('jobs').delete().eq('id',job.id);return bad('Could not publish builder scope.',500);}
 return NextResponse.json({jobId:job.id},{status:201});
}
