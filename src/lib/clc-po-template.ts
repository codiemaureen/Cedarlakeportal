import {PDFDocument,StandardFonts} from 'pdf-lib';
export type CLCJob={
 builder_po_number:string;subdivision:string;lot:string;project_address:string;
 model_elevation:string;builder_order_date:string;superintendent:string;
 purchasing_agent:string;terms:string;authorized_total:number;
};
export type CLCScope={
 builder_line_number:string;description:string;quantity:number|string;
 unit:string;unit_price:number|string;amount:number|string;
};
const money=(value:number|string)=>Number(value||0).toFixed(2);
function clean(value:unknown){return String(value??'').replace(/[^\x20-\x7E\n]/g,' ').trim();}
export async function renderCLCImportedPO(templateBytes:ArrayBuffer|Uint8Array,job:CLCJob,lines:CLCScope[]):Promise<Uint8Array>{
 if(!lines.length)throw new Error('No scope items exist for this PO.');
 // This CLC two-page Acrobat template has exactly 27 original line-item fields.
 // Fail explicitly rather than silently dropping contractual work.
 if(lines.length>27)throw new Error('The CLC PO template supports 27 lines; this job has '+lines.length+'. An extended template is required.');
 const pdf=await PDFDocument.load(templateBytes);
 const form=pdf.getForm(),font=await pdf.embedFont(StandardFonts.Helvetica);
 function set(name:string,value:unknown,size=9){
  try{
   const field=form.getTextField(name);
   field.setText(clean(value));
   field.setFontSize(size);
   field.updateAppearances(font);
  }catch(e){
   if(/No field with name/.test(String(e)))throw new Error('CLC PO template is missing '+name+'. Upload the supplied template.');
   throw e;
  }
 }
 // Replace the interactive page-management buttons with a clean printable document.
 for(const name of ['add_main','remove_main']){
  try{form.removeField(form.getField(name));}catch{/* Some template versions omit these controls. */}
 }
 const [line1='',line2='']=clean(job.project_address).split(/\n/,2);
 for(const suffix of ['p1','p2']){
  set('po_number_'+suffix,job.builder_po_number);
  set('completion_date_'+suffix,'');
  set('subdivision_'+suffix,job.subdivision,8);
  set('lot_'+suffix,job.lot);
  set('project_address_line1_'+suffix,line1,8);
  set('project_address_line2_'+suffix,line2,8);
 }
 set('model_elevation',job.model_elevation,8);
 set('order_date',job.builder_order_date);
 set('superintendent',job.superintendent,8);
 set('purchasing_agent',job.purchasing_agent,8);
 set('terms',job.terms,8);
 set('authorized_total','$'+money(job.authorized_total));
 set('tax','');
 set('builder_notes','Builder PO imported and reviewed by Cedar Lake Carpentry. Crew checklist provided for completion tracking.',8);
 for(let i=0;i<lines.length;i++){
  const line=lines[i],n=String(i+1).padStart(2,'0');
  set('item_'+n+'_line_number',line.builder_line_number,7);
  set('item_'+n+'_description',line.description,7);
  set('item_'+n+'_qty',line.quantity,7);
  set('item_'+n+'_unit',line.unit,7);
  set('item_'+n+'_price',money(line.unit_price),7);
  set('item_'+n+'_amount',money(line.amount),7);
  // Leave "Done" unchecked: this is the office's original scope, not completed work.
 }
 // Static final PDF: cannot accidentally alter the builder-approved scope via form controls.
 form.flatten();
 return pdf.save();
}
