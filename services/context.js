import { AsyncLocalStorage } from 'node:async_hooks';

const store = new AsyncLocalStorage();
export const requestContext = (req, _res, next) => store.run({ req }, next);
export const currentUserId = () => store.getStore()?.req?.user?.id ?? null;
export const currentSource = () => store.getStore()?.req?.originalUrl?.split('?')[0] ?? 'system';
