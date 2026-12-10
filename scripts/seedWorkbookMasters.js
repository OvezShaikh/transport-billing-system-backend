import ExcelJS from 'exceljs';
import { sequelize, MasterData } from '../models/index.js';

const filePath=process.argv[2];
if(!filePath){console.error('Usage: node scripts/seedWorkbookMasters.js "./Transport Booking Report 2026-27.xlsx"');process.exit(1);}
const workbook=new ExcelJS.Workbook();
await workbook.xlsx.readFile(filePath);
await sequelize.authenticate();
await sequelize.sync({alter:true});
const collected={customer:new Set(),location:new Set(),destination:new Set(),vehicleType:new Set(),broker:new Set(),plant:new Set(),warehouse:new Set(),route:new Map()};
const normalize=v=>String(v||'').trim().replace(/\s+/g,' ');
const key=v=>normalize(v).toLowerCase();
const getCell=v=>v&&typeof v==='object'?(v.result??v.text??null):v;
const invalidLocation=/^(from|destination|freight|broker|\d+)$/i;
const invalidVehicle=/^(vehicle\s*type|vehicle\s*no\.?|mh\d{2}[a-z]{1,3}\d{3,4})$/i;
const invalidBroker=/^(broker|billing|freight|\d{3,}|\+?\d{10,})$/i;
const aliases={
  chennai:['Channai','Chenni- 2 Deliveries','Chennai(DAIMLER)','Chennai ( Daimler)','Chennai- Daimler'],
  shirwal:['SHIRWAL'],
  pondicherry:['Pondichery','Pondycherry','Pondychery'],
  warehouse:['WAREHOUSE','WARHOUSE']
};
const canonicalFor=value=>{
 const k=key(value);
 for(const [canonical,list] of Object.entries(aliases)) if(k===canonical||list.some(x=>key(x)===k)) return canonical.split(' ').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
 return normalize(value);
};
const add=(category,value)=>{
 const v=normalize(value);
 if(!v) return;
 if(['destination','location'].includes(category)&&(invalidLocation.test(v)||['transport','jai transport','endureance','aam auto'].includes(v.toLowerCase()))) return;
 if(category==='vehicleType'&&invalidVehicle.test(v)) return;
 if(category==='broker'&&invalidBroker.test(v)) return;
 const canonical=canonicalFor(v);
 if(category==='route') return;
 if(!collected[category].has(canonical)) collected[category].add(canonical);
};
for(const sheet of workbook.worksheets){
 if(['Total Summary','WH Vishal'].includes(sheet.name)) continue;
 let headers=null,headerRow=0,isPithampurSheet=false;
 for(let r=1;r<=Math.min(sheet.rowCount,12);r++){
  const values=sheet.getRow(r).values.slice(1).map(getCell);
  const h=values.map(v=>key(v).replace(/[^a-z0-9]/g,''));
  if(h.includes('unostarlrnumbers')&&h.includes('transportername')){isPithampurSheet=true;const title=sheet.getRow(2).values.map(getCell).filter(Boolean).join(' ');const match=title.match(/Billed to\\s+(.*?)\\s+from\\s+/i);add('customer',match?.[1]||'AAM Auto Chakan');break;}
  if(h.includes('lrno')&&h.includes('destination')&&h.includes('vehicleno')){headers=h;headerRow=r;break;}
 }
 if(isPithampurSheet||!headers) continue;
 const index=field=>headers.indexOf(field);
 for(let r=headerRow+1;r<=sheet.rowCount;r++){
  const values=sheet.getRow(r).values.slice(1);
  const value=field=>{const i=index(field);return i<0?null:getCell(values[i]);};
  add('location',value('from')); add('location',value('destination')); add('destination',value('destination'));
  add('vehicleType',value('vehicletype')); add('broker',value('broker')); add('plant',value('plant'));
  const origin=normalize(value('from')),destination=normalize(value('destination'));
  if(origin&&destination) collected.route.set(key(origin+'→'+destination),{origin,destination});
 }
 const customer=sheet.name.replace(/\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*\d{0,4}.*$/i,'').trim();
 if(customer&&!/^(pithampur|total summary|wh vishal)$/i.test(customer)) add('customer',customer);
}
for(const [category,values] of Object.entries(collected)){
 if(category==='route') continue;
 for(const name of values){
  const list=Object.entries(aliases).find(([canonical])=>canonicalFor(canonical)===name);
  const aliasValues=list?list[1]:[];
  await MasterData.findOrCreate({where:{category,name},defaults:{classification:category==='destination'?'Customer Destination':category==='warehouse'?'Warehouse':null,aliases:aliasValues,metadata:{source:'Transport Booking Report 2026-27'}}});
 }
}
for(const {origin,destination} of collected.route.values()){
 const name=origin+' → '+destination;
 await MasterData.findOrCreate({where:{category:'route',name},defaults:{metadata:{origin,destination,source:'Transport Booking Report 2026-27'}}});
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(collected).map(([k,v])=>[k,v.size])),null,2));
await sequelize.close();
