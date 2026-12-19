import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,PDFName} from 'pdf-lib';
import {renderCLCImportedPO} from '../src/lib/clc-po-template.ts';

test('CLC PO download keeps the two-page design and removes Acrobat widgets safely',async()=>{
 const template=await PDFDocument.create();
 const one=template.addPage([612,792]);
 template.addPage([612,792]);
 const field=template.getForm().createTextField('po_number_p1');
 field.addToPage(one,{x:321,y:680,width:121,height:16});
 const bytes=await template.save();
 const job={
  builder_po_number:'1252.1-C-001615',subdivision:'The Village at Clawson Park Single Family',
  lot:'026',project_address:'906 N Selfridge Boulevard\nClawson, MI 48017',
  model_elevation:'2455 - 2455 FAIRFAX',builder_order_date:'08/31/2026',
  superintendent:'Superintendent',purchasing_agent:'Agent',terms:'PAY NOW',authorized_total:5970.25
 };
 const result=await renderCLCImportedPO(bytes,job,[{
  builder_line_number:'0010',description:'Install interior doors and case all windows',
  quantity:2455,unit:'LS',unit_price:1.15,amount:2823.25,completed:true
 }],{completionDate:'12/19/2026',notes:'Return visit required for shoe and hardware.'});
 const pdf=await PDFDocument.load(result);
 assert.equal(pdf.getPageCount(),3);
 assert.equal(pdf.catalog.get(PDFName.of('AcroForm')),undefined);
 assert.equal(pdf.getPages()[0].node.get(PDFName.of('Annots')),undefined);
 assert.ok(result.length>500);
});
