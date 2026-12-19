import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRobertsonPo} from '../src/lib/builder-po-parser.ts';

const at=(str,x,y)=>({str,x,y,width:str.length*4,height:10});
test('Robertson PO finds subdivision under Project / Lot despite slight left offset',()=>{
 const first=[
  at('Clawson Schalm, LLC',35,740),
  at('Project /  Lot:',318,664),
  at('The Village at Clawson Park Single Family',312,645),
  at('Lot: 026',312,630),
  at('906 N Selfridge Boulevard',312,615),
  at('CLAWSON, MI 48017',312,600),
  at('1252.1-C-001615',390,501),
  at('Order Date: 08/31/2026',440,480),
  at('Project: The Village at Clawson Park Single Family',40,460),
  at('Lot: 026',204,460),
  at('Model/Elev.:',256,460),
  at('2455 - 2455 FAIRFAX/',302,460),
  at('Swing: Left',415,460)
 ];
 const result=parseRobertsonPo([first]);
 assert.equal(result.project,'The Village at Clawson Park Single Family');
 assert.equal(result.lot,'026');
 assert.equal(result.modelElevation,'2455 - 2455 FAIRFAX');
 assert.ok(!result.warnings.some(x=>x.includes('Subdivision')));
});
test('Model/Elevation is read from one combined PDF span as well',()=>{
 const first=[
  at('Project / Lot:',318,664),at('The Village at Clawson Park Single Family',312,645),
  at('Model/Elev.: 2455 - 2455 FAIRFAX/ Swing: Left Craft: 5050 - Finish Carpentry',40,450)
 ];
 const result=parseRobertsonPo([first]);
 assert.equal(result.modelElevation,'2455 - 2455 FAIRFAX');
});
