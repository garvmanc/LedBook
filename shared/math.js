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
