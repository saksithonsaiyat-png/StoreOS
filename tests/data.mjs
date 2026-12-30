import { registerHooks } from "node:module";
import assert from "node:assert/strict";
registerHooks({
  resolve(s, c, next) {
    return next(s === "./model" ? "./model.ts" : s, c);
  },
});
const { seed, blank, day, sum, valid } = await import("../lib/model.ts");
const { quote, sell, reverse } = await import("../lib/service.ts");
const d = seed(),
  p = d.lists.products[0],
  ingredient = d.lists.products[1];
p.ingredient = ingredient.id;
p.qty = "2";
d.config.tax = "7";
d.lists.promotions.push({
  code: "A",
  percent: "10",
  limit: "1",
  start: day(),
  end: day(),
});
let bill = {
  ...blank(),
  code: "A",
  discount: 100,
  items: [{ id: p.id, q: 2, off: 80 }],
};
assert.equal(quote(d, bill).total, 2300.5);
const gross = () => sum(d.orders.filter(valid)),
  before = gross();
sell(d, bill, "POS", "QR");
assert.equal(gross(), before + 2300.5);
assert.equal(+p.stock, 88);
assert.equal(+ingredient.stock, 87);
assert.throws(() => sell(d, bill, "POS", "QR"));
reverse(d, d.orders[0], "คืนสินค้า");
assert.equal(gross(), before);
assert.equal(+p.stock, 90);
assert.equal(+ingredient.stock, 91);
assert.throws(() => reverse(d, d.orders[0], "คืนสินค้า"));
bill.items[0].q = 91;
assert.throws(() => sell(d, bill, "POS", "QR"));
bill.items[0].q = 1;
sell(d, bill, "Restaurant", "", "", true);
assert.equal(gross(), before);
assert.equal(d.orders[0].kitchen, "กำลังเตรียม");
console.log(
  "Discount, tax, coupon limit, stock, recipe, refund, oversell and KDS OK",
);
