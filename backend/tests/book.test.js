import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { app, connect } from "../server.js";
import { client, profile, year, date } from "../scripts/client.js";
import { sum, line, stockOf, balances } from "../../shared/math.js";
import { reports } from "../../shared/reports.js";
test("inclusive interstate tax and half-up rounding", () => {
  assert.equal(line({ price: 118, tax: 18, qty: 1 }, true, false).igst, 1800);
  assert.equal(
    line({ price: 1.25, tax: 18, qty: 1 }, false, true).taxValue,
    23,
  );
});
test("two isolated books, posting, corrections and reporting", async (t) => {
  const uri = process.env.TEST_MONGO_URI || process.env.MONGO_URI;
  await connect(uri, { dbName: "ledbook_test_" + Date.now() });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    assert.match(mongoose.connection.name, /^ledbook_test_\d+$/);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const url = "http://127.0.0.1:" + server.address().port;
  const a = client(url),
    b = client(url);
  const user = {
    name: "Test",
    email: "a@example.test",
    business: "Test",
    phone: "000",
    password: "test-only-password",
  };
  await a.call("auth/register", user);
  await a.call("auth/login", user);
  await b.call("auth/register", { ...user, email: "b@example.test" });
  const { post, call } = a;
  await post("Settings", profile);
  const party = await post("Customers", { name: "Buyer", state: "09" });
  const vendor = await post("Suppliers", { name: "Vendor", state: "07" });
  const id = await post("Products", { name: "SSD", opening: 10, cost: 100 });
  const backup = await call("backup");
  assert.equal((await b.call("book")).masters.length, 0);
  await b.post("Restore", backup);
  await assert.rejects(b.post("Products", { name: "Attack" }, id));
  const base = {
    party,
    date,
    due: date,
    place: "09",
    method: "Cash",
    account: "Cash",
  };
  const items = (qty, price = 200) => [{ id, qty, price, tax: 18 }];
  await assert.rejects(b.post("Sales", { ...base, items: items(1) }));
  await assert.rejects(
    post("Sales", { ...base, date: +year - 1 + "-04-01", items: items(1) }),
  );
  await post("Purchases", {
    ...base,
    party: vendor,
    items: items(10),
    eligible: true,
    supplierInvoice: "001",
  });
  const stock = async () => stockOf((await call("book")).vouchers)[id];
  assert.deepEqual(await stock(), { qty: 20, value: 300000 });
  await assert.rejects(post("Sales", { ...base, items: items(21) }));
  const key = crypto.randomUUID();
  const sale = () =>
    post("Sales", { ...base, items: items(4), received: 100 }, undefined, key);
  const [n, retry] = await Promise.all([sale(), sale()]);
  assert.equal(n, retry);
  assert.equal(n, "INV-" + year.slice(-2) + "-00001");
  assert.deepEqual(await stock(), { qty: 16, value: 240000 });
  const due = async () => balances((await call("book")).vouchers).due[n];
  assert.equal(await due(), 84400);
  const receipt = await post("Receipts", {
    ...base,
    amount: 400,
    allocations: { [n]: 400 },
  });
  assert.equal(await due(), 44400);
  await assert.rejects(
    post("Receipts", { ...base, amount: 445, allocations: { [n]: 445 } }),
  );
  const r = reports(await call("book"), year + "-04-01", date);
  assert.equal(r.tables["Profit & Loss"].at(-1).Amount, 20000);
  assert.equal(r.metrics.Receivables, 44400);
  assert.equal(r.metrics.Payables, 236000);
  const reverse = (source) =>
    post("Reversal", { source, date, notes: "Correction" });
  await assert.rejects(reverse(n));
  await reverse(receipt);
  await reverse(n);
  assert.equal((await stock()).qty, 20);
  const s = await post("Sales", { ...base, items: items(2) });
  await post("Credit Notes", {
    ...base,
    items: items(1),
    allocations: { [s]: 236 },
  });
  assert.equal((await stock()).qty, 19);
  await post("Debit Notes", {
    ...base,
    party: vendor,
    items: items(1),
    eligible: true,
  });
  assert.equal((await stock()).qty, 18);
  await post("Receipts", { ...base, amount: 236, allocations: { [s]: 236 } });
  await post("Expenses", {
    ...base,
    category: "Rent",
    vendorState: "09",
    amount: 20,
  });
  const db = await call("book");
  assert.equal(balances(db.vouchers).due[s], 0);
  for (const v of db.vouchers)
    assert.equal(sum(v.journal, "debit"), sum(v.journal, "credit"));
  const tb = reports(db, year + "-04-01", date).tables["Trial Balance"];
  assert.equal(sum(tb, "Debit"), sum(tb, "Credit"));
  const advance = await post("Receipts", { ...base, amount: 100 });
  const draft = await post("Sales", { ...base, draft: true, items: items(1) });
  assert.equal((await stock()).qty, 18);
  const next = await post("Sales", {
    ...base,
    fromDraft: draft,
    items: items(1),
  });
  await assert.rejects(
    post("Sales", { ...base, fromDraft: draft, items: items(1) }),
  );
  const allocation = await post("Allocation", {
    date,
    source: advance,
    allocations: { [next]: 100 },
  });
  await assert.rejects(
    post("Allocation", { date, source: advance, allocations: { [next]: 1 } }),
  );
  const after = await call("book");
  assert.equal(balances(after.vouchers).due[next], 13600);
  await assert.rejects(reverse(advance));
  await reverse(allocation);
  await reverse(advance);
  await post("Stock Adjustments", {
    date,
    product: id,
    qty: -1,
    notes: "Damaged",
  });
  assert.equal((await stock()).qty, 16);
  await post("Products", { name: "Renamed SSD", opening: 10, cost: 100 }, id);
  assert.equal(
    (await call("book")).vouchers.find((v) => v.number === next).data.items[0]
      .name,
    "SSD",
  );
  const service = await post("Products", { name: "Labour", service: true });
  await post("Sales", {
    ...base,
    items: [{ id: service, qty: 1, price: 50, tax: 0 }],
  });
  assert.equal((await stock())[service], undefined);
  await call("auth/logout", {});
  await assert.rejects(call("book"));
});
