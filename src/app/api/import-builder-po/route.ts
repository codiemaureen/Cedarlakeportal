import {NextResponse} from 'next/server';
import {createClient as adminClient} from '@supabase/supabase-js';
import {createClient} from '@/lib/supabase/server';
import {extractTextItems,getDocumentProxy} from 'unpdf';
import {parseRobertsonPo} from '@/lib/builder-po-parser';
export const runtime='nodejs';
export async function POST(request:Request){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Please sign in.'},{status:401});
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'Only an administrator can import builder POs.'},{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL)
  return NextResponse.json({error:'Office setup is incomplete. Contact your administrator.'},{status:503});
 let form:FormData;try{form=await request.formData();}catch{return NextResponse.json({error:'Invalid upload.'},{status:400});}
 const selectedBuilder=form.get('builder');
 if(selectedBuilder!=='Robertson Brothers')return NextResponse.json({error:'No import template available for this builder. Select Robertson Brothers for Robertson-issued POs.'},{status:422});
 const file=form.get('file');
 if(!(file instanceof File)||file.size===0||file.size>8*1024*1024||!file.name.toLowerCase().endsWith('.pdf'))
  return NextResponse.json({error:'Select a PDF smaller than 8 MB.'},{status:400});
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')
  return NextResponse.json({error:'This is not a valid PDF.'},{status:400});
 try{
  const pdf=await getDocumentProxy(bytes.slice(),{maxImageSize:16_777_216});
  let parsed;
  try{
   if(pdf.numPages>15) return NextResponse.json({error:'PO is too long (15-page limit).'},{status:400});
   const {items}=await extractTextItems(pdf);
   parsed=parseRobertsonPo(items.map(page=>page.map(({str,x,y,width,height})=>({str,x,y,width,height}))));
   // The company at the top of this PO can be a legal issuing entity (e.g., Clawson Schalm LLC).
   // It is not necessarily the builder. Use the verified admin-selected adapter identity.
   parsed.builder=selectedBuilder;
  }finally{await pdf.loadingTask.destroy();}
  if(parsed.lines.length===0||parsed.lines.length>100||!parsed.builderPoNumber)
   return NextResponse.json({error:'Could not read this builder PO. Use a text-based Robertson Brothers PO or enter the form manually.'},{status:422});

  const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const sourcePath=`source/${user.id}/${crypto.randomUUID()}.pdf`;
  const {error:uploadError}=await admin.storage.from('forms').upload(sourcePath,bytes,{contentType:'application/pdf',upsert:false});
  if(uploadError)throw new Error('Could not store the builder PO.');
  return NextResponse.json({data:parsed,sourcePath});
 }catch(e){
  console.error('Builder PO import error:',e instanceof Error?e.message:'Unknown parser error');
  return NextResponse.json({error:'Unable to import this PDF. Make sure it is a text-based Robertson Brothers PO and try again.'},{status:422});
 }
}
