import Entry from '../models/Entry.js';
import LedgerVoucher from '../models/LedgerVoucher.js';
import { isApproved } from './calc.js';

const num = (v) => Number(v || 0);

/** Customer: debit = billed, credit = received. Broker: credit = hire owed, debit = paid. */
export async function ledgerLines(partyType) {
  const [entries, vouchers] = await Promise.all([Entry.findAll({ raw: true }), LedgerVoucher.findAll({ where: { partyType }, raw: true })]);
  const lines = [];
  const add = (party, date, particulars, debit, credit, entryId) => {
    if (party && (debit || credit)) lines.push({ party: party.trim(), date: date || '', particulars, debit, credit, entryId });
  };
  const settled = new Set(vouchers.map((v) => v.entryId).filter(Boolean));
  for (const e of entries.filter(isApproved)) {
    const trip = `LR ${e.lrNo || e.id} ${e.vehicleNo || ''}`.trim();
    if (partyType === 'customer') {
      add(e.customer, e.date, trip, num(e.invoiceAmount), 0, e.id);
      if (String(e.paymentStatus).toLowerCase() === 'paid' && !settled.has(e.id)) {
        add(e.customer, e.paymentDate || e.date, `${trip}: marked paid in billing`, 0, num(e.invoiceAmount), e.id);
      }
    } else {
      add(e.broker, e.date, `${trip}: lorry hire`, 0, num(e.lorryHire), e.id);
      add(e.broker, e.date, `${trip}: advance`, num(e.advance), 0, e.id);
    }
  }
  for (const v of vouchers) {
    add(v.party, v.date, [v.reference, v.remarks].filter(Boolean).join(' ') || 'Voucher',
      v.direction === 'debit' ? num(v.amount) : 0, v.direction === 'credit' ? num(v.amount) : 0, v.entryId);
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date));
}

const round = (v) => Math.round(v * 100) / 100;
export function statement(lines, party) {
  let balance = 0;
  return lines.filter((l) => l.party.toLowerCase() === party.toLowerCase())
    .map((l) => ({ ...l, balance: (balance = round(balance + l.debit - l.credit)) }));
}
export function summary(lines) {
  const map = new Map();
  for (const l of lines) {
    const key = l.party.toLowerCase();
    const row = map.get(key) || { party: l.party, debit: 0, credit: 0, balance: 0 };
    row.debit = round(row.debit + l.debit); row.credit = round(row.credit + l.credit); row.balance = round(row.debit - row.credit);
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => a.party.localeCompare(b.party));
}
