/**
 * Read-only Google Calendar iCal feed adapter.
 * This limited parser handles standard single-instance VEVENTs, including
 * folded lines and UTC/local timestamps. RRULE expansion is a follow-up.
 * Keep the secret calendar URL on the server only.
 */
export type CalendarEvent={uid:string;title:string;date:string;time:string;location:string;description:string;endDate:string;endTime:string};
function unescapeIcs(s:string){return s.replace(/\\n/gi,'\n').replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\\\/g,'\\');}
function parseValue(v:string,utc:boolean){
 if(/^\d{8}$/.test(v))return {date:`${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6,8)}`,time:''};
 const match=v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?Z?$/);
 if(!match)return {date:'',time:''};
 if(utc){const date=new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]||'00'}Z`);
  if(Number.isNaN(date.getTime()))return {date:'',time:''};
  const dateStr=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
  return {date:dateStr,time:new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',minute:'2-digit'}).format(date)};
 }
 return {date:`${match[1]}-${match[2]}-${match[3]}`,time:`${match[4]}:${match[5]}`};
}
export function parseCalendarFeed(text:string):CalendarEvent[]{
 const unfolded=text.replace(/\r\n[ \t]/g,'').replace(/\n[ \t]/g,'').split(/\r?\n/);
 let lines:string[]|null=null;const out:CalendarEvent[]=[];
 for(const line of unfolded){
  if(line==='BEGIN:VEVENT'){lines=[];continue;}
  if(line==='END:VEVENT'&&lines){
   const values=new Map<string,{value:string;utc:boolean}>();
   for(const item of lines){const split=item.indexOf(':');if(split<0)continue;
    const key=item.slice(0,split).split(';')[0].toUpperCase();
    values.set(key,{value:item.slice(split+1),utc:item.slice(split+1).endsWith('Z')});
   }
   const get=(k:string)=>values.get(k)?.value||'';
   const start=parseValue(get('DTSTART'),values.get('DTSTART')?.utc||false);
   const end=parseValue(get('DTEND'),values.get('DTEND')?.utc||false);
   if(get('UID')&&start.date)out.push({uid:get('UID'),title:unescapeIcs(get('SUMMARY')),date:start.date,time:start.time,endDate:end.date,endTime:end.time,
    location:unescapeIcs(get('LOCATION')),description:unescapeIcs(get('DESCRIPTION'))});
   lines=null;continue;
  }
  if(lines)lines.push(line);
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
}
export async function getGoogleSchedule(){
 const url=process.env.GOOGLE_CALENDAR_ICS_URL;
 if(!url)return {events:[] as CalendarEvent[],configured:false,error:''};
 let parsed:URL;try{parsed=new URL(url);}catch{return {events:[] as CalendarEvent[],configured:true,error:'Invalid calendar URL configuration.'};}
 if(parsed.protocol!=='https:'||parsed.hostname!=='calendar.google.com')return {events:[] as CalendarEvent[],configured:true,error:'Only secure Google Calendar private feeds are supported.'};
 try{
  const response=await fetch(url,{next:{revalidate:300},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error('Calendar request failed');
  const text=await response.text();if(text.length>2_000_000||!text.includes('BEGIN:VCALENDAR'))throw new Error('Invalid calendar data');
  return {events:parseCalendarFeed(text),configured:true,error:''};
 }catch{return {events:[] as CalendarEvent[],configured:true,error:'The Google Calendar feed is temporarily unavailable.'};}
}
