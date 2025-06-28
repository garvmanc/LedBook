import { check, ratio } from "../../shared/math.js";
// A positive cost supplies a fixed incoming valuation. Outflows consume pooled cost.
export function move(stock, moves, id, name, change, fixed) {
  const { qty = 0, value = 0 } = stock[id] || {};
  const after = qty + change;
  check(
    Number.isSafeInteger(after) && after >= 0,
    "Insufficient stock for " + name,
  );
  const cost =
    fixed ??
    (qty ? Math.sign(change) * ratio(value, Math.abs(change), qty) : 0);
  check(
    Number.isSafeInteger(value + cost) &&
      value + cost >= 0 &&
      (after || value + cost === 0),
    "Reverse later movements first",
  );
  stock[id] = { qty: after, value: value + cost };
  moves.push({
    id,
    name,
    before: qty,
    change,
    after,
    cost,
    value: value + cost,
  });
  return cost;
}
