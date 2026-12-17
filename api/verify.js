// Confirms with SumUp that a checkout really was paid, to the right merchant, for the right amount.
// The browser's "success" message is not proof of payment; this is.
// Quantity and promo code are read from the checkout's description, which only our server can write.
const { PRICE, env, enabled, promo, pence, pounds, sumup, send } = require('./_sumup');

module.exports = async (req, res) => {
  if (!enabled()) return send(res, 503, { paid: false, error: 'Checkout is not open yet.' });
  const url = new URL(req.url, 'http://x');
  const id = url.searchParams.get('id') || '';
  if (!/^[0-9a-f-]{20,60}$/i.test(id)) return send(res, 400, { paid: false, error: 'Bad checkout id' });

  const r = await sumup('/v0.1/checkouts/' + encodeURIComponent(id));
  if (!r.ok || !r.body) return send(res, 502, { paid: false, status: 'UNKNOWN', error: "We couldn't check the payment yet." });
  const c = r.body;

  const m = /: (\d+) x Grip Roll/.exec(c.description || '');
  const qty = m ? Number(m[1]) : 0;
  const cm = / code ([A-Z0-9]+) -\d+%/.exec(c.description || '');
  const p = cm ? promo(cm[1]) : null;

  const problems = [];
  if (c.merchant_code !== env().merchant) problems.push('merchant');
  if (c.currency !== PRICE.currency) problems.push('currency');
  if (!/^RG-\d{6}-[0-9A-F]{6}$/.test(c.checkout_reference || '')) problems.push('reference');
  if (!qty) problems.push('quantity');
  if (cm && !p) problems.push('promo');
  /* the amount paid must be exactly what our prices give for that quantity (and code) */
  if (qty && Math.abs(Number(c.amount) - pounds(pence(qty, p))) > 0.001) problems.push('amount');
  const paid = c.status === 'PAID' && problems.length === 0;
  if (c.status === 'PAID' && problems.length) console.error('Paid checkout failed checks', id, problems);

  const tx = (c.transactions || []).find(t => t.status === 'SUCCESSFUL') || {};
  send(res, 200, { paid, status: c.status, reference: c.checkout_reference, amount: c.amount, currency: c.currency, qty, promo: p, transaction: tx.transaction_code || null, problems });
};
