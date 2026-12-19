import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
export const runtime='nodejs';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))return new Response('Not found',{status:404});
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return new Response('Unauthorized',{status:401});
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();
 if(!profile?.active)return new Response('Forbidden',{status:403});
 const {data:submission}=await supabase.from('submissions')
  .select('employee_id,pdf_path,source_pdf_path,form_type,builder_po_number').eq('id',id).maybeSingle();
 if(!submission||!(submission.employee_id===user.id||profile.role==='admin'))return new Response('Not found',{status:404});
 const original=new URL(request.url).searchParams.get('original')==='1';
 const path=original?submission.source_pdf_path:submission.pdf_path;
 if(!path)return new Response('PDF unavailable',{status:404});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return new Response('Server not configured',{status:503});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.storage.from('forms').download(path);
 if(error||!data)return new Response('PDF unavailable',{status:404});
 const filename=original?`Builder-PO-${(submission.builder_po_number||id).replace(/[^\w.-]/g,'_')}.pdf`:`CLC-${submission.form_type.toUpperCase()}-${id}.pdf`;
 return new NextResponse(await data.arrayBuffer(),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${filename}"`,'Cache-Control':'private, no-store'}});
}
