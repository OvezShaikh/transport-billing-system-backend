// ULIP (goulip.in) gateway for VAHAN, FASTag and e-way bill. Needs approved ULIP credentials in .env.
let cached = { token: null, until: 0 };
const base = () => (process.env.ULIP_BASE_URL || 'https://www.ulipstaging.dpiit.gov.in/ulip/v1.0.0').replace(/\/$/, '');
export const ulipConfigured = () => Boolean(process.env.ULIP_USERNAME && process.env.ULIP_PASSWORD);
const fail = (status, message) => Object.assign(new Error(message), { status });

async function post(path, body, token) {
  try {
    const res = await fetch(`${base()}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } catch {
    throw fail(502, 'ULIP did not respond. Try again shortly.');
  }
}

async function login() {
  if (cached.token && Date.now() < cached.until) return cached.token;
  const { data } = await post('user/login', { username: process.env.ULIP_USERNAME, password: process.env.ULIP_PASSWORD });
  const token = data?.response?.id || data?.response?.token || data?.token;
  if (!token) throw fail(502, 'ULIP login failed. Check the ULIP username, password and base URL.');
  cached = { token, until: Date.now() + 20 * 60 * 1000 };
  return token;
}

export async function callUlip(path, body) {
  if (!ulipConfigured()) throw fail(503, 'ULIP is not set up. Add ULIP_USERNAME and ULIP_PASSWORD to the server .env file.');
  let result = await post(path, body, await login());
  if (result.status === 401) { cached = { token: null, until: 0 }; result = await post(path, body, await login()); }
  const item = result.data?.response?.[0];
  if (result.status >= 400 || String(result.data?.error) === 'true' || !item) throw fail(502, result.data?.message || 'ULIP returned no record.');
  if (item.responseStatus && item.responseStatus !== 'SUCCESS') throw fail(502, 'ULIP source system could not answer this request.');
  return item.response;
}

export function fastagCrossings(payload) {
  const txn = payload?.data?.vehicle?.vehltxnList?.txn ?? payload?.vehicle?.vehltxnList?.txn ?? [];
  return (Array.isArray(txn) ? txn : [txn]).map((t) => {
    const [lat, lng] = String(t.tollPlazaGeocode || '').split(',').map(Number);
    return { time: t.readerReadTime, plaza: t.tollPlazaName, direction: t.laneDirection,
      lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null };
  }).sort((a, b) => String(b.time).localeCompare(String(a.time)));
}
