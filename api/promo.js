// Checks a promo code typed at checkout. Returns the discount, or valid:false.
const { promo, send } = require('./_sumup');

module.exports = (req, res) => {
  const code = new URL(req.url, 'http://x').searchParams.get('code') || '';
  const p = promo(code);
  send(res, 200, p ? { valid: true, code: p.code, pct: p.pct } : { valid: false });
};
