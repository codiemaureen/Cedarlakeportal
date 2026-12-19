import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const uuid=/^[a-f0-9-]{36}$/i;
 if(!uuid.test(id))return NextResponse.json({error:'Invalid job'},{status:400});
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required'},{status:401});
 let body:{scopeItemId:string;reason:string;notes:string};
 try{body=await request.json();}catch{return NextResponse.json({error:'Invalid request'},{status:400});}
 if(!uuid.test(body.scopeItemId||'')||!['materials_missing','area_not_ready','shoe_hardware','other'].includes(body.reason)||typeof body.notes!=='string'||body.notes.length>500)
  return NextResponse.json({error:'Choose a valid reason (notes up to 500 characters).'},{status:400});
 const [{data:p},{data:job},{data:item},{data:check}]=await Promise.all([
  db.from('profiles').select('active').eq('id',user.id).maybeSingle(),
  db.from('jobs').select('id').eq('id',id).maybeSingle(),
  db.from('job_scope_items').select('id').eq('job_id',id).eq('id',body.scopeItemId).maybeSingle(),
  db.from('job_completion_checks').select('scope_item_id').eq('job_id',id).eq('scope_item_id',body.scopeItemId).maybeSingle()
 ]);
 if(!p?.active||!job)return NextResponse.json({error:'Job not assigned'},{status:403});
 if(!item)return NextResponse.json({error:'Scope line not found'},{status:404});
 if(check)return NextResponse.json({error:'Uncheck this line before reporting unfinished work.'},{status:409});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server not configured'},{status:503});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await admin.from('job_return_items').upsert({
  job_id:id,scope_item_id:body.scopeItemId,reason:body.reason,notes:body.notes.trim(),reported_by:user.id,updated_at:new Date().toISOString()
 },{onConflict:'job_id,scope_item_id'});
 if(error)return NextResponse.json({error:'Could not save unfinished-work reason'},{status:500});
 return NextResponse.json({ok:true});
}
