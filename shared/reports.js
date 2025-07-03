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
export function reports({ masters, vouchers, profile }, from, to) {
  const all = vouchers
    .filter((v) => v.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.serial - b.serial);
  const period = all.filter((v) => v.date >= from);
  const { cancelled, due } = balances(all);
  const byNumber = new Map(all.map((v) => [v.number, v]));
  const master = new Map(masters.map((m) => [m._id, m.data.name]));
  const stock = stockOf(all);
  const inventory = masters
    .filter(
      (m) => m.kind === "Products" && !m.data.service && !m.data.untracked,
    )
    .map((m) => ({
      Product: m.data.name,
      Code: m.code,
      Category: m.data.category,
      Brand: m.data.brand,
      Units: stock[m._id]?.qty || 0,
      Threshold: +m.data.low || 0,
      Value: stock[m._id]?.value || 0,
      _master: m,
    }));
  const movements = period.flatMap((v) =>
    v.moves.map((m) => ({
      Date: v.date,
      Number: v.number,
      Product: m.name,
      Type: v.kind,
      Before: m.before,
      Change: m.change,
      After: m.after,
      Value: m.value,
      Reason: v.data.notes,
      User: v.data.user,
      _voucher: v,
      _id: m.id,
    })),
  );
  const ledger = all.flatMap((v) =>
    v.journal.map((j) => ({
      Date: v.date,
      Number: v.number,
      Account: j.account,
      Party: master.get(j.party),
      Debit: j.debit,
      Credit: j.credit,
      _party: j.party,
      _voucher: v,
    })),
  );
  const day = ledger.filter((r) => r.Date >= from);
  const accounts = new Set([
    "Cash",
    "Bank · " + profile.bank,
    "Inventory",
    "Receivables",
    "Payables",
    "Opening equity",
    "Sales",
    "Cost of goods",
    "Rounding",
    "Stock loss",
    ...expenses.map((x) => "Expense · " + x),
    ...["Input ", "Output "].flatMap((x) =>
      ["CGST", "SGST", "IGST"].map((t) => x + t),
    ),
    ...ledger.map((l) => l.Account),
  ]);
  const trial = group(ledger, ["Account"], ["Debit", "Credit"]).map((r) => ({
    Group: category(r.Account),
    Account: r.Account,
    Debit: Math.max(0, r.Debit - r.Credit),
    Credit: Math.max(0, r.Credit - r.Debit),
  }));
  const balance = (a) =>
    trial
      .filter((r) => r.Account.startsWith(a))
      .reduce((s, r) => s + r.Debit - r.Credit, 0);
  const pl = group(day, ["Account"], ["Debit", "Credit"])
    .filter((r) => ["Expenses", "Income"].includes(category(r.Account)))
    .map((r) => ({ Account: r.Account, Amount: r.Credit - r.Debit }));
  pl.push({ Account: "Net profit", Amount: sum(pl, "Amount") });
  const sheet = trial
    .filter((r) => !["Expenses", "Income"].includes(r.Group))
    .map((r) => ({
      Group: r.Group,
      Account: r.Account,
      Amount: (r.Group === "Assets" ? 1 : -1) * (r.Debit - r.Credit),
    }));
  sheet.push({
    Group: "Equity",
    Account: "Cumulative earnings",
    Amount: trial
      .filter((r) => ["Expenses", "Income"].includes(r.Group))
      .reduce((s, r) => s + r.Credit - r.Debit, 0),
  });
  const register = period
    .map((v) => ({
      Date: v.date,
      Number: v.number,
      Type: v.kind,
      Party:
        v.data.contact?.name || v.data.vendor || v.data.name || v.data.source,
      Total: v.total,
      Due: due[v.number],
      Status: cancelled.has(v.number)
        ? "Cancelled"
        : invoice(v.kind)
          ? !due[v.number]
            ? "Paid"
            : v.data.due < (to < today() ? to : today())
              ? "Overdue"
              : due[v.number] < v.total
                ? "Partially paid"
                : "Unpaid"
          : v.kind === "Draft"
            ? all.some((x) => x.data.fromDraft === v.number)
              ? "Converted"
              : "Draft"
            : "Posted",
      _voucher: v,
    }))
    .reverse();
  const ageing = all
    .filter((v) => due[v.number] > 0)
    .map((v) => {
      const days = Math.floor(
        (Date.parse(to < today() ? to : today()) - Date.parse(v.data.due)) /
          86400000,
      );
      return {
        Number: v.number,
        Party: v.data.contact.name,
        Deadline: v.data.due,
        Days: Math.max(0, days),
        Bucket:
          days <= 0
            ? "Current"
            : days <= 30
              ? "1–30"
              : days <= 60
                ? "31–60"
                : days <= 90
                  ? "61–90"
                  : "90+",
        Due: due[v.number],
        _voucher: v,
      };
    });
  const lines = period.flatMap((v) => {
    const src = v.kind === "Reversal" ? byNumber.get(v.data.source) : v;
    if (!src?.data.items || src.kind === "Draft") return [];
    const sign = (src === v ? 1 : -1) * (note(src.kind) ? -1 : 1);
    return src.data.items.map((i) => ({
      Date: v.date,
      Month: v.date.slice(0, 7),
      Number: v.number,
      Side: customerSide(src.kind) ? "Sales" : "Purchases",
      Type: src.kind,
      Party: src.data.contact?.name || src.data.vendor,
      GSTIN: src.data.contact?.gstin,
      Place: src.data.place,
      HSN: i.hsn,
      Product: i.name,
      Category: i.category,
      Units: sign * i.qty,
      Rate: i.exempt ? "Exempt" : String(i.tax || 0) + "%",
      Taxable: sign * i.base,
      CGST: sign * i.cgst,
      SGST: sign * i.sgst,
      IGST: sign * i.igst,
      ITC: src.data.eligible ? sign * i.taxValue : 0,
      Total: sign * i.total,
      _voucher: v,
      _id: i.id,
    }));
  });
  const sales = lines.filter((r) => r.Side === "Sales"),
    purchases = lines.filter(
      (r) => r.Side === "Purchases" && r.Type !== "Expenses",
    );
  const taxes = ["Taxable", "CGST", "SGST", "IGST", "ITC", "Total"];
  const stats = group(lines, ["Side"], taxes);
  const net = new Map();
  for (const j of ledger)
    if (j._party)
      net.set(j._party, (net.get(j._party) || 0) + j.Debit - j.Credit);
  const outstanding = (kind) =>
    masters
      .filter((m) => m.kind === kind)
      .map((m) => ({
        Name: m.data.name,
        Balance: (kind === "Customers" ? 1 : -1) * (net.get(m._id) || 0),
        _master: m,
      }));
  const trend = group(
    lines
      .filter((l) => l.Type !== "Expenses")
      .map((l) => ({ Month: l.Month, [l.Side]: l.Taxable })),
    ["Month"],
    ["Sales", "Purchases"],
  );
  const tables = {
    "Stock Summary": inventory,
    "Stock Movements": movements,
    "Low Stock": inventory.filter((r) => r.Units <= r.Threshold),
    "Out of stock": inventory.filter((r) => !r.Units),
    "Chart of Accounts": [...accounts].map((Account) => ({
      Group: category(Account),
      Account,
    })),
    Ledgers: day,
    Daybook: day,
    "Trial Balance": trial,
    "Profit & Loss": pl,
    "Balance Sheet": sheet,
    "Cash book": day.filter((r) => r.Account === "Cash"),
    "Bank book": day.filter((r) => r.Account.startsWith("Bank ·")),
    "Expense summary": pl.filter((r) => r.Account.startsWith("Expense")),
    "GST Summary": stats,
    "HSN summary": group(lines, ["Side", "HSN", "Rate"], taxes),
    "GSTR-1": group(
      sales,
      ["Number", "Type", "Party", "GSTIN", "Place", "Rate"],
      taxes,
    ),
    "GSTR-3B": group(lines, ["Side", "Rate"], taxes),
    "Customer sales": group(sales, ["Party"], taxes),
    "Supplier purchases": group(purchases, ["Party"], taxes),
    "Product sales": group(sales, ["Product"], ["Units", ...taxes]),
    "Category sales": group(sales, ["Category"], taxes),
    "Product purchases": group(purchases, ["Product"], ["Units", ...taxes]),
    "Sales trends": trend,
    Receivables: outstanding("Customers"),
    Payables: outstanding("Suppliers"),
    "Overdue invoices": ageing.filter((r) => r.Days),
    "Receivables ageing": ageing.filter((r) => r._voucher.kind === "Sales"),
    "Payables ageing": ageing.filter((r) => r._voucher.kind === "Purchases"),
  };
  return {
    tables,
    register,
    lines,
    ledger,
    trend,
    stock,
    balance,
    due,
    cancelled,
    metrics: {
      Sales: sum(sales, "Taxable"),
      Purchases: sum(purchases, "Taxable"),
      Receivables: balance("Receivables"),
      Payables: -balance("Payables"),
      Cash: balance("Cash"),
      Bank: balance("Bank ·"),
      "Gross profit": -day
        .filter((j) => ["Sales", "Cost of goods"].includes(j.Account))
        .reduce((s, j) => s + j.Debit - j.Credit, 0),
      Inventory: balance("Inventory"),
      "GST estimate": -balance("Output ") - balance("Input "),
    },
  };
}
