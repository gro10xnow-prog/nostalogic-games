/**
 * The Super League — Honest League Inquiry Submission
 * Never fakes server transmission on HTTP error or offline failure.
 */

export const PENDING_LEADS_KEY = 'sl_pending_leads_v1';

export function generateLeadRef(rng = Math.random) {
  return 'REF-SL-' + Math.floor(rng() * 0xfffff).toString(36).padStart(5, '0').toUpperCase().slice(0, 5);
}

function saveOfflineLead(storage, record) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') return;
  try {
    const raw = storage.getItem(PENDING_LEADS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    safeList.push(record);
    storage.setItem(PENDING_LEADS_KEY, JSON.stringify(safeList));
  } catch {}
}

export async function submitLeagueLead(
  payload,
  {
    fetchFn = (typeof fetch !== 'undefined' ? fetch : null),
    storage = (typeof localStorage !== 'undefined' ? localStorage : null),
    rng = Math.random
  } = {}
) {
  const name = String(payload?.name || '').trim();
  const phone = String(payload?.phone || '').trim();
  const company = String(payload?.org || payload?.company || 'Community / Campus / Office').trim();
  const expectedPlayers = String(payload?.expectedPlayers || '50 - 200').trim();
  const managerName = String(payload?.managerName || '').trim();

  if (!name || !phone) {
    throw new Error('Please provide your name and WhatsApp number.');
  }

  const refCode = generateLeadRef(rng);
  const body = {
    name,
    phone,
    company,
    source: 'superleague_inquiry',
    notes: `[Ref: ${refCode}] Expected Players: ${expectedPlayers}${managerName ? `. Manager: ${managerName}` : ''}`
  };

  if (!fetchFn) {
    saveOfflineLead(storage, { ...body, refCode, savedAt: new Date().toISOString() });
    return { status: 'saved_offline', refCode };
  }

  try {
    const res = await fetchFn('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res && res.ok) {
      return { status: 'transmitted', refCode };
    }
    saveOfflineLead(storage, { ...body, refCode, savedAt: new Date().toISOString(), httpStatus: res?.status || 0 });
    return { status: 'saved_offline', refCode, error: `Server returned HTTP ${res?.status || 'error'}` };
  } catch (err) {
    saveOfflineLead(storage, { ...body, refCode, savedAt: new Date().toISOString() });
    return { status: 'saved_offline', refCode, error: err?.message || 'Network unavailable' };
  }
}
