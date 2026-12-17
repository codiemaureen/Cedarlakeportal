import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
import {makePdf,type SubmissionPayload} from '@/lib/submission-pdf';
export const runtime='nodejs';
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
function valid(value:unknown):value is SubmissionPayload{
 if(!value||typeof value!=='object')return false;const v=value as Record<string,unknown>;
 const str=(key:string,max:number,required=false)=>typeof v[key]==='string'&&(v[key] as string).length<=max&&(!required||(v[key] as string).trim().length>0);
 return (v.type==='po'||v.type==='vpo')&&str('project',160,true)&&str('address',240)&&str('lot',80)&&str('superintendent',120)&&str('superPhone',50)&&str('notes',1000)&&Array.isArray(v.lines)&&v.lines.length>0&&v.lines.length<=30&&v.lines.every((r:unknown)=>{if(!r||typeof r!=='object')return false;const l=r as Record<string,unknown>;return typeof l.description==='string'&&l.description.trim().length>0&&l.description.length<=1000&&typeof l.unit==='string'&&l.unit.length<=15&&typeof l.quantity==='number'&&Number.isFinite(l.quantity)&&l.quantity>0&&l.quantity<=100000&&typeof l.unitPrice==='number'&&Number.isFinite(l.unitPrice)&&l.unitPrice>=0&&l.unitPrice<=10000000;});
}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return fail('Please sign in again.',401);
 const {data:profile,error:profileError}=await supabase.from('profiles').select('full_name,active').eq('id',user.id).single();
 if(profileError||!profile?.active)return fail('Your employee account is not active.',403);
 const required=['NEXT_PUBLIC_SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','RESEND_API_KEY','FORMS_FROM_EMAIL','FORMS_TO_EMAIL'] as const;
 if(required.some(k=>!process.env[k]))return fail('The office must finish configuring PDF email delivery.',503);
 let payload:unknown;try{if(Number(request.headers.get('content-length')||0)>100000)return fail('Form is too large.',413);payload=await request.json();}catch{return fail('Invalid request.');}
 if(!valid(payload))return fail('Please review the form fields.');
 const data=payload;const id=crypto.randomUUID();const sum=data.lines.reduce((t,r)=>t+Math.round(r.quantity*r.unitPrice*100),0)/100;
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error:insertError}=await admin.from('submissions').insert({id,employee_id:user.id,form_type:data.type,project_name:data.project,address:data.address,lot:data.lot,superintendent:data.superintendent,superintendent_phone:data.superPhone,notes:data.notes,items:data.lines,total:sum,email_status:'processing'});
 if(insertError)return fail('Could not save the form. Verify that the database setup has been applied.',500);
 try{
  const bytes=await makePdf(data,id,profile.full_name||user.email||'Crew Member');const filename=`CLC-${data.type.toUpperCase()}-${id}.pdf`;const path=`${user.id}/${filename}`;
  const {error:storageError}=await admin.storage.from('forms').upload(path,bytes,{contentType:'application/pdf',upsert:false});
  if(storageError)throw new Error('Unable to store the completed PDF.');
  await admin.from('submissions').update({pdf_path:path,email_status:'pending'}).eq('id',id);
  const email=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.FORMS_FROM_EMAIL,to:[process.env.FORMS_TO_EMAIL],subject:`Cedar Lake ${data.type.toUpperCase()} | ${data.project}`,text:`New ${data.type.toUpperCase()} submitted by ${profile.full_name||user.email}.\nProject: ${data.project}\nTotal: $${sum.toFixed(2)}\nReference: ${id}`,attachments:[{filename,content:Buffer.from(bytes).toString('base64')}]})});
  if(!email.ok){await admin.from('submissions').update({email_status:'failed'}).eq('id',id);return NextResponse.json({id,emailed:false,emailError:'Email delivery failed. Please contact the office; the PDF is saved.'});}
  await admin.from('submissions').update({email_status:'sent',emailed_at:new Date().toISOString()}).eq('id',id);
  return NextResponse.json({id,emailed:true});
 }catch{
  await admin.from('submissions').update({email_status:'failed'}).eq('id',id);
  return NextResponse.json({id,emailed:false,emailError:'The PDF or email could not be completed. Contact the office.'});
 }
}
