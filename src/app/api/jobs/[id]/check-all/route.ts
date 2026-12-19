import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as createAdminClient} from '@supabase/supabase-js';
export async function POST(_request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[a-f0-9-]{36}$/i.test(id))return NextResponse.json({error:'Invalid job'},{status:400});
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required'},{status:401});
 const [{data:profile},{data:job},{data:items}]=await Promise.all([
  db.from('profiles').select('active').eq('id',user.id).maybeSingle(),
  db.from('jobs').select('id').eq('id',id).maybeSingle(),
  db.from('job_scope_items').select('id').eq('job_id',id)
 ]);
 if(!profile?.active||!job)return NextResponse.json({error:'Job not assigned'},{status:403});
 if(!items?.length)return NextResponse.json({error:'No scope lines to mark'},{status:422});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server not configured'},{status:503});
 const admin=createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await admin.from('job_completion_checks').upsert(items.map(item=>({
  job_id:id,scope_item_id:item.id,checked_by:user.id,checked_at:new Date().toISOString()
 })),{onConflict:'job_id,scope_item_id'});
 if(error)return NextResponse.json({error:'Unable to mark all items completed'},{status:500});
 // Successfully completed work must not remain on the return-visit list.
 const {error:clearError}=await admin.from('job_return_items').delete().eq('job_id',id);
 if(clearError)return NextResponse.json({error:'Checks saved, but pending-work cleanup failed; refresh before submitting.'},{status:500});
 return NextResponse.json({ok:true,count:items.length});
}
