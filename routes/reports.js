import express from 'express';
import { Op } from 'sequelize';
import Entry from '../models/Entry.js';
import PithampurEntry from '../models/PithampurEntry.js';
import WarehouseExpense from '../models/WarehouseExpense.js';
import LegacySheetArchive from '../models/LegacySheetArchive.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

const router=express.Router();
const num=value=>Number(value||0);
router.get('/legacy-sheets',verifyToken,authorizeRoles('admin','transport','billing'),async(_req,res)=>{
  try{res.json(await LegacySheetArchive.findAll({attributes:['id','sheetName','sheetType','rowCount','createdAt'],order:[['sheetName','ASC']]}));}
  catch{res.status(500).json({message:'Unable to load archived workbook tabs.'});}
});
router.get('/legacy-sheets/:id',verifyToken,authorizeRoles('admin','transport','billing'),async(req,res)=>{
  try{const sheet=await LegacySheetArchive.findByPk(req.params.id);if(!sheet)return res.status(404).json({message:'Archived sheet not found.'});res.json(sheet);}
  catch{res.status(500).json({message:'Unable to load archived workbook tab.'});}
});
router.get('/summary',verifyToken,authorizeRoles('admin','transport','billing'),async(req,res)=>{
  try{
    const where={};
    if(req.query.from||req.query.to){
      where.date={};
      if(req.query.from)where.date[Op.gte]=req.query.from;
      if(req.query.to)where.date[Op.lte]=req.query.to;
    }
    const entries=await Entry.findAll({where,order:[['date','ASC']]});
    const pithampur=await PithampurEntry.findAll({where:Object.keys(where).length?{date:where.date}:{},order:[['date','ASC']]});
    const expenseWhere={};
    if(req.query.from)expenseWhere.expenseMonth={[Op.gte]:String(req.query.from).slice(0,7)};
    if(req.query.to)expenseWhere.expenseMonth={...(expenseWhere.expenseMonth||{}),[Op.lte]:String(req.query.to).slice(0,7)};
    const expenses=await WarehouseExpense.findAll({where:expenseWhere});
    const customerMap=new Map(),destinationMap=new Map(),monthMap=new Map();
    let freight=0,lrCharges=0,lorryHire=0,billed=0,margin=0,pending=0,approved=0,rejected=0;
    for(const row of entries){
      const f=num(row.freight??row.freightRate),lc=num(row.lrCharges),hire=num(row.lorryHire),bill=num(row.invoiceAmount),m=num(row.margin);
      freight+=f;lrCharges+=lc;lorryHire+=hire;billed+=bill;margin+=m;
      const status=String(row.approvalStatus||row.approvalByCMD||'pending').toLowerCase();
      if(['approved','yes'].includes(status))approved++;else if(status==='rejected')rejected++;else pending++;
      const customer=row.customer||'Unassigned',destination=row.destination||'Unspecified';
      const c=customerMap.get(customer)||{customer,entries:0,freight:0,billed:0,margin:0};
      c.entries++;c.freight+=f;c.billed+=bill;c.margin+=m;customerMap.set(customer,c);
      const d=destinationMap.get(destination)||{destination,entries:0,billed:0};
      d.entries++;d.billed+=bill;destinationMap.set(destination,d);
      const month=String(row.date||'').slice(0,7)||'Undated';
      const mo=monthMap.get(month)||{month,entries:0,billed:0,margin:0};
      mo.entries++;mo.billed+=bill;mo.margin+=m;monthMap.set(month,mo);
    }
    const pithampurAmount=pithampur.reduce((s,x)=>s+num(x.amount),0);
    const pithampurMargin=pithampur.reduce((s,x)=>s+num(x.unostarMargin),0);
    const pithampurBilling=pithampur.reduce((s,x)=>s+num(x.totalBilling),0);
    const expenseTotal=expenses.reduce((s,x)=>s+num(x.amount),0);
    res.json({
      totals:{entries:entries.length,pending,approved,rejected,freight,lrCharges,lorryHire,billed,margin,pithampurEntries:pithampur.length,pithampurAmount,pithampurMargin,pithampurBilling,warehouseExpenses:expenseTotal,combinedBilling:billed+pithampurBilling},
      byCustomer:[...customerMap.values()].sort((a,b)=>b.billed-a.billed),
      byDestination:[...destinationMap.values()].sort((a,b)=>b.entries-a.entries),
      byMonth:[...monthMap.values()].sort((a,b)=>a.month.localeCompare(b.month)),
      warehouseExpenses:expenses
    });
  }catch(error){res.status(500).json({message:'Unable to build reports summary.',detail:error.message});}
});
export default router;
