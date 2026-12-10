// Tells the page whether online checkout is switched on, and gives it the public key for Apple Pay.
const { PRICE, env, enabled, send } = require('./_sumup');

module.exports = (req, res) => {
  const e = env();
  send(res, 200, {
    enabled: enabled(),
    publicKey: enabled() ? e.pub || null : null,
    test: e.test,
    unit: PRICE.unitPence / 100,
    delivery: PRICE.deliveryPence / 100,
    maxQty: PRICE.maxQty,
  });
};
