import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))return new Response('Not found',{status:404});
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return new Response('Sign in required',{status:401});
 const {data:profile}=await db.from('profiles').select('active').eq('id',user.id).maybeSingle();
 if(!profile?.active)return new Response('Forbidden',{status:403});
 const {data:job}=await db.from('jobs').select('original_pdf_path,builder_po_number').eq('id',id).maybeSingle();
 if(!job)return new Response('Not assigned to job',{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return new Response('Server not configured',{status:503});
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.storage.from('forms').download(job.original_pdf_path);
 if(error||!data)return new Response('Original PDF unavailable',{status:404});
 const name=job.builder_po_number.replace(/[^\w.-]/g,'_');
 return new NextResponse(await data.arrayBuffer(),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="Builder-PO-${name}.pdf"`,'Cache-Control':'private, no-store'}});
}
