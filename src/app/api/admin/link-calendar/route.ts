import {NextResponse} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createClient as adminClient} from '@supabase/supabase-js';
import {getGoogleSchedule} from '@/lib/calendar-feed';
export async function POST(request:Request){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();
 if(!user)return NextResponse.json({error:'Please sign in'},{status:401});
 const {data:profile}=await db.from('profiles').select('role,active').eq('id',user.id).maybeSingle();
 if(!profile?.active||profile.role!=='admin')return NextResponse.json({error:'Administrator access required'},{status:403});
 let body:{jobId:string;eventUid:string};try{body=await request.json();}catch{return NextResponse.json({error:'Invalid request'},{status:400});}
 if(!/^[a-f0-9-]{36}$/i.test(body.jobId||'')||typeof body.eventUid!=='string'||body.eventUid.length>400)return NextResponse.json({error:'Invalid job or event.'},{status:400});
 const feed=await getGoogleSchedule();
 if(feed.error||!feed.configured)return NextResponse.json({error:'Google Calendar is not configured or reachable.'},{status:503});
 const event=feed.events.find(e=>e.uid===body.eventUid);
 if(!event)return NextResponse.json({error:'Event not found in the Google Calendar feed.'},{status:404});
 if(!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.env.NEXT_PUBLIC_SUPABASE_URL)return NextResponse.json({error:'Server not configured'},{status:503});
 const admin=adminClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error}=await admin.from('jobs').update({google_calendar_event_id:event.uid}).eq('id',body.jobId);
 if(error)return NextResponse.json({error:'Could not link calendar event.'},{status:500});
 return NextResponse.json({ok:true});
}
