import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
import {renderCLCImportedPO} from '@/lib/clc-po-template';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[a-f0-9-]{36}$/i.test(id))return new Response('Job not found',{status:404});
 const db=await createClient(),{data:{user}}=await db.auth.getUser();
 if(!user)return new Response('Sign in required',{status:401});
 const {data:profile}=await db.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return new Response('Administrator only',{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return new Response('Server not configured',{status:503});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const [{data:job,error:jobError},{data:lines,error:linesError},{data:template, error:templateError}]=await Promise.all([
  admin.from('jobs').select('builder_po_number,subdivision,lot,project_address,model_elevation,builder_order_date,superintendent,purchasing_agent,terms,authorized_total').eq('id',id).maybeSingle(),
  admin.from('job_scope_items').select('builder_line_number,description,quantity,unit,unit_price,amount').eq('job_id',id).order('sort_order'),
  admin.storage.from('forms').download('templates/clc-purchase-order.pdf')
 ]);
 if(jobError||!job)return new Response('Job not found',{status:404});
 if(linesError||!lines?.length)return new Response('Builder scope is missing',{status:422});
 if(templateError||!template)return new Response('Upload the CLC PO template in Admin → Job Management first.',{status:503});
 try{
  const bytes=await renderCLCImportedPO(await template.arrayBuffer(),job,lines);
  const safe=(s:string)=>s.replace(/[^A-Za-z0-9._-]/g,'_');
  const filename='CLC_PO_'+safe(job.subdivision)+'_Lot_'+safe(job.lot)+'_'+safe(job.builder_po_number)+'.pdf';
  return new NextResponse(Uint8Array.from(bytes),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+filename+'"','Cache-Control':'private, no-store'}});
 }catch(e){return new Response(e instanceof Error?e.message:'Could not render Cedar Lake PO',{status:422});}
}
