import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
import {PDFDocument} from 'pdf-lib';
export const runtime='nodejs';
const TEMPLATE_PATH='templates/clc-purchase-order.pdf';
export async function POST(request:Request){
 const db=await createClient(),{data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required'},{status:401});
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'Administrator only'},{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Storage not configured'},{status:503});
 const body=await request.formData(),file=body.get('file');
 if(!(file instanceof File)||file.size>2_000_000||file.size===0||!file.name.toLowerCase().endsWith('.pdf'))
  return NextResponse.json({error:'Upload the CLC PO template as a PDF (2 MB maximum)'},{status:400});
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')return NextResponse.json({error:'Not a PDF'},{status:400});
 try{
  const pdf=await PDFDocument.load(bytes);
  const form=pdf.getForm();
  for(const field of ['po_number_p1','subdivision_p1','item_01_description','authorized_total','item_27_description'])
   form.getTextField(field);
  if(pdf.getPageCount()!==2)throw new Error('Expected 2 pages');
 }catch{return NextResponse.json({error:'The PDF must be the supplied two-page Cedar Lake PO with its original fillable fields.'},{status:422});}
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await admin.storage.from('forms').upload(TEMPLATE_PATH,bytes,{contentType:'application/pdf',upsert:true});
 if(error)return NextResponse.json({error:'Unable to store template. Please try again.'},{status:500});
 return NextResponse.json({ok:true});
}
export async function GET(){
 const db=await createClient(),{data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required'},{status:401});
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'Administrator only'},{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({configured:false});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await admin.storage.from('forms').info(TEMPLATE_PATH);
 return NextResponse.json({configured:!error});
}
