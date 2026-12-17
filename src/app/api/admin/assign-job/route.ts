import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
 const {data:profile}=await supabase.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'Admin only.'},{status:403});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server configuration missing.'},{status:503});
 let body:{jobId:string;employeeIds:string[]};
 try{body=await request.json();}catch{return NextResponse.json({error:'Invalid JSON'},{status:400});}
 const uuid=/^[a-f0-9-]{36}$/i;
 if(!uuid.test(body.jobId||'')||!Array.isArray(body.employeeIds)||body.employeeIds.length>100||body.employeeIds.some(id=>typeof id!=='string'||!uuid.test(id)))return NextResponse.json({error:'Invalid assignment'},{status:400});
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:job}=await admin.from('jobs').select('id').eq('id',body.jobId).maybeSingle();
 if(!job)return NextResponse.json({error:'Job not found.'},{status:404});
 const ids=[...new Set(body.employeeIds)];
 if(ids.length){const {data:active}=await admin.from('profiles').select('id').in('id',ids).eq('active',true).eq('role','employee');
 if(active?.length!==ids.length)return NextResponse.json({error:'One or more employees are inactive or invalid.'},{status:422});}
 const {error:delErr}=await admin.from('job_assignments').delete().eq('job_id',body.jobId);
 if(delErr)return NextResponse.json({error:'Unable to update assignments.'},{status:500});
 if(ids.length){const {error}=await admin.from('job_assignments').insert(ids.map(employee_id=>({job_id:body.jobId,employee_id})));
 if(error)return NextResponse.json({error:'Unable to save assignments.'},{status:500});}
 return NextResponse.json({ok:true});
}
