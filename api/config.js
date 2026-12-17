// Tells the page whether online checkout is switched on, and gives it the public key for Apple Pay.
// Safety check: the public key (browser, Apple Pay) and the secret key + merchant code (server) must be the same
// SumUp account. If they don't match (e.g. one is still the sandbox), checkout stays off rather than half-working.
const { PRICE, env, enabled, send } = require('./_sumup');

let cache = { at: 0, ok: null, code: null };
async function keysMatch(e) {
  if (!e.pub) return true; // card-only setups have no public key to compare
  if (Date.now() - cache.at < 5 * 60 * 1000 && cache.ok !== null) return cache.ok;
  try {
    const r = await fetch('https://api.sumup.com/v0.1/public/merchant-profile', { headers: { 'SumUp-Public-Api-Key': e.pub } });
    const j = await r.json();
    const code = j && j.merchant && j.merchant.code;
    cache = { at: Date.now(), ok: !code || code === e.merchant, code };
    if (!cache.ok) console.error('SumUp keys mismatch: public key belongs to', code, 'but SUMUP_MERCHANT_CODE is', e.merchant);
  } catch (err) { return true; } // SumUp unreachable: don't close the shop over it
  return cache.ok;
}

module.exports = async (req, res) => {
  const e = env();
  const on = enabled() && await keysMatch(e);
  send(res, 200, {
    enabled: on,
    publicKey: on ? e.pub || null : null,
    test: e.test,
    unit: PRICE.unitPence / 100,
    delivery: PRICE.deliveryPence / 100,
    maxQty: PRICE.maxQty,
    ...(enabled() && !on ? { reason: 'keys-mismatch' } : {}),
  });
};
