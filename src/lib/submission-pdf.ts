import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
export type SubmissionPayload={type:'po'|'vpo';project:string;address:string;lot:string;superintendent:string;superPhone:string;notes:string;lines:Array<{description:string;quantity:number;unit:string;unitPrice:number}>};
function wrapped(s:string,max=87){const out:string[]=[];for(const paragraph of s.split(/\n/)){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;if((line+' '+word).length>max){if(line)out.push(line);line=word;}else line=line?line+' '+word:word;}out.push(line);}return out;}
export async function makePdf(doc:SubmissionPayload,id:string,name:string){
 const pdf=await PDFDocument.create();const regular=await pdf.embedFont(StandardFonts.Helvetica);const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const W=612,H=792,margin=43;let page=pdf.addPage([W,H]),y=H-50;
 const draw=(s:string,size=10,b=false)=>{page.drawText(s.replace(/[^\x20-\x7e]/g,' '),{x:margin,y,size,font:b?bold:regular,color:rgb(.12,.2,.18)});y-=size+8;};
 const fresh=()=>{page=pdf.addPage([W,H]);y=H-50;draw('CEDAR LAKE CARPENTRY, INC.',12,true);draw(doc.type.toUpperCase()+' - CONTINUED',11,true);y-=8;};
 const ensure=(n=30)=>{if(y<n+53)fresh();};
 draw('CEDAR LAKE CARPENTRY, INC.',16,true);draw('26948 Carrington Place, Harrison Township, MI 48045',9);draw('810-397-0281 | cedarlakecarpentry@gmail.com',9);y-=10;
 draw(doc.type==='po'?'PURCHASE ORDER':'VENDOR PURCHASE ORDER',16,true);draw('Reference: '+id,8);draw('Submitted: '+new Date().toLocaleString('en-US',{timeZone:'America/Detroit'}),9);
 draw('Employee: '+name.slice(0,70),10);draw('Project / Subdivision: '+doc.project.slice(0,85),10);
 for(const [key,value] of [['Address',doc.address],['Lot / Unit',doc.lot],['Superintendent',doc.superintendent],['Superintendent Phone',doc.superPhone]])if(value){for(const part of wrapped(key+': '+value,95)){ensure();draw(part,9);}}
 y-=10;draw('ITEMS',12,true);
 let total=0;for(let i=0;i<doc.lines.length;i++){
  const item=doc.lines[i];const amount=Math.round(item.quantity*item.unitPrice*100)/100;total+=amount;ensure(70);
  draw('Item '+(i+1)+' | Qty '+item.quantity+' '+item.unit+' | Unit $'+item.unitPrice.toFixed(2)+' | Amount $'+amount.toFixed(2),9,true);
  for(const text of wrapped(item.description,98)){ensure();draw(text,9);}y-=5;
 }
 ensure(45);draw('TOTAL: $'+total.toFixed(2),14,true);
 if(doc.notes){ensure(45);draw('NOTES',11,true);for(const text of wrapped(doc.notes,95)){ensure();draw(text,9);}}
 return await pdf.save();
}
