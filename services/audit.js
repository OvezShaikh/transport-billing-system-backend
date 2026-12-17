import AuditLog from '../models/AuditLog.js';
import { currentUserId, currentSource } from './context.js';

const SKIP = new Set(['createdAt', 'updatedAt', 'legacySnapshot']);
const mask = (key, v) => {
  if (v == null) return v;
  if (key === 'password') return '***';
  if (key === 'accountNumber') return 'XXXX' + String(v).slice(-4);
  return v;
};
const same = (a, b) => a === b || (a != null && b != null && a !== '' && b !== '' && !Number.isNaN(Number(a)) && Number(a) === Number(b))
  || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function record(action, instance) {
  const changes = {};
  const keys = action === 'update' ? instance.changed() || [] : Object.keys(instance.dataValues);
  for (const key of keys) {
    if (SKIP.has(key) || key === 'id') continue;
    const now = instance.getDataValue(key);
    const before = action === 'update' ? instance.previous(key) : null;
    if (action === 'update' && same(before, now)) continue;
    if (action !== 'update' && now == null) continue;
    changes[key] = action === 'delete' ? [mask(key, now), null] : [mask(key, before), mask(key, now)];
  }
  if (!Object.keys(changes).length) return null;
  return { model: instance.constructor.name, recordId: instance.id, action, changes, userId: currentUserId(), source: currentSource() };
}

async function write(rows, options) {
  const clean = rows.filter(Boolean);
  if (clean.length) await AuditLog.bulkCreate(clean, { transaction: options.transaction });
}

export function enableAudit(models) {
  for (const model of models) {
    model.addHook('afterCreate', (i, o) => write([record('create', i)], o));
    model.addHook('afterUpdate', (i, o) => write([record('update', i)], o));
    model.addHook('afterDestroy', (i, o) => write([record('delete', i)], o));
    model.addHook('afterBulkCreate', (list, o) => write(list.map((i) => record('create', i)), o));
    // Static Model.update/destroy run per row, so they are logged too.
    model.addHook('beforeBulkUpdate', (o) => { o.individualHooks = true; });
    model.addHook('beforeBulkDestroy', (o) => { if (!o.truncate) o.individualHooks = true; });
  }
}
