// Who may change which Entry fields, used by the edit screen and by import.
const BILLING = ['billNo', 'invoiceNo', 'invoiceAmount', 'pod', 'paymentStatus', 'paymentDate', 'billingRemarks'];
const SYSTEM = ['id', 'createdBy', 'updatedBy', 'createdAt', 'updatedAt', 'approvalStatus', 'approvalByCMD', 'approvalBy',
  'approvalAt', 'approvalRemarks', 'legacySheet', 'legacyRow', 'legacySnapshot', 'margin', 'marginPercent', 'balance'];
const MONEY = ['freight', 'freightRate', 'lrCharges', 'lorryHire', 'advance'];

export function allowedChanges(body, role) {
  const blocked = new Set(role === 'admin' ? SYSTEM : [...SYSTEM, ...BILLING]);
  return Object.fromEntries(Object.entries(body || {}).filter(([k]) => !blocked.has(k)));
}

/** Once a bill number exists, only billing or admin may move the money. */
export const billedLock = (entry, changes, role) => role === 'transport' && Boolean(entry.billNo)
  && MONEY.some((k) => k in changes && Number(changes[k] || 0) !== Number(entry[k] || 0));
