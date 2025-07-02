import {
  invoice,
  note,
  customerSide,
  balances,
  stockOf,
  sum,
  today,
  expenses,
} from "./math.js";
export function group(rows, keys, values) {
  const out = new Map();
  for (const row of rows) {
    const key = JSON.stringify(keys.map((k) => row[k]));
    if (!out.has(key))
      out.set(key, Object.fromEntries(keys.map((k) => [k, row[k] || "—"])));
    const record = out.get(key);
    for (const v of values) record[v] = (record[v] || 0) + (row[v] || 0);
  }
  return [...out.values()];
}
function category(a) {
  if (a === "Sales") return "Income";
  if (a.startsWith("Output") || a === "Payables") return "Liabilities";
  if (a === "Opening equity") return "Equity";
  if (
    a.startsWith("Expense") ||
    ["Cost of goods", "Rounding", "Stock loss"].includes(a)
  )
    return "Expenses";
  return "Assets";
}
