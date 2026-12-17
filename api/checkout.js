// Creates a SumUp checkout for the cart. The amount is worked out here from the quantity, never taken from the browser.
const crypto = require('crypto');
const { PRICE, env, enabled, promo, pence, pounds, sumup, send, readJson } = require('./_sumup');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!enabled()) return send(res, 503, { error: 'Checkout is not open yet.' });

  const b = await readJson(req);
  const qty = Number(b.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > PRICE.maxQty) return send(res, 400, { error: 'Pick between 1 and ' + PRICE.maxQty + ' grips.' });
  const method = b.method === 'apple_pay' ? 'apple_pay' : 'card';
  const p = b.promo ? promo(b.promo) : null;
  if (b.promo && !p) return send(res, 400, { error: "That promo code isn't valid." });

  const ref = 'RG-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const amount = pounds(pence(qty, p));
  const r = await sumup('/v0.1/checkouts', {
    method: 'POST',
    body: JSON.stringify({
      checkout_reference: ref,
      amount,
      currency: PRICE.currency,
      merchant_code: env().merchant,
      description: `REGRIP pre-order ${ref}: ${qty} x Grip Roll + UK delivery (${method === 'apple_pay' ? 'Apple Pay' : 'card'})${p ? ` code ${p.code} -${p.pct}%` : ''}`,
      valid_until: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    }),
  });
  if (!r.ok || !r.body || !r.body.id) {
    console.error('SumUp create checkout failed', r.status, r.body);
    return send(res, 502, { error: "We couldn't start the payment. Please try again in a moment." });
  }
  // SumUp marks sandbox checkouts itself, so the TEST MODE banner can't show on the real account by mistake
  send(res, 200, { id: r.body.id, reference: ref, amount, currency: PRICE.currency, qty, promo: p, test: r.body.merchant_sandbox === true });
};
