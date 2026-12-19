import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
 let body:{scopeItemId:string;checked:boolean};
 try{body=await request.json();}catch{return NextResponse.json({error:'Invalid request'},{status:400});}
 if(!/^[a-f0-9-]{36}$/i.test(id)||!/^[a-f0-9-]{36}$/i.test(body.scopeItemId||'')||typeof body.checked!=='boolean')
  return NextResponse.json({error:'Invalid job or item'},{status:400});
 // These independent reads can run together rather than adding three network round trips.
 const [profileResult,jobResult,itemResult]=await Promise.all([
  db.from('profiles').select('active').eq('id',user.id).maybeSingle(),
  db.from('jobs').select('id').eq('id',id).maybeSingle(),
  db.from('job_scope_items').select('id').eq('job_id',id).eq('id',body.scopeItemId).maybeSingle()
 ]);
 if(!profileResult.data?.active)return NextResponse.json({error:'Inactive user.'},{status:403});
 if(!jobResult.data)return NextResponse.json({error:'Job not assigned.'},{status:403});
 if(!itemResult.data)return NextResponse.json({error:'Item not in this job.'},{status:404});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server not configured.'},{status:503});
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const operation=body.checked?admin.from('job_completion_checks').upsert({job_id:id,scope_item_id:body.scopeItemId,checked_by:user.id,checked_at:new Date().toISOString()}, {onConflict:'job_id,scope_item_id'}):admin.from('job_completion_checks').delete().eq('job_id',id).eq('scope_item_id',body.scopeItemId);
 const {error}=await operation;if(error)return NextResponse.json({error:'Unable to save checkmark.'},{status:500});
 if(body.checked){
  const {error:clearError}=await admin.from('job_return_items').delete().eq('job_id',id).eq('scope_item_id',body.scopeItemId);
  if(clearError)return NextResponse.json({error:'Work completed, but return-visit list could not be updated.'},{status:500});
 }
 return NextResponse.json({ok:true});
}
