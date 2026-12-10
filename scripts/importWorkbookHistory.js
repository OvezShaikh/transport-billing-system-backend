import ExcelJS from 'exceljs';
import { sequelize, Entry, User, PithampurEntry, LegacySheetArchive } from '../models/index.js';

const filePath = process.argv[2];
if (!filePath) {
  console.error('Usage: node scripts/importWorkbookHistory.js "./Transport Booking Report 2026-27.xlsx"');
  process.exit(1);
}
const clean = value => {
  if (value && typeof value === 'object' && value.formula) return value.result ?? null;
  if (value && typeof value === 'object' && Array.isArray(value.richText)) return value.richText.map(x => x.text).join('');
  if (value && typeof value === 'object' && value.text) return value.text;
  if (value instanceof Date) return value.toISOString().slice(0,10);
  return value == null ? null : value;
};
const dateValue = value => {
  const v = clean(value);
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0,10);
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0,10);
};
const key = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g,'');
const snapshotRow = row => row.values.slice(1).map(v => {
  if (v && typeof v === 'object' && v.formula) return { formula: v.formula, result: clean(v.result) };
  return clean(v);
});
const colNumber = letters => letters.toUpperCase().split('').reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0);
const resolveCell = (value, sheet, depth=0) => {
  if (value && typeof value === 'object' && value.formula) {
    if (value.result !== undefined && value.result !== null) return value.result;
    return resolveFormula(value.formula, sheet, depth+1);
  }
  return clean(value);
};
const resolveFormula = (formula, sheet, depth=0) => {
  if (depth > 8 || !formula) return null;
  let expression = String(formula).replace(/^=/,'');
  expression = expression.replace(/\$?([A-Z]{1,3})\$?(\d+)/gi, (_match, letters, rowNumber) => {
    const cell = sheet.getRow(Number(rowNumber)).getCell(colNumber(letters)).value;
    const value = resolveCell(cell, sheet, depth+1);
    return value == null || !Number.isFinite(Number(value)) ? 'NaN' : String(Number(value));
  });
  const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/]/g) || [];
  if (tokens.join('') !== expression.replace(/\s+/g,'')) return null;
  let position=0;
  const factor=()=>{
    const token=tokens[position++];
    if(token==='+') return factor();
    if(token==='-') return -factor();
    if(token==='('){const value=expr();if(tokens[position++]!==')')throw new Error('Unclosed formula group');return value;}
    const value=Number(token);if(!Number.isFinite(value))throw new Error('Invalid formula number');return value;
  };
  const term=()=>{let value=factor();while(tokens[position]==='*'||tokens[position]==='/'){const op=tokens[position++],right=factor();value=op==='*'?value*right:(right===0?NaN:value/right);}return value;};
  const expr=()=>{let value=term();while(tokens[position]==='+'||tokens[position]==='-'){const op=tokens[position++],right=term();value=op==='+'?value+right:value-right;}return value;};
  try{const result=expr();return position===tokens.length&&Number.isFinite(result)?result:null;}catch{return null;}
};

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(filePath);
await sequelize.authenticate();
await sequelize.sync({ alter: true });
const user = await User.findOne({ order: [['id','ASC']] });
if (!user) throw new Error('Create at least one user before importing historical data.');
let importedEntries=0, importedPithampur=0, archivedSheets=0, skippedRows=0;

for (const sheet of workbook.worksheets) {
  const rows = [];
  let headerRow = 0, headers = [];
  for (let r=1; r<=Math.min(sheet.rowCount,12); r++) {
    const vals = sheet.getRow(r).values.slice(1).map(clean);
    const normalized = vals.map(key);
    if (normalized.includes('lrno') && normalized.includes('vehicleno') && normalized.includes('destination')) {
      headerRow=r; headers=normalized; break;
    }
    if (normalized.includes('unostarlrnumbers') && normalized.includes('transportername')) {
      headerRow=r; headers=normalized; break;
    }
  }
  if (headerRow) {
    const titleText=sheet.getRow(2).values.map(clean).filter(Boolean).join(' ');
    const customerMatch=titleText.match(/Billed to\\s+(.*?)\\s+from\\s+/i);
    const pithampurCustomer=customerMatch?.[1]?.trim() || 'AAM Auto Chakan';
    const isPithampur = headers.includes('unostarlrnumbers') && headers.includes('transportername');
    for (let r=headerRow+1; r<=sheet.rowCount; r++) {
      const row=sheet.getRow(r);
      const values=row.values.slice(1);
      const original=snapshotRow(row);
      if (values.every(v=>clean(v)==null || clean(v)==='')) continue;
      const get=(...names)=>{ for(const name of names){const idx=headers.indexOf(key(name));if(idx>=0)return resolveCell(values[idx],sheet,0);} return null; };
      try {
        if (isPithampur) {
          const amount=Number(clean(get('Amount'))||0);
          const marginPercent=4;
          const date=dateValue(get('Date'));
          const existing=await PithampurEntry.findOne({where:{legacySheet:sheet.name,legacyRow:r}});
          if (!existing) {
            await PithampurEntry.create({
              customer:pithampurCustomer, unostarLrNumbers:clean(get('Unostar LR Numbers')), vtLogisticsLrNo:clean(get('VT Logistics LR No')),
              date, vehicleNo:clean(get('Vehicle No')), vehicleType:clean(get('Vehicle Type')),
              billNo:clean(get('Bill No')), billDate:dateValue(values[headers.lastIndexOf('date')]),
              origin:clean(get('From'))||'Pithampur', destination:clean(get('To')),
              transporterName:clean(get('Transporter Name')), amount, marginPercent,
              unostarMargin:amount*marginPercent/100, totalBilling:amount+(amount*marginPercent/100),
              legacySheet:sheet.name, legacyRow:r, remarks:null, createdBy:user.id
            });
            importedPithampur++;
          }
        } else {
          const lrNo=clean(get('LR No'));
          const date=dateValue(get('Date'));
          const vehicleNo=clean(get('Vehicle No.'));
          if (!date && !vehicleNo && !lrNo) { skippedRows++; continue; }
          const existing=await Entry.findOne({where:{legacySheet:sheet.name,legacyRow:r}});
          if (!existing) {
            const lorryHire=Number(clean(get('Lorry Hire'))||0);
            const advance=Number(clean(get('Advance'))||0);
            const freight=Number(clean(get('Freight','Fright'))||0);
            const lrCharges=Number(clean(get('LR Charges'))||0);
            const billedRaw=clean(get('Billed amount'));
            const billed=Number(billedRaw ?? freight);
            const marginRaw=clean(get('Margin'));
            const margin=Number(marginRaw ?? (billed-lorryHire));
            const pctRaw=clean(get('M%'));
            const pct=Number(pctRaw ?? (billed?margin/billed*100:0));
            await Entry.create({
              lrNo:lrNo==null?null:String(lrNo), month:clean(get('Month'))||date?.slice(0,7)||null, date,
              customer:sheet.name.replace(/\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+\d{2,4})?.*$/i,'').trim(),
              transactionType:'standard', plant:clean(get('Plant')), vehicleNo:vehicleNo?String(vehicleNo):null,
              vehicleType:clean(get('Vehicle Type')), origin:clean(get('From')), destination:clean(get('Destination')),
              driverNo:clean(get('Driver No'))==null?null:String(clean(get('Driver No'))), broker:clean(get('Broker')),
              lorryHire, advance, balance:Number(clean(get('Balance')) ?? (lorryHire-advance)),
              freight, freightRate:freight, lrCharges, invoiceAmount:billed, margin, marginPercent:pct,
              approvalByCMD:clean(get('Aproval by CMD','Approval by CMD'))||null,
              approvalStatus:['yes','approved'].includes(String(clean(get('Aproval by CMD','Approval by CMD'))||'').toLowerCase())?'Approved':'Pending',
              billNo:clean(get('Bill No'))==null?null:String(clean(get('Bill No'))), pod:clean(get('POD'))==null?null:String(clean(get('POD'))),
              remarks:clean(get('Remarks'))==null?null:String(clean(get('Remarks'))),
              legacySheet:sheet.name, legacyRow:r, legacySnapshot:original, createdBy:user.id
            });
            importedEntries++;
          }
        }
      } catch (error) { console.warn('Skipped',sheet.name,'row',r,error.message); skippedRows++; }
    }
  } else {
    const content=[];
    sheet.eachRow({includeEmpty:false}, row => content.push({row:row.number,values:snapshotRow(row)}));
    const existing=await LegacySheetArchive.findOne({where:{sheetName:sheet.name}});
    if (!existing) {
      await LegacySheetArchive.create({sheetName:sheet.name,sheetType:sheet.name==='Total Summary'?'summary':sheet.name==='WH Vishal'?'warehouse-summary':'archive',rowCount:sheet.rowCount,content});
      archivedSheets++;
    }
  }
}
console.log(JSON.stringify({importedEntries,importedPithampur,archivedSheets,skippedRows,worksheets:workbook.worksheets.length},null,2));
await sequelize.close();
