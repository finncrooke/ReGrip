// Shared helpers for the REGRIP checkout. Files starting with "_" are not public routes on Vercel.
//
// Secrets live only in Vercel's environment variables (Project > Settings > Environment Variables):
//   SUMUP_SECRET_KEY     sup_sk_...  secret API key (never put this in the site's code)
//   SUMUP_PUBLIC_KEY     sup_pk_...  public key, used by the Apple Pay button
//   SUMUP_MERCHANT_CODE  e.g. M115B6N1 (or the sandbox merchant's code while testing)
//   SUMUP_TEST           no longer needed: test mode now comes from SumUp's own sandbox flag
//   PROMO_CODES          optional, e.g. "MAILING10:10,SUMMER15:15" (code:percent off the grips, not delivery).
//                        If it isn't set, the built-in code MAILING10 (10% off) works.
// With no secret key or merchant code set, the site keeps showing "checkout opens soon".

const API = 'https://api.sumup.com';

// Prices are decided here, on the server, so nobody can change them in their browser.
const PRICE = { unitPence: 800, deliveryPence: 149, maxQty: 20, currency: 'GBP' };

const env = () => ({
  secret: process.env.SUMUP_SECRET_KEY || '',
  pub: process.env.SUMUP_PUBLIC_KEY || '',
  merchant: process.env.SUMUP_MERCHANT_CODE || '',
  test: process.env.SUMUP_TEST === '1',
});

const enabled = () => { const e = env(); return !!(e.secret && e.merchant); };

// Promo codes: percent off the grips only. Checked on the server, so a code can't be invented in the browser.
const promos = () => {
  const raw = process.env.PROMO_CODES || 'MAILING10:10';
  const out = {};
  for (const part of raw.split(',')) {
    const [c, pct] = part.split(':').map(x => (x || '').trim());
    const n = Number(pct);
    if (/^[A-Z0-9]{3,20}$/i.test(c) && n > 0 && n <= 50) out[c.toUpperCase()] = n;
  }
  return out;
};
const promo = code => {
  const c = String(code || '').trim().toUpperCase();
  const pct = promos()[c];
  return pct ? { code: c, pct } : null;
};
const discountPence = (qty, p) => (p ? Math.round(qty * PRICE.unitPence * p.pct / 100) : 0);
const pence = (qty, p = null) => qty * PRICE.unitPence - discountPence(qty, p) + PRICE.deliveryPence;
const pounds = p => Math.round(p) / 100;

async function sumup(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + env().secret, 'Content-Type': 'application/json', Accept: 'application/json', ...(opts.headers || {}) },
  });
  const text = await r.text();
  let body = null; try { body = text ? JSON.parse(text) : null; } catch (e) { body = { raw: text.slice(0, 300) }; }
  return { ok: r.ok, status: r.status, body };
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (e) { return {}; }
}

module.exports = { PRICE, env, enabled, promo, discountPence, pence, pounds, sumup, send, readJson };
