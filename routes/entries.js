import express from 'express';
import { Op } from 'sequelize';
import Entry from '../models/Entry.js';
import User from '../models/User.js';
import FormulaRule from '../models/FormulaRule.js';
import { verifyToken } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorizeRoles.js';

import { allowedChanges, billedLock } from '../services/entryRules.js';

const router = express.Router();
const amount = (v,label,row) => { if(v===undefined||v===null||v==='')return 0; const n=Number(v); if(!Number.isFinite(n)){const e=new Error('Row '+row+': '+label+' must be a valid number.');e.status=400;throw e;} return n; };
const normalize = async (x,userId,i) => {
  const row=i+1, lrNo=String(x.lrNo||'').trim(), date=String(x.date||'').trim(), vehicleNo=String(x.vehicleNo||'').trim();
  if(!lrNo||!date||!vehicleNo){const e=new Error('Row '+row+': LR No, Date and Vehicle No are required.');e.status=400;throw e;}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))){const e=new Error('Row '+row+': Date must use YYYY-MM-DD.');e.status=400;throw e;}
  const customer=String(x.customer||'').trim()||'*';
  const rule=await FormulaRule.findOne({where:{customer,transactionType:'standard',active:true}}) || await FormulaRule.findOne({where:{customer:'*',transactionType:'standard',active:true}});
  const lorryHire=amount(x.lorryHire,'Lorry Hire',row), advance=amount(x.advance,'Advance',row), freight=amount(x.freight??x.freightRate,'Freight',row), lrCharges=amount(x.lrCharges,'LR Charges',row);
  const includeCharges=rule ? rule.billedAmountIncludesLrCharges : true;
  const invoiceAmount=freight+(includeCharges?lrCharges:0);
  const margin=rule?.marginMethod==='freightMinusHire' ? freight-lorryHire : invoiceAmount-lorryHire;
  const denominator=rule?.marginPercentBase==='freight'?freight:invoiceAmount;
  return {lrNo,date,month:x.month||date.slice(0,7),customer:customer==='*'?null:customer,transactionType:'standard',plant:x.plant||null,vehicleNo,vehicleType:x.vehicleType||null,origin:x.origin||null,destination:x.destination||null,driverNo:x.driverNo||null,broker:x.broker||null,lorryHire,advance,balance:lorryHire-advance,freight,freightRate:freight,lrCharges,invoiceAmount,margin,marginPercent:denominator?margin/denominator*100:0,invoiceNo:x.invoiceNo||null,billNo:x.billNo||null,remarks:x.remarks||null,approvalStatus:'Pending',approvalByCMD:'Pending',paymentStatus:'Pending',createdBy:userId};
};
router.post('/bulk',verifyToken,authorizeRoles('admin','transport'),async(req,res)=>{
  const rows=req.body?.entries;
  if(!Array.isArray(rows)||!rows.length)return res.status(400).json({message:'Provide at least one entry in entries.'});
  if(rows.length>200)return res.status(400).json({message:'Maximum 200 rows per save.'});
  try {
    const data=[]; for(let i=0;i<rows.length;i++) data.push(await normalize(rows[i],req.user.id,i));
    const keys=data.map(x=>x.lrNo.toLowerCase()), dupes=[...new Set(keys.filter((x,i)=>keys.indexOf(x)!==i))];
    if(dupes.length)return res.status(409).json({message:'Duplicate LR No. in submitted rows: '+dupes.join(', ')});
    const existing=await Entry.findAll({attributes:['lrNo'],where:{lrNo:{[Op.in]:data.map(x=>x.lrNo)}}});
    if(existing.length)return res.status(409).json({message:'LR No. already exist: '+existing.map(x=>x.lrNo).join(', ')});
    const created=await Entry.sequelize.transaction(transaction=>Entry.bulkCreate(data,{transaction,validate:true,returning:true}));
    return res.status(201).json({message:'Transport entries created.',createdCount:created.length,entries:created});
  } catch(e) { return res.status(e.status||500).json({message:e.status?e.message:'Unable to create transport entries.',error:e.status?undefined:e.message}); }
});
router.post('/',verifyToken,authorizeRoles('admin','transport'),async(req,res)=>{try{const entry=await Entry.create({...allowedChanges(req.body,req.user.role),transactionType:'standard',createdBy:req.user.id});res.status(201).json(entry);}catch(err){res.status(500).json({error:err.message});}});
router.put('/:id',verifyToken,authorizeRoles('admin','transport'),async(req,res)=>{try{const entry=await Entry.findByPk(req.params.id);if(!entry)return res.status(404).json({message:'Entry not found'});const changes=allowedChanges(req.body,req.user.role);if(billedLock(entry,changes,req.user.role))return res.status(409).json({message:'This entry is already billed. Ask billing to change amounts.'});await entry.update({...changes,updatedBy:req.user.id});res.json(entry);}catch(err){res.status(500).json({error:err.message});}});
router.get('/',verifyToken,async(req,res)=>{try{const entries=await Entry.findAll({include:[{model:User,as:'creator',attributes:['id','username','role']},{model:User,as:'updater',attributes:['id','username','role']}],order:[['createdAt','DESC']]});res.json(entries);}catch(err){res.status(500).json({error:err.message});}});
router.get('/:id',verifyToken,async(req,res)=>{try{const entry=await Entry.findByPk(req.params.id);if(!entry)return res.status(404).json({message:'Entry not found'});res.json(entry);}catch(err){res.status(500).json({error:err.message});}});
export default router;
