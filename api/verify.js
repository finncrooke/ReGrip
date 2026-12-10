// Confirms with SumUp that a checkout really was paid, to the right merchant, for the right amount.
// The browser's "success" message is not proof of payment; this is.
const { PRICE, env, enabled, pence, pounds, sumup, send } = require('./_sumup');

module.exports = async (req, res) => {
  if (!enabled()) return send(res, 503, { paid: false, error: 'Checkout is not open yet.' });
  const url = new URL(req.url, 'http://x');
  const id = url.searchParams.get('id') || '';
  const qty = Number(url.searchParams.get('qty'));
  if (!/^[0-9a-f-]{20,60}$/i.test(id)) return send(res, 400, { paid: false, error: 'Bad checkout id' });

  const r = await sumup('/v0.1/checkouts/' + encodeURIComponent(id));
  if (!r.ok || !r.body) return send(res, 502, { paid: false, status: 'UNKNOWN', error: "We couldn't check the payment yet." });
  const c = r.body;

  const problems = [];
  if (c.merchant_code !== env().merchant) problems.push('merchant');
  if (c.currency !== PRICE.currency) problems.push('currency');
  if (!/^RG-\d{6}-[0-9A-F]{6}$/.test(c.checkout_reference || '')) problems.push('reference');
  if (Number.isInteger(qty) && qty > 0 && Math.abs(Number(c.amount) - pounds(pence(qty))) > 0.001) problems.push('amount');
  const paid = c.status === 'PAID' && problems.length === 0;
  if (c.status === 'PAID' && problems.length) console.error('Paid checkout failed checks', id, problems);

  const tx = (c.transactions || []).find(t => t.status === 'SUCCESSFUL') || {};
  // the number of grips is worked out from what was actually paid, so the order email can't be inflated from the browser
  const qtyPaid = Math.round((Math.round(Number(c.amount) * 100) - PRICE.deliveryPence) / PRICE.unitPence);
  send(res, 200, { paid, status: c.status, reference: c.checkout_reference, amount: c.amount, currency: c.currency, qty: qtyPaid, transaction: tx.transaction_code || null, problems });
};
