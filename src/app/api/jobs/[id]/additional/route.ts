import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Sign in required.'},{status:401});
 const {data:p}=await db.from('profiles').select('active').eq('id',user.id).maybeSingle();
 if(!p?.active)return NextResponse.json({error:'Inactive user.'},{status:403});
 const {data:job}=await db.from('jobs').select('id').eq('id',id).maybeSingle();
 if(!job)return NextResponse.json({error:'Job not assigned.'},{status:403});
 let body:{description:string;quantity?:number;unit?:string;unitPrice?:number|null};try{body=await request.json();}catch{return NextResponse.json({error:'Invalid request'},{status:400});}
 if(typeof body.description!=='string'||!body.description.trim()||body.description.length>1000||
  (body.quantity!==undefined&&(!Number.isFinite(body.quantity)||body.quantity<=0||body.quantity>100000))||
  (body.unit!==undefined&&(typeof body.unit!=='string'||!body.unit.trim()||body.unit.length>15))||
  (body.unitPrice!==undefined&&body.unitPrice!==null&&(!Number.isFinite(body.unitPrice)||body.unitPrice<0||body.unitPrice>10000000)))
  return NextResponse.json({error:'Enter a description, valid quantity and unit. Price is optional.'},{status:400});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server not configured.'},{status:503});
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:item,error}=await admin.from('job_additional_work').insert({job_id:id,entered_by:user.id,description:body.description.trim(),quantity:body.quantity??1,unit:body.unit?.trim()||'LS',estimated_unit_price:body.unitPrice??null}).select('id,description,quantity,unit,estimated_unit_price').single();
 if(error)return NextResponse.json({error:'Unable to save additional work.'},{status:500});
 return NextResponse.json({item},{status:201});
}
