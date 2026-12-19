import Link from 'next/link';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {getGoogleSchedule} from '@/lib/calendar-feed';
import {CalendarLink} from '@/components/calendar-link';
export const dynamic='force-dynamic';
export default async function Schedule(){
 const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await db.from('profiles').select('active,role').eq('id',user.id).maybeSingle();if(!profile?.active)redirect('/dashboard');
 const {data:jobs}=await db.from('jobs').select('id,subdivision,lot,google_calendar_event_id,scheduled_start,status').neq('status','archived').limit(500);
 const cal=await getGoogleSchedule();
 const visibleJobs=jobs||[];
 const linked=new Map(visibleJobs.filter(j=>j.google_calendar_event_id).map(j=>[j.google_calendar_event_id!,j]));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const events=cal.events.filter(e=>e.date>=today).filter(e=>profile.role==='admin'||linked.has(e.uid)).slice(0,100);
 return <main><Link href="/dashboard">← Dashboard</Link><h1>Work Schedule</h1>
 <p>Google Calendar is the source of truth. The schedule is read-only here; edit dates in Google Calendar.</p>
 {!cal.configured&&<div className="panel"><p>Calendar integration is not yet connected. An administrator needs to add the private Google Calendar iCal address to Netlify as <code>GOOGLE_CALENDAR_ICS_URL</code>.</p></div>}
 {cal.error&&<p className="alert">{cal.error}</p>}
 <div className="history">{events.map(e=><div className="card" key={e.uid+e.date}><strong>{e.title||'Untitled job'}</strong><p>{e.date}{e.time?' · '+e.time:''}</p>
  {e.location&&<p className="muted">{e.location}</p>}
  {linked.has(e.uid)&&<Link href={'/jobs/'+linked.get(e.uid)!.id}>Open {linked.get(e.uid)!.subdivision} — Lot {linked.get(e.uid)!.lot}</Link>}
  {profile.role==='admin'&&<CalendarLink uid={e.uid} jobs={visibleJobs.map(j=>({id:j.id,subdivision:j.subdivision,lot:j.lot,google_calendar_event_id:j.google_calendar_event_id}))}/>}
 </div>)}</div>
 {!cal.error&&cal.configured&&events.length===0&&<p>No upcoming {profile.role==='admin'?'calendar events':'assigned calendar jobs'} found.</p>}
 <p className="muted">This first calendar reader supports regular events. Recurring event expansion and automatic lot matching will be added after we test your actual Google Calendar schedule.</p>
 </main>;
}
