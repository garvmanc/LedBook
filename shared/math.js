export function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 });
}
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const fy = (date) =>
  Number(date.slice(0, 4)) - (date.slice(5, 7) < "04" ? 1 : 0);
export const validDate = (d) =>
  typeof d === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
export const states =
  "01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 26 27 29 30 31 32 33 34 35 36 37 38".split(
    " ",
  );
export const methods = [
  "Cash",
  "UPI",
  "Bank transfer",
  "Cheque",
  "Credit card",
  "Other",
];
export const expenses = [
  "Rent",
  "Electricity",
  "Salaries",
  "Transportation",
  "Internet",
  "Office supplies",
  "Marketing",
  "Repairs and maintenance",
  "Miscellaneous",
];
export const types = [
  "Sales",
  "Purchases",
  "Receipts",
  "Payments",
  "Expenses",
  "Credit Notes",
  "Debit Notes",
  "Stock Adjustments",
];
export const customerSide = (k) =>
  ["Sales", "Credit Notes", "Receipts"].includes(k);
export const invoice = (k) => ["Sales", "Purchases"].includes(k);
export const note = (k) => ["Credit Notes", "Debit Notes"].includes(k);
export const payment = (k) => ["Receipts", "Payments"].includes(k);
export const sum = (rows, key) => rows.reduce((a, b) => a + (b[key] || 0), 0);
export function money(s) {
  const v = String(s || 0);
  check(
    /^\d{1,10}(\.\d{1,2})?$/.test(v),
    "Use a positive amount with up to two decimal places",
  );
  const [whole, fraction = ""] = v.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function ratio(value, n, d) {
  check(
    [value, n, d].every(Number.isSafeInteger) && d > 0,
    "Invalid precision",
  );
  const result = Number(
    (BigInt(value) * BigInt(n) * 2n + BigInt(d)) / (2n * BigInt(d)),
  );
  check(Number.isSafeInteger(result), "Value too large");
  return result;
}
export function line(item, inclusive, local) {
  const qty = Number(item.qty),
    gst = money(item.tax);
  check(
    Number.isSafeInteger(qty) && qty > 0 && qty <= 1000000 && gst <= 10000,
    "Check quantity (whole units) and GST rate",
  );
  const gross = money(item.price) * qty,
    discount = money(item.discount);
  check(gross >= discount && gross < 1e12, "Check discount or line value");
  const net = gross - discount;
  const base = inclusive ? ratio(net, 10000, 10000 + gst) : net;
  const taxValue = inclusive ? net - base : ratio(base, gst, 10000);
  const cgst = local ? Math.floor(taxValue / 2) : 0;
  return {
    ...item,
    qty,
    gross,
    discountValue: discount,
    base,
    cgst,
    sgst: local ? taxValue - cgst : 0,
    igst: local ? 0 : taxValue,
    taxValue,
    total: base + taxValue,
  };
}
export function totals(items, round) {
  const result = Object.fromEntries(
    [
      "gross",
      "discountValue",
      "base",
      "cgst",
      "sgst",
      "igst",
      "taxValue",
      "total",
    ].map((key) => [key, sum(items, key)]),
  );
  result.rounding = round
    ? Math.round(result.total / 100) * 100 - result.total
    : 0;
  result.total += result.rounding;
  check(result.total < 1e12, "Document too large");
  return result;
}
export function balances(vouchers) {
  const due = {},
    cancelled = new Set(
      vouchers.filter((v) => v.kind === "Reversal").map((v) => v.data.source),
    );
  for (const v of vouchers) {
    if (cancelled.has(v.number)) continue;
    if (invoice(v.kind)) due[v.number] = v.total - (v.data.paid || 0);
    for (const [key, amount] of Object.entries(v.data.applied || {}))
      due[key] -= amount;
  }
  return { due, cancelled };
}
export function stockOf(vouchers) {
  const map = {};
  for (const v of vouchers)
    for (const m of v.moves) map[m.id] = { qty: m.after, value: m.value };
  return map;
}
