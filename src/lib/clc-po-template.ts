import {PDFDocument,PDFName,StandardFonts,rgb,type PDFPage,type PDFFont} from 'pdf-lib';

export type CLCJob={
 builder_po_number:string;subdivision:string;lot:string;project_address:string;
 model_elevation:string;builder_order_date:string;superintendent:string;
 purchasing_agent:string;terms:string;authorized_total:number;
};
export type CLCScope={
 builder_line_number:string;description:string;quantity:number|string;
 unit:string;unit_price:number|string;amount:number|string;completed?:boolean;
};
export type CLCOutputOptions={completionDate?:string;notes?:string;additionalWork?:Array<{description:string;quantity:number;unit:string;unitPrice:number}>};
const safe=(value:unknown)=>String(value??'').replace(/[^\x20-\x7e\n]/g,' ').trim();
const amount=(value:number|string)=>Number(value||0).toFixed(2);
function wrap(text:string,font:PDFFont,size:number,width:number):string[]{
 const lines:string[]=[];
 for(const segment of safe(text).split('\n')){
  let line='';
  for(const word of segment.split(/\s+/).filter(Boolean)){
   const next=line?line+' '+word:word;
   if(font.widthOfTextAtSize(next,size)<=width){line=next;continue;}
   if(line){lines.push(line);line='';}
   if(font.widthOfTextAtSize(word,size)<=width){line=word;continue;}
   let part='';
   for(const character of word){
    if(font.widthOfTextAtSize(part+character,size)>width&&part){lines.push(part);part='';}
    part+=character;
   }
   line=part;
  }
  lines.push(line);
 }
 return lines;
}
function textAt(page:PDFPage,font:PDFFont,value:unknown,x:number,top:number,width:number,height:number,size=9,maxLines=1){
 let current=size,lines=wrap(safe(value),font,current,width);
 while((lines.length>maxLines||lines.length*current*1.12>height)&&current>5.3){
  current-=.3;lines=wrap(safe(value),font,current,width);
 }
 if(lines.length>maxLines||lines.length*current*1.12>height)throw new Error('Text too long for CLC PO: '+safe(value).slice(0,80));
 const baseline=page.getHeight()-top-current-1;
 lines.forEach((line,index)=>page.drawText(line,{x,y:baseline-index*current*1.12,size:current,font,color:rgb(.11,.15,.13)}));
}
function notesPage(pdf:PDFDocument,font:PDFFont,bold:PDFFont,job:CLCJob,notes:string,additional:CLCOutputOptions['additionalWork']){
 let page!:PDFPage;let y=0;
 function startPage(){
  page=pdf.addPage([612,792]);y=740;
  page.drawText('CEDAR LAKE CARPENTRY, INC.',{x:34,y,size:13,font:bold});y-=30;
  page.drawText('PO # '+safe(job.builder_po_number)+'  |  '+safe(job.subdivision).slice(0,50)+'  | Lot '+safe(job.lot),{x:34,y,size:9,font});y-=25;
  page.drawText('INSTRUCTIONS / UNFINISHED WORK / RETURN VISIT NOTES',{x:34,y,size:11,font:bold});y-=22;
 }
 startPage();
 const write=(value:string,sz=9)=>{
  for(const line of wrap(value,font,sz,536)){
   if(y<65)startPage();
   page.drawText(line,{x:38,y,size:sz,font});y-=sz+5;
  }
 };
 if(notes)write(notes);
 if(additional?.length){
  if(y<110)startPage();
  y-=16;page.drawText('ADDITIONAL WORK - NOT ON BUILDER PO',{x:34,y,size:11,font:bold});y-=20;
  for(const line of additional)write(safe(line.description)+' | Qty '+line.quantity+' '+safe(line.unit)+' | Unit $'+amount(line.unitPrice));
  y-=8;write('Additional work requires separate authorization and is not included in builder authorized total.',8);
 }
}
export async function renderCLCImportedPO(
 templateBytes:ArrayBuffer|Uint8Array,job:CLCJob,lines:CLCScope[],options:CLCOutputOptions={}
):Promise<Uint8Array>{
 if(!lines.length)throw new Error('No scope items exist for this PO.');
 if(lines.length>27)throw new Error('The CLC PO template supports 27 lines. This job has '+lines.length+'. Extended pages are required.');
 const pdf=await PDFDocument.load(templateBytes);
 if(pdf.getPageCount()!==2)throw new Error('Expected the original two-page Cedar Lake PO.');
 const [p1,p2]=pdf.getPages();
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 // The editable Acrobat template has orphaned widget references to dynamic/hidden pages.
 // pdf-lib form.flatten() traverses those invalid /P references and raises:
 // "Could not find page for PDFRef ...". Instead discard all widget annotations
 // and its AcroForm dictionary and overlay values directly on the printed artwork.
 for(const page of [p1,p2])page.node.delete(PDFName.of('Annots'));
 pdf.catalog.delete(PDFName.of('AcroForm'));
 const header=(page:PDFPage)=>{
  textAt(page,regular,job.builder_po_number,321,97,121,16,8);
  textAt(page,regular,options.completionDate||'',452,97,136,16,8);
  textAt(page,regular,job.subdivision,321,122,185,16,8);
  textAt(page,regular,job.lot,516,122,72,16,9);
  const addr=safe(job.project_address).split('\n');
  textAt(page,regular,addr[0]||'',321,147,267,11,8);
  textAt(page,regular,addr.slice(1).join(' ')||'',321,160,267,12,8);
 };
 header(p1);header(p2);
 textAt(p1,regular,job.model_elevation,321,181,172,13,8);
 textAt(p1,regular,job.builder_order_date,501,181,87,13,8);
 textAt(p1,regular,job.superintendent,321,205,267,13,8);
 textAt(p1,regular,job.purchasing_agent,321,229,117,13,8);
 textAt(p1,regular,job.terms,448,229,140,13,8);
 for(const [index,line] of lines.entries()){
  const first=index<15;
  const page=first?p1:p2;
  const offset=first?index:index-15;
  const top=(first?276:213)+offset*32;
  const rectTop=(first?277.5:214.5)+offset*32;
  page.drawRectangle({x:31,y:page.getHeight()-rectTop-13,width:13,height:13,borderColor:rgb(.32,.34,.33),borderWidth:.6});
  if(line.completed)page.drawText('X',{x:33,y:page.getHeight()-rectTop-11,font:bold,size:11});
  textAt(page,regular,line.builder_line_number,60,top,30,16,7.3);
  textAt(page,regular,line.description,96,top-5,300,26,7.4,3);
  textAt(page,regular,line.quantity,402,top,40,16,7.2);
  textAt(page,regular,line.unit,448,top,28,16,7);
  textAt(page,regular,amount(line.unit_price),482,top,58,16,7);
  textAt(page,regular,amount(line.amount),546,top,40,16,6.8);
 }
 textAt(p2,bold,'$'+amount(job.authorized_total),222,620,118,25,10);
 const notes=safe(options.notes||'');
 const additional=options.additionalWork||[];
 if(notes||additional.length){
  textAt(p2,regular,'See attached continuation notes.',151,640,432,34,8,2);
  notesPage(pdf,regular,bold,job,notes,additional);
 }
 return pdf.save();
}
