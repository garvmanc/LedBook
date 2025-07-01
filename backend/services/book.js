import { Master, Voucher, Counter } from "../models.js";
import { entry } from "./accounting.js";
import { allocate } from "./payments.js";
import { move } from "./inventory.js";
import {
  stockOf,
  balances,
  check,
  fy,
  validDate,
  today,
  money,
  states,
  invoice,
  note,
  customerSide,
  payment,
  methods,
  expenses,
  types,
  line,
  totals,
} from "../../shared/math.js";
const prefixes = [
  "INV",
  "PUR",
  "REC",
  "PAY",
  "EXP",
  "CN",
  "DN",
  "ADJ",
  "OP",
  "REV",
  "DR",
];
const kinds = [...types, "Opening", "Reversal", "Draft", "Allocation"];
prefixes.push("AL");
export function validateParty(d) {
  check(
    d.name?.trim() && states.includes(d.state),
    "Enter name and two-digit GST state code",
  );
  if (d.gstin)
    check(
      /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(d.gstin) &&
        d.gstin.startsWith(d.state),
      "Check GSTIN and state",
    );
  if (d.pan) check(/^[A-Z]{5}\d{4}[A-Z]$/.test(d.pan), "Invalid PAN");
  if (d.pin) check(/^\d{6}$/.test(d.pin), "Invalid PIN");
}
export async function writeBook(owner, profile, body, user) {
  const { kind, data: d } = body;
  const history = await Voucher.find({ owner }).sort({ serial: 1 }).lean();
  const masters = await Master.find({ owner }).lean();
  const stock = stockOf(history),
    { due, cancelled } = balances(history);
  async function save(type, date, data, party, total, book, moves) {
    check(
      validDate(date) && fy(date) === Number(profile.year) && date <= today(),
      "Choose a date in the open financial year through today",
    );
    for (const m of moves)
      check(
        !history.some(
          (v) => v.date > date && v.moves.some((x) => x.id === m.id),
        ),
        "Stock entries must follow product history",
      );
    const series = type + "-" + profile.year;
    const counter = await Counter.findOneAndUpdate(
      { owner, series },
      { $inc: { value: 1 } },
      { upsert: true, new: true },
    );
    if (type === "Sales" && +process.env.MAX_SALES)
      check(
        counter.value <= +process.env.MAX_SALES,
        "Annual sales limit reached",
      );
    const prefix =
      type === "Sales" ? profile.prefix : prefixes[kinds.indexOf(type)];
    const number =
      prefix +
      "-" +
      profile.year.slice(-2) +
      "-" +
      String(counter.value).padStart(5, "0");
    await Voucher.create({
      owner,
      kind: type,
      date,
      number,
      party,
      total,
      data: { ...data, user },
      journal: book.finish(),
      moves,
      serial: history.length + 1,
    });
    return number;
  }
  const book = entry(),
    { post } = book,
    moves = [];
  if (kind === "Opening funds") {
    const bank = money(d.openBank),
      cash = money(d.openCash);
    post("Cash", cash);
    post("Bank · " + profile.bank, bank);
    post("Opening equity", -bank - cash);
    if (bank || cash)
      return save(
        "Opening",
        profile.year + "-04-01",
        { name: "Initial funds" },
        "",
        bank + cash,
        book,
        moves,
      );
    return;
  }
  if (kind === "Allocation") {
    const v = history.find(
      (x) =>
        x.number === d.source &&
        [...types.slice(2, 4), "Credit Notes", "Debit Notes"].includes(
          x.kind,
        ) &&
        !cancelled.has(x.number),
    );
    check(v && d.date >= v.date, "Check source credit and date");
    const used = history.filter(
      (x) =>
        x.kind === "Allocation" &&
        x.data.source === v.number &&
        !cancelled.has(x.number),
    );
    const allocated = (x) =>
      Object.values(x.data.applied || {}).reduce((a, b) => a + b, 0);
    const available =
      v.total - allocated(v) - used.reduce((a, b) => a + allocated(b), 0);
    const applied = allocate(
      d.allocations,
      customerSide(v.kind) ? "Sales" : "Purchases",
      v.party,
      available,
      history,
      due,
    );
    check(
      Object.keys(applied).length &&
        Object.keys(applied).every(
          (k) => history.find((x) => x.number === k).date <= d.date,
        ),
      "Select an eligible open invoice",
    );
    return save(
      "Allocation",
      d.date,
      { source: v.number, applied },
      v.party,
      allocated({ data: { applied } }),
      book,
      moves,
    );
  }
  if (
    ["Customers", "Suppliers", "Products", "Categories", "Units"].includes(kind)
  ) {
    check(d.name?.trim(), "Name required");
    const old = masters.find(
      (x) => String(x._id) === body.id && x.kind === kind,
    );
    check(!body.id || old, "Unknown record");
    if (["Customers", "Suppliers"].includes(kind)) validateParty(d);
    if (kind === "Customers" && +process.env.MAX_CUSTOMERS && !d.inactive)
      check(
        masters.filter((x) => x.kind === kind && !x.data.inactive && x !== old)
          .length < +process.env.MAX_CUSTOMERS,
        "Customer limit reached",
      );
    if (kind === "Products") {
      for (const k of ["price", "cost", "mrp", "tax", "low"]) money(d[k]);
      check(money(d.tax) <= 10000, "Invalid GST rate");
      if (old && history.some((v) => v.moves.some((m) => m.id === body.id)))
        check(
          !!old.data.service === !!d.service &&
            !!old.data.untracked === !!d.untracked,
          "Tracking is locked after a stock movement",
        );
    }
    if (old)
      check(
        String(old.data.opening || 0) === String(d.opening || 0),
        "Opening is locked",
      );
    const record = old
      ? await Master.findOne({ _id: old._id, owner })
      : new Master({ owner, kind });
    record.code =
      d.code?.trim().toUpperCase() || record.id.slice(-8).toUpperCase();
    record.data = { ...d, code: record.code };
    await record.save();
    if (!old && money(d.opening)) {
      const id = record.id;
      let value = money(d.opening);
      if (kind === "Products") {
        check(
          !d.service && !d.untracked && Number.isSafeInteger(+d.opening),
          "Enter whole tracked units",
        );
        value = money(d.cost) * Number(d.opening);
        move(stock, moves, id, d.name, +d.opening, value);
        post("Inventory", value);
      } else {
        check(
          ["Customers", "Suppliers"].includes(kind),
          "Opening not supported",
        );
        if (kind === "Suppliers") value = -value;
        post(kind === "Customers" ? "Receivables" : "Payables", value, id);
      }
      post("Opening equity", -value);
      await save(
        "Opening",
        profile.year + "-04-01",
        { name: d.name },
        id,
        Math.abs(value),
        book,
        moves,
      );
    }
    return record.id;
  }
  check(!d.draft || kind === "Sales", "Only sales can be drafted");
  check(
    types.includes(kind) || kind === "Reversal",
    "Invalid transaction type",
  );
  const { date, source } = d;
  if (kind === "Reversal") {
    const v = history.find((x) => x.number === source);
    check(
      v &&
        (types.includes(v.kind) || v.kind === "Allocation") &&
        !cancelled.has(source) &&
        date >= v.date &&
        d.notes?.trim(),
      "Select an active entry and provide a reason",
    );
    check(
      !history.some(
        (x) =>
          x.kind === "Allocation" &&
          x.data.source === source &&
          !cancelled.has(x.number),
      ),
      "Reverse allocations first",
    );
    check(
      !invoice(v.kind) || due[source] === v.total - (v.data.paid || 0),
      "Reverse linked settlements first",
    );
    for (const m of [...v.moves].reverse()) {
      check(
        !history.some(
          (x) =>
            x.serial > v.serial &&
            x.moves.some((y) => y.id === m.id) &&
            !cancelled.has(x.number) &&
            x.kind !== "Reversal",
        ),
        "Reverse newer stock entries first",
      );
      move(stock, moves, m.id, m.name, -m.change, -m.cost);
    }
    for (const j of v.journal) post(j.account, j.credit - j.debit, j.party);
    return save(
      kind,
      date,
      { source, notes: d.notes },
      v.party,
      v.total,
      book,
      moves,
    );
  }
  function lookup(id, type) {
    const row = masters.find(
      (x) => String(x._id) === id && x.kind === type && !x.data.inactive,
    );
    check(row, "Select an active record in " + type);
    return row.data;
  }
  const customer = customerSide(kind),
    sign = customer ? 1 : -1;
  const control = customer ? "Receivables" : "Payables";
  const party = invoice(kind) || note(kind) || payment(kind) ? d.party : "";
  const contact = party
    ? lookup(party, customer ? "Customers" : "Suppliers")
    : null;
  check(
    contact || ["Expenses", "Stock Adjustments"].includes(kind),
    "Choose a party",
  );
  const account =
    d.account === "Cash" ? "Cash" : "Bank · " + (profile.bank || "Bank");
  const { openCash, openBank, ownerName, ...business } = profile;
  const data = {
    contact,
    business,
    method: d.method,
    account,
    reference: d.reference,
    notes: d.notes,
    terms: d.terms || profile.terms,
    billing: d.billing,
    shipping: d.shipping,
    place: d.place,
    due: d.due,
    supplierInvoice: d.supplierInvoice,
    category: d.category,
    vendor: d.vendor,
    inclusive: !!d.inclusive,
    round: !!d.round,
  };
  let total = 0;
  if (payment(kind)) {
    total = money(d.amount);
    check(total > 0, "Amount required");
    data.applied = allocate(
      d.allocations,
      customer ? "Sales" : "Purchases",
      party,
      total,
      history,
      due,
    );
    for (const key in data.applied)
      check(
        history.find((v) => v.number === key).date <= date,
        "Payment precedes invoice",
      );
    post(account, sign * total);
    post(control, -sign * total, party);
  } else if (kind === "Stock Adjustments") {
    const p = lookup(d.product, "Products"),
      qty = Number(d.qty);
    check(
      !p.service &&
        !p.untracked &&
        qty &&
        Number.isSafeInteger(qty) &&
        d.notes?.trim(),
      "Enter signed units and reason for tracked goods",
    );
    const cost = move(
      stock,
      moves,
      d.product,
      p.name,
      qty,
      qty > 0 ? money(p.cost) * qty : undefined,
    );
    post("Inventory", cost);
    post("Stock loss", -cost);
    total = Math.abs(cost);
  } else {
    const expense = kind === "Expenses",
      direction = note(kind) ? -1 : 1;
    const input = expense
      ? [
          {
            name: d.category,
            price: d.amount,
            tax: d.tax,
            qty: 1,
            description: d.description,
          },
        ]
      : d.items;
    check(
      Array.isArray(input) &&
        input.length &&
        input.length <= 200 &&
        states.includes(d.place),
      "Check items and place of supply",
    );
    if (expense)
      check(
        expenses.includes(d.category) && states.includes(d.vendorState),
        "Select category and vendor state",
      );
    if (kind === "Purchases")
      check(
        d.supplierInvoice?.trim() &&
          !history.some(
            (v) =>
              v.kind === kind &&
              v.party === party &&
              fy(v.date) === fy(date) &&
              v.data.supplierInvoice === d.supplierInvoice &&
              !cancelled.has(v.number),
          ),
        "Missing or duplicate supplier invoice",
      );
    if (invoice(kind))
      check(validDate(d.due) && d.due >= date, "Check due date");
    const local =
      (expense ? d.vendorState : customer ? profile.state : contact.state) ===
      d.place;
    const eligible = !customer && profile.gst === "Registered" && !!d.eligible;
    data.eligible = eligible;
    data.vendorState = d.vendorState;
    data.items = input.map((i) => {
      const p = expense ? i : lookup(i.id, "Products");
      const row = line(
        {
          id: i.id,
          name: p.name,
          unit: p.unit,
          category: p.category,
          hsn: p.hsn,
          description: i.description || p.description,
          qty: i.qty,
          price: i.price,
          discount: i.discount,
          tax: i.tax,
          exempt: i.exempt,
        },
        d.inclusive,
        local,
      );
      check(
        !row.taxValue ||
          (!row.exempt && (!customer || profile.gst === "Registered")),
        "Exempt or unregistered sales require zero GST",
      );
      const cost = row.base + (eligible ? 0 : row.taxValue);
      if (expense) post("Expense · " + d.category, cost);
      else if (!d.draft) {
        if (!p.service && !p.untracked) {
          const delta = move(
            stock,
            moves,
            i.id,
            p.name,
            -sign * direction * row.qty,
            !customer && direction === 1
              ? cost
              : customer && direction === -1 && !stock[i.id]?.qty
                ? money(p.cost) * row.qty
                : undefined,
          );
          post("Inventory", delta);
          post("Cost of goods", customer ? -delta : direction * cost - delta);
        } else if (!customer) post("Cost of goods", direction * cost);
      }
      return row;
    });
    Object.assign(data, totals(data.items, d.round));
    total = data.total;
    if (d.draft) {
      check(kind === "Sales", "Only sales drafts supported");
      return save("Draft", date, data, party, total, book, moves);
    }
    if (customer) post("Sales", -direction * data.base);
    if (customer || eligible)
      for (const tax of ["cgst", "sgst", "igst"])
        post(
          (customer ? "Output " : "Input ") + tax.toUpperCase(),
          -sign * direction * data[tax],
        );
    post("Rounding", -sign * direction * data.rounding);
    if (expense) {
      check(total > 0, "Amount required");
      post(account, -total);
    } else {
      post(control, sign * direction * total, party);
      if (note(kind))
        data.applied = allocate(
          d.allocations,
          customer ? "Sales" : "Purchases",
          party,
          total,
          history,
          due,
        );
      else {
        data.paid = money(d.received);
        check(data.paid <= total, "Use a separate advance for excess payment");
        post(control, -sign * data.paid, party);
        post(account, sign * data.paid);
      }
    }
  }
  if (payment(kind) || kind === "Expenses" || data.paid)
    check(methods.includes(d.method), "Choose payment method");
  for (const key in data.applied || {})
    check(
      history.find((v) => v.number === key).date <= date,
      "Credit precedes invoice",
    );
  if (d.fromDraft) {
    check(
      kind === "Sales" &&
        history.some((v) => v.kind === "Draft" && v.number === d.fromDraft) &&
        !history.some((v) => v.data.fromDraft === d.fromDraft),
      "Draft already converted",
    );
    data.fromDraft = d.fromDraft;
  }
  return save(kind, date, data, party, total, book, moves);
}
