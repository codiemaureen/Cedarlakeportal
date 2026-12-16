import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!/^[a-f0-9-]{36}$/i.test(id))return new Response('Not found',{status:404});
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return new Response('Unauthorized',{status:401});
 const {data:profile}=await supabase.from('profiles').select('active,role').eq('id',user.id).maybeSingle();if(!profile?.active)return new Response('Forbidden',{status:403});
 const {data:submission}=await supabase.from('submissions').select('employee_id,pdf_path,form_type').eq('id',id).maybeSingle();
 if(!submission?.pdf_path||!(submission.employee_id===user.id||profile.role==='admin'))return new Response('Not found',{status:404});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY)return new Response('Server not configured',{status:503});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.storage.from('forms').download(submission.pdf_path);if(error||!data)return new Response('PDF unavailable',{status:404});
 return new NextResponse(await data.arrayBuffer(),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="CLC-${submission.form_type.toUpperCase()}-${id}.pdf"`,'Cache-Control':'private, no-store'}});
}
