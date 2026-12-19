/**
 * Text-position parser for Robertson Brothers / Newstar Crystal Reports POs.
 * This is deliberately format-specific; other builders require their own adapters.
 * No OCR is performed. Always require human review of imported details.
 */
export type PositionedText = {str:string;x:number;y:number;width:number;height:number};
export type BuilderLine = {
 lineNumber:string;description:string;quantity:number;unit:string;unitPrice:number;
 amount:number;completed:boolean;additional:boolean;
};
export type BuilderPo = {
 builder:string;builderPoNumber:string;project:string;address:string;lot:string;
 superintendent:string;superPhone:string;orderDate:string;modelElevation:string;
 purchasingAgent:string;terms:string;builderAuthorizedTotal:number;
 lines:BuilderLine[];warnings:string[];
};
const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
const money=(s:string)=>Number(s.replace(/[$,]/g,''));
function rows(items:PositionedText[]):PositionedText[][]{
 const ordered=items.filter(i=>i.str.trim()).sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows:PositionedText[][]=[];
 for(const item of ordered){
  let group=rows.find(row=>Math.abs(row[0].y-item.y)<3.0);
  if(!group){group=[];rows.push(group);}
  group.push(item);
 }
 return rows.map(row=>row.sort((a,b)=>a.x-b.x));
}
function companion(items:PositionedText[],label:RegExp):string{
 const item=items.find(i=>label.test(i.str));
 if(!item)return '';
 const neighbor=items.filter(i=>i!==item && Math.abs(i.y-item.y)<5 && i.x>=item.x+item.width-2).sort((a,b)=>a.x-b.x)[0];
 return clean(item.str.replace(label,'')||neighbor?.str||'');
}
export function parseRobertsonPo(pages:PositionedText[][]):BuilderPo{
 const first=pages[0]||[];
 const topRows=rows(first).map(row=>row.map(i=>clean(i.str)).join(' '));
 const all=pages.flat();
 const labels=topRows.join('\n');
 // Robertson's printed value begins a few points LEFT of the "Project / Lot:"
 // heading. Use the first non-label row immediately beneath that heading.
 const projectMarker=first.find(i=>/Project\s*\/\s*Lot\s*:/i.test(i.str));
 const rightHeader=projectMarker?first.filter(i=>i.x>=projectMarker.x-25&&i.y<projectMarker.y-4&&i.y>=projectMarker.y-105):[];
 const projectCandidates=rightHeader
  .filter(i=>i.y>=projectMarker!.y-38&&!/^(?:Lot\s*:|Attention\s*:|Ph\s*:|Email\s*:)/i.test(clean(i.str)))
  .sort((a,b)=>b.y-a.y||a.x-b.x);
 const project=clean(projectCandidates[0]?.str||'');
 const street=rightHeader.find(i=>/^\d+\s+.*\b(?:St(?:reet)?|Ave(?:nue)?|Rd|Road|Blvd|Boulevard|Dr(?:ive)?|Lane|Ln|Ct|Court|Way|Place|Pl)\b/i.test(clean(i.str)));
 const city=rightHeader.find(i=>/\b[A-Z]{2}\s*\d{5}(?:-\d{4})?\b/.test(clean(i.str)));
 const poNumber=all.map(i=>clean(i.str)).find(s=>/^\d{3,5}(?:\.\d+)?-[A-Z]-\d{5,}$/.test(s))||'';
 // The model/elevation value may be in a different PDF text span from
 // "Model/Elev.". Reassemble the entire horizontal scope-header row first.
 const scopeHeader=rows(first)
  .map(row=>row.map(i=>clean(i.str)).join(' '))
  .find(line=>/Model\s*\/\s*Elev\.?\s*:/i.test(line))||'';
 const model=clean(scopeHeader.match(/Model\s*\/\s*Elev\.?\s*:\s*(.*?)(?=\s*Swing\s*:|\s*Craft\s*:|$)/i)?.[1]||'')
  .replace(/\s*\/\s*$/,'');
 const orderDate=labels.match(/Order Date:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]||'';
 const builder=clean(first.filter(i=>i.x<180).sort((a,b)=>b.y-a.y)[0]?.str||'');
 const lot=clean(rightHeader.find(i=>/^Lot:\s*\d+/i.test(clean(i.str)))?.str.replace(/^Lot:\s*/i,'')||'');
 const contact=clean(rightHeader.find(i=>/^Attention:/i.test(clean(i.str)))?.str.replace(/^Attention:\s*/i,'')||'');
 const phone=rightHeader.map(i=>i.str).join(' ').match(/Ph:\s*\(?\d{3}\)?\s*[-.]?\s*\d{3}[-.]\d{4}/i)?.[0]?.replace(/^Ph:\s*/i,'')||'';
 const purchasingAgent=companion(first,/^Purch\.\s*Agent:\s*/i);
 const terms=companion(first,/^Terms Code:\s*/i);
 const lines:BuilderLine[]=[];
 for(const page of pages){
  const sorted=page.filter(i=>clean(i.str)).sort((a,b)=>b.y-a.y||a.x-b.x);
  const starts=sorted.filter(i=>i.x>=25&&i.x<63&&/^\d{4}$/.test(clean(i.str))&&i.y>40&&i.y<475);
  for(let j=0;j<starts.length;j++){
   const start=starts[j],next=starts[j+1];
   const group=sorted.filter(i=>i.y<=start.y+5 && i.y>(next?next.y+2:40));
   const column=(lo:number,hi:number)=>group.filter(i=>i.x>=lo&&i.x<hi&&Math.abs(i.y-start.y)<5).sort((a,b)=>a.x-b.x).map(i=>clean(i.str)).join(' ');
   const desc=group.filter(i=>i.x>=62&&i.x<264&&!/^Task:\s*/i.test(clean(i.str))).sort((a,b)=>b.y-a.y||a.x-b.x).map(i=>clean(i.str)).filter(Boolean).join(' ');
   const qty=money(column(265,291));
   const unit=column(291,327);
   const unitPrice=money(column(330,401));
   const amount=money(column(403,478));
   if(!desc||!Number.isFinite(qty)||qty<=0||!Number.isFinite(unitPrice)||!Number.isFinite(amount))continue;
   lines.push({lineNumber:clean(start.str),description:desc.slice(0,1000),quantity:qty,unit:unit||'LS',unitPrice,amount,completed:false,additional:false});
  }
 }
 const warnings:string[]=[];
 const sum=Math.round(lines.reduce((n,i)=>n+i.amount,0)*100)/100;
 const totalRow=rows(pages[pages.length-1]||[]).find(row=>row.some(i=>/^Total:\s*$/i.test(clean(i.str))));
 const sourceTotal=totalRow?money(totalRow.filter(i=>i.x>450).map(i=>i.str).join(' ')):NaN;
 const builderAuthorizedTotal=Number.isFinite(sourceTotal)?sourceTotal:sum;
 if(!poNumber)warnings.push('PO number could not be identified.');
 if(!project)warnings.push('Subdivision could not be identified.');
 if(!lines.length)warnings.push('No line items detected. The PDF may be scanned or use a different builder format.');
 if(Number.isFinite(sourceTotal)&&Math.abs(sum-sourceTotal)>.02)warnings.push('Imported item amounts do not match the builder total. Verify all items before submitting.');
 if(!orderDate)warnings.push('Order date could not be identified.');
 return {builder,builderPoNumber:poNumber,project,address:[street?.str,city?.str].filter(Boolean).join('\n'),lot,superintendent:contact,superPhone:phone,orderDate,modelElevation:model,purchasingAgent,terms,builderAuthorizedTotal,lines,warnings};
}
