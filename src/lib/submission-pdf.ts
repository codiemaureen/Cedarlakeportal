import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
export type SubmissionLine={description:string;quantity:number;unit:string;unitPrice:number;lineNumber?:string;completed?:boolean;additional?:boolean};
export type SubmissionPayload={
 type:'po'|'vpo';project:string;address:string;lot:string;superintendent:string;superPhone:string;
 notes:string;lines:SubmissionLine[];builderPoNumber?:string;builderName?:string;builderOrderDate?:string;
 modelElevation?:string;completionDate?:string;purchasingAgent?:string;terms?:string;
 builderAuthorizedTotal?:number;sourcePath?:string;
};
function wrap(s:string,max=93){const out:string[]=[];for(const paragraph of s.split(/\n/)){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;if((line+' '+word).length>max){if(line)out.push(line);line=word;}else line=line?line+' '+word:word;}out.push(line);}return out;}
export async function makePdf(doc:SubmissionPayload,id:string,name:string){
 const pdf=await PDFDocument.create();
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const W=612,H=792,left=40,right=572;
 let page=pdf.addPage([W,H]);let y=H-45;
 const safe=(s:string)=>s.replace(/[^\x20-\x7e]/g,' ');
 const draw=(s:string,size=9,b=false,indent=0)=>{
  page.drawText(safe(s),{x:left+indent,y,size,font:b?bold:regular,color:rgb(.13,.22,.18)});
  y-=size+6;
 };
 const header=(continuation=false)=>{
  draw('CEDAR LAKE CARPENTRY, INC.',15,true);
  draw('26948 Carrington Place, Harrison Township, MI 48045',8);
  draw('810-397-0281 | cedarlakecarpentry@gmail.com',8);y-=7;
  draw(doc.type==='po'?'PURCHASE ORDER / CREW CHECKLIST':'VENDOR PURCHASE ORDER',13,true);
  if(continuation)draw('CONTINUED',9,true);
  y-=7;
 };
 const pageBreak=()=>{page=pdf.addPage([W,H]);y=H-45;header(true);};
 const ensure=(height=35)=>{if(y<height+45)pageBreak();};
 header();
 draw('Reference: '+id,7);
 draw('Employee: '+name.slice(0,80));
 if(doc.builderPoNumber)draw('Builder PO #: '+doc.builderPoNumber+' | '+(doc.builderName||''),9,true);
 if(doc.builderOrderDate)draw('Order Date: '+doc.builderOrderDate+(doc.completionDate?' | Completion Date: '+doc.completionDate:''),9);
 for(const [label,value] of [['Subdivision / Project',doc.project],['Project Address',doc.address],['Lot / Unit',doc.lot],['Model / Elevation',doc.modelElevation||''],['Superintendent',doc.superintendent],['Superintendent Phone',doc.superPhone],['Purchasing Agent',doc.purchasingAgent||''],['Terms',doc.terms||'']]){
  if(!value)continue;
  for(const line of wrap(label+': '+value,100)){ensure();draw(line,8);}
 }
 if(!doc.builderPoNumber)draw('Submitted: '+new Date().toLocaleString('en-US',{timeZone:'America/Detroit'}),8);
 y-=8;
 const imported=Boolean(doc.builderPoNumber);
 const builderLines=doc.lines.filter(l=>!l.additional);
 const extras=doc.lines.filter(l=>l.additional);
 function section(title:string,lines:SubmissionLine[]){
  ensure(45);draw(title,12,true);y-=4;
  for(const [index,line] of lines.entries()){
   const number=(line.lineNumber||String(index+1).padStart(4,'0')).slice(0,16);
   const done=imported?(line.completed?'[X]':'[ ]'):'';
   const amount=line.quantity*line.unitPrice;
   ensure(55);
   draw([done,number,'Qty '+line.quantity+' '+line.unit,'Unit $'+line.unitPrice.toFixed(4),'Amount $'+amount.toFixed(2)].filter(Boolean).join(' | '),8,true);
   for(const part of wrap(line.description,105)){ensure(23);draw(part,9,false,8);}
   y-=6;
   page.drawLine({start:{x:left,y:y+2},end:{x:right,y:y+2},color:rgb(.86,.89,.86),thickness:.5});
  }
 }
 if(imported){
  ensure(35);draw('Check each item when its assigned work is complete.',9,true);y-=6;
  section('BUILDER SCOPE',builderLines);
  ensure(45);
  const authorized=doc.builderAuthorizedTotal??builderLines.reduce((s,l)=>s+l.quantity*l.unitPrice,0);
  draw('BUILDER AUTHORIZED TOTAL: $'+authorized.toFixed(2),11,true);
  draw('Completed builder items: '+builderLines.filter(l=>l.completed).length+' / '+builderLines.length,9);
  if(extras.length){y-=10;section('ADDITIONAL WORK - NOT ON BUILDER PO',extras);
   ensure(45);draw('Additional work total (separate): $'+extras.reduce((s,l)=>s+l.quantity*l.unitPrice,0).toFixed(2),11,true);
   draw('Additional items are not included in builder authorized total.',8);
  }
 }else{
  section('ITEMS',doc.lines);ensure(40);
  draw('TOTAL: $'+doc.lines.reduce((s,l)=>s+l.quantity*l.unitPrice,0).toFixed(2),13,true);
 }
 if(doc.notes){ensure(45);y-=10;draw('NOTES',10,true);for(const line of wrap(doc.notes,100)){ensure(23);draw(line,9);}}
 return pdf.save();
}
