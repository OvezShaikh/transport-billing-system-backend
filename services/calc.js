import FormulaRule from '../models/FormulaRule.js';

export const isApproved = (e) => String(e.approvalStatus || '').toLowerCase() === 'approved'
  || ['yes', 'approved'].includes(String(e.approvalByCMD || '').trim().toLowerCase());

const num = (v) => Number(v || 0);
const round = (v) => Math.round(v * 100) / 100;

/** The one place trip money is derived, shared by transport and billing. */
export async function deriveAmounts(e, { keepInvoice = false, transaction } = {}) {
  const find = (customer) => FormulaRule.findOne({ where: { customer, transactionType: 'standard', active: true }, transaction });
  const rule = (e.customer && await find(e.customer)) || await find('*');
  const freight = num(e.freight ?? e.freightRate);
  const lrCharges = num(e.lrCharges);
  const lorryHire = num(e.lorryHire);
  const includeCharges = rule ? rule.billedAmountIncludesLrCharges : true;
  const invoiceAmount = keepInvoice ? num(e.invoiceAmount) : freight + (includeCharges ? lrCharges : 0);
  const margin = rule?.marginMethod === 'freightMinusHire' ? freight - lorryHire : invoiceAmount - lorryHire;
  const base = rule?.marginPercentBase === 'freight' ? freight : invoiceAmount;
  return {
    invoiceAmount: round(invoiceAmount),
    balance: round(lorryHire - num(e.advance)),
    margin: round(margin),
    marginPercent: base ? Math.round((margin / base) * 1e6) / 1e4 : 0,
  };
}

const INPUTS = ['freight', 'freightRate', 'lrCharges', 'lorryHire', 'advance', 'invoiceAmount'];
export const numberChanged = (entry, key) => entry.changed(key) && num(entry.previous(key)) !== num(entry.getDataValue(key));

export function enableCalculations(Entry) {
  Entry.addHook('beforeCreate', async (e, o) => {
    if (e.invoiceAmount == null && (e.freight != null || e.freightRate != null || e.lorryHire != null)) {
      e.set(await deriveAmounts(e, { transaction: o.transaction }));
    }
  });
  Entry.addHook('beforeUpdate', async (e, o) => {
    if (!INPUTS.some((k) => numberChanged(e, k))) return;
    if (numberChanged(e, 'freightRate') && !numberChanged(e, 'freight')) e.freight = e.freightRate;
    e.set(await deriveAmounts(e, { keepInvoice: numberChanged(e, 'invoiceAmount'), transaction: o.transaction }));
  });
}
