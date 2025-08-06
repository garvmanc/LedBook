import React, { useState, useRef } from "react";
import { Trash2, Plus, BookOpen } from "lucide-react";
import { api, Field, Fields, Picker, rupee, download } from "./ui";
import {
  states,
  methods,
  expenses,
  customerSide,
  invoice,
  note,
  payment,
  today,
  fy,
  money,
  line,
  totals,
  balances,
} from "../../shared/math";
const year = fy(today());
const businessFields = {
  name: "Business name",
  legal: "Legal name",
  ownerName: "Your name",
  phone: "Phone",
  email: "Business email",
  address: "Address",
  state: ["GST state code", states],
  pin: "PIN code",
  gst: ["Registration", ["Registered", "Unregistered"]],
  gstin: "GSTIN",
  pan: "PAN",
  year: [
    "Open FY · April start",
    Array.from({ length: 20 }, (_, i) => String(year - i)),
  ],
  prefix: "Invoice prefix",
  rate: "Default GST %",
  bank: "Bank account name",
  openCash: "Opening cash ₹",
  openBank: "Opening bank ₹",
  dateFormat: ["Display dates", ["YYYY-MM-DD", "DD/MM/YYYY"]],
  method: ["Default payment", methods],
  terms: ["Document terms", "area"],
  theme: ["Theme", ["Dark", "Light"]],
};
const contacts = {
  name: "Name",
  business: "Business name",
  code: "Code · auto if blank",
  phone: "Phone",
  alternate: "Alternate phone",
  email: "Email",
  gstin: "GSTIN",
  pan: "PAN",
  billing: "Billing address",
  shipping: "Shipping address",
  state: ["State code", states],
  pin: "PIN",
  opening: "Opening balance ₹",
  limit: "Credit limit ₹",
  days: "Credit days",
  notes: ["Notes", "area"],
  inactive: ["Archive", "check"],
};
const products = {
  name: "Product name",
  code: "Product code",
  sku: "SKU",
  barcode: "Barcode",
  category: "Category",
  brand: "Brand",
  description: "Description",
  hsn: "HSN / SAC",
  unit: "Unit",
  cost: "Purchase price ₹",
  price: "Selling price ₹",
  mrp: "MRP ₹",
  tax: "GST %",
  opening: "Opening units",
  low: "Low stock at",
  service: ["Service", "check"],
  untracked: ["Disable stock tracking", "check"],
  inactive: ["Archive", "check"],
};
export const masters = [
  "Customers",
  "Suppliers",
  "Products",
  "Categories",
  "Units",
];
export function Brand() {
  return (
    <strong className="brand">
      <BookOpen />
      LedBook
    </strong>
  );
}
export function Auth({ enter }) {
  const [mode, change] = useState("login"),
    [d, set] = useState({}),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false);
  const labels = {
    login: "Sign in",
    register: "Create account",
    forgot: "Email recovery code",
    reset: "Reset password",
  };
  async function submit(e) {
    e.preventDefault();
    wait(true);
    try {
      const r = await api.post("/auth/" + mode, d);
      if (r.token) {
        sessionStorage.token = r.token;
        enter();
      } else {
        change(mode === "forgot" ? "reset" : "login");
        tell(
          mode === "forgot"
            ? "Check your inbox for a recovery code."
            : "Password changed. Sign in again.",
        );
        set({});
      }
    } catch (e) {
      tell(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="center">
      <article className="login">
        <Brand />
        <h1>{labels[mode]}</h1>
        <form onSubmit={submit}>
          <Fields
            schema={{
              ...(mode === "register"
                ? {
                    name: "Full name",
                    business: "Business name",
                    phone: "Phone",
                  }
                : {}),
              ...(mode === "reset"
                ? { token: "Recovery code" }
                : { email: ["Email", "email"] }),
              ...(mode === "forgot"
                ? {}
                : {
                    password: [
                      mode === "login"
                        ? "Password"
                        : "Password · 10+ characters",
                      "password",
                    ],
                  }),
            }}
            data={d}
            patch={(x) => set({ ...d, ...x })}
          />
          {msg && <p>{msg}</p>}
          <button className="primary" disabled={busy}>
            {labels[mode]}
          </button>
        </form>
        {Object.keys(labels)
          .filter((k) => k !== mode)
          .map((k) => (
            <button
              className="link"
              key={k}
              onClick={() => {
                change(k);
                tell("");
                set({});
              }}
            >
              {labels[k]}
            </button>
          ))}
      </article>
    </main>
  );
}
export function Settings({ db, save, logout }) {
  const [d, set] = useState({
      year: String(year),
      ownerName: db.user,
      ...db.profile,
    }),
    [password, pass] = useState({});
  async function file(e, restore) {
    const f = e.target.files[0];
    if (!f) return;
    try {
      if (restore) {
        if (confirm("Import this business into the empty account?"))
          await save("Restore", JSON.parse(await f.text()));
        return;
      }
      if (f.size > 130000) throw Error("Use a logo under 130 KB");
      const reader = new FileReader();
      reader.onload = () => set({ ...d, logo: reader.result });
      reader.readAsDataURL(f);
    } catch (e) {
      alert(e.message);
    }
  }
  return (
    <>
      <article className="pad">
        <h2>{db.profile.year ? "Business profile" : "Set up your business"}</h2>
        <p>
          INR · English · April to March. State codes use the first two digits
          of a GSTIN, e.g. 09 for Uttar Pradesh.
        </p>
        <Fields
          locked={db.profile.year ? ["openCash", "openBank"] : []}
          schema={businessFields}
          data={d}
          patch={(x) => set({ ...d, ...x })}
        />
        <label>
          Logo · PNG or JPEG
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => file(e, false)}
          />
        </label>
        <footer>
          <button
            className="primary"
            onClick={() => {
              if (
                !db.profile.year ||
                d.year === db.profile.year ||
                confirm("Close prior years permanently for new postings?")
              )
                save("Settings", d);
            }}
          >
            Save business
          </button>
          {db.profile.year ? (
            <button
              onClick={async () =>
                download(
                  JSON.stringify(await api.get("/backup")),
                  "LedBook-backup.json",
                )
              }
            >
              Download backup
            </button>
          ) : (
            <label>
              Restore signed backup
              <input
                type="file"
                accept=".json"
                onChange={(e) => file(e, true)}
              />
            </label>
          )}
        </footer>
      </article>
      <article className="pad">
        <h2>{db.email}</h2>
        <Fields
          schema={{
            old: ["Current password", "password"],
            password: ["New password", "password"],
          }}
          data={password}
          patch={(x) => pass({ ...password, ...x })}
        />
        <footer>
          <button
            onClick={async () => {
              try {
                await api.post("/auth/password", password);
                logout(true);
              } catch (e) {
                alert(e.message);
              }
            }}
          >
            Change password
          </button>
          <button onClick={() => logout()}>Log out</button>
        </footer>
      </article>
    </>
  );
}
export function MasterForm({ kind, db, record, save }) {
  const [d, set] = useState(
    record?.data || { state: db.profile.state, tax: db.profile.rate },
  );
  const schema =
    kind === "Products"
      ? { ...products }
      : masters.slice(0, 2).includes(kind)
        ? contacts
        : { name: "Name", inactive: ["Archive", "check"] };
  if (kind === "Products")
    for (const [key, type] of [
      ["unit", "Units"],
      ["category", "Categories"],
    ]) {
      const options = db.masters
        .filter((m) => m.kind === type && !m.data.inactive)
        .map((m) => m.data.name);
      if (options.length)
        schema[key] = [
          schema[key],
          [...new Set([...options, ...(d[key] ? [d[key]] : [])])],
        ];
    }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(kind, d, record?._id);
      }}
    >
      <Fields
        schema={schema}
        data={d}
        patch={(x) => set({ ...d, ...x })}
        locked={record ? ["opening"] : []}
      />
      <footer>
        <button className="primary">Save record</button>
      </footer>
    </form>
  );
}
export async function importProducts(file, save) {
  try {
    if (!file || file.size > 2000000) throw Error("Choose a file up to 2 MB");
    let rows;
    if (file.name.endsWith(".csv")) {
      const { default: csv } = await import("papaparse");
      const parsed = csv.parse(await file.text(), { skipEmptyLines: true });
      if (parsed.errors.length) throw Error("Invalid CSV");
      rows = parsed.data;
    } else {
      const { default: Excel } = await import("exceljs");
      const book = new Excel.Workbook();
      await book.xlsx.load(await file.arrayBuffer());
      rows = book.worksheets[0]
        .getSheetValues()
        .slice(1)
        .filter(Boolean)
        .map((r) => r.slice(1));
    }
    const keys = Array.from(rows.shift(), (k) =>
      String(k).toLowerCase().trim(),
    );
    if (!keys.includes("name") || keys.some((k) => !Object.hasOwn(products, k)))
      throw Error(
        "Use these headers as needed: " + Object.keys(products).join(", "),
      );
    if (confirm("Import " + rows.length + " products?"))
      save(
        "Import",
        rows.map((row) =>
          Object.fromEntries(
            keys.map((k, i) => [
              k,
              ["inactive", "untracked", "service"].includes(k)
                ? /^(true|1|yes)$/i.test(row[i])
                : String(row[i] ?? ""),
            ]),
          ),
        ),
      );
  } catch (e) {
    alert(e.message);
  }
}
const plusDays = (date, n) =>
  new Date(Date.parse(date) + Math.min(3650, Math.max(0, +n || 0)) * 86400000)
    .toISOString()
    .slice(0, 10);
export function Transaction({ kind, db, save, source, prefill }) {
  const p = db.profile,
    customer = customerSide(kind),
    bill = invoice(kind) || note(kind),
    expense = kind === "Expenses",
    pay = payment(kind);
  const date = +p.year === year ? today() : +p.year + 1 + "-03-31";
  const [d, set] = useState({
    date,
    due: date,
    place: p.state,
    vendorState: p.state,
    method: p.method || "Cash",
    account: p.method && p.method !== "Cash" ? "Bank" : "Cash",
    eligible: false,
    items: [{ qty: "1" }],
    tax: p.rate,
    ...(source
      ? {
          items: source.data.items.map((i) => ({ ...i, qty: String(i.qty) })),
          party: source.party,
          inclusive: source.data.inclusive,
          place: source.data.place,
          billing: source.data.billing,
          shipping: source.data.shipping,
          ...(source.kind === "Draft" ? { fromDraft: source.number } : {}),
        }
      : {}),
    ...prefill,
  });
  const patch = (x) =>
    set((old) => ({
      ...old,
      ...x,
      ...(x.date && invoice(kind)
        ? { due: plusDays(x.date, contact?.days) }
        : {}),
    }));
  const items = (type) => db.masters.filter((m) => m.kind === type);
  const update = (index, x) =>
    patch({ items: d.items.map((r, i) => (i === index ? { ...r, ...x } : r)) });
  const contact = db.masters.find((m) => m._id === d.party)?.data;
  const local =
    (expense ? d.vendorState : customer ? p.state : contact?.state) === d.place;
  let result,
    preview = [],
    error;
  try {
    if (bill || expense) {
      preview = (
        expense ? [{ qty: 1, price: d.amount, tax: d.tax }] : d.items
      ).map((i) => line(i, d.inclusive, local));
      result = totals(preview, d.round);
      result.outstanding = result.total - money(d.received);
    }
  } catch (e) {
    error = e.message;
  }
  const { due } = balances(db.vouchers);
  const field = (key, label, type = "text") => (
    <Field
      {...{ label, type }}
      value={d[key]}
      set={(v) => patch({ [key]: v })}
    />
  );
  return (
    <div className="edit">
      <div className="fields">
        {field("date", "Posting date", "date")}
        {(bill || pay) && (
          <Picker
            label={customer ? "Customer" : "Supplier"}
            items={items(customer ? "Customers" : "Suppliers")}
            value={d.party}
            choose={(m) =>
              patch({
                party: m._id,
                billing: m.data.billing || "",
                shipping: m.data.shipping || "",
                place: customer ? m.data.state : p.state,
                due: plusDays(d.date || date, m.data.days),
                allocations: {},
              })
            }
          />
        )}
        {kind === "Stock Adjustments" && (
          <>
            <Picker
              label="Product"
              items={items("Products")}
              value={d.product}
              choose={(m) => patch({ product: m._id })}
            />
            {field("qty", "Quantity · signed", "number")}
          </>
        )}
        {invoice(kind) && field("due", "Due date", "date")}
        {kind === "Purchases" &&
          field("supplierInvoice", "Supplier invoice no.")}
        {field("reference", "Reference")}
      </div>
      <Fields
        data={d}
        patch={patch}
        schema={{
          ...(expense
            ? {
                category: ["Category", expenses],
                vendor: "Vendor",
                vendorState: ["Vendor state", states],
                description: "Description",
                tax: "GST %",
              }
            : {}),
          ...(pay || expense ? { amount: "Amount ₹" } : {}),
          ...(kind === "Sales"
            ? { billing: "Billing address", shipping: "Shipping address" }
            : {}),
          ...(bill || expense
            ? {
                place: ["Place of supply", states],
                inclusive: ["GST inclusive", "check"],
                round: ["Round to rupee", "check"],
                ...(!customer ? { eligible: ["Eligible ITC", "check"] } : {}),
              }
            : {}),
        }}
      />
      {bill && (
        <>
          <h3>Line items</h3>
          {d.items.map((row, i) => (
            <div className="line" key={i}>
              <Picker
                label="Product or service"
                items={items("Products")}
                value={row.id}
                choose={(m) =>
                  update(i, {
                    id: m._id,
                    description: m.data.description || "",
                    price: (customer ? m.data.price : m.data.cost) || "0",
                    tax:
                      customer && p.gst !== "Registered"
                        ? "0"
                        : m.data.tax || p.rate,
                    exempt: false,
                  })
                }
              />
              {Object.entries({
                qty: "Qty",
                price: "Rate ₹",
                discount: "Discount ₹",
                tax: "GST %",
              }).map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  value={row[key]}
                  set={(v) => update(i, { [key]: v })}
                />
              ))}
              <b>{rupee(preview[i]?.total)}</b>
              <button
                aria-label="Remove"
                disabled={d.items.length === 1}
                onClick={() =>
                  patch({ items: d.items.filter((_, j) => i !== j) })
                }
              >
                <Trash2 />
              </button>
              <details>
                <summary>
                  {items("Products").find((m) => m._id === row.id)?.data.unit ||
                    "Details"}{" "}
                  ·{" "}
                  {items("Products").find((m) => m._id === row.id)?.data.hsn ||
                    "HSN"}{" "}
                  · Base {rupee(preview[i]?.base)} · Tax{" "}
                  {rupee(preview[i]?.taxValue)}
                </summary>
                <Fields
                  schema={{
                    description: "Description",
                    exempt: ["Exempt · set GST to zero", "check"],
                  }}
                  data={row}
                  patch={(x) => update(i, x)}
                />
              </details>
            </div>
          ))}
          <button onClick={() => patch({ items: [...d.items, { qty: "1" }] })}>
            <Plus />
            Add line
          </button>
        </>
      )}
      {(pay || note(kind)) && d.party && (
        <>
          <h3>Allocate to open invoices</h3>
          <p>Leave amounts blank to keep an advance or credit on account.</p>
          <div className="fields">
            {db.vouchers
              .filter((v) => v.party === d.party && due[v.number] > 0)
              .map((v) => (
                <Field
                  key={v.number}
                  label={v.number + " · " + rupee(due[v.number])}
                  value={d.allocations?.[v.number]}
                  set={(x) =>
                    patch({ allocations: { ...d.allocations, [v.number]: x } })
                  }
                />
              ))}
          </div>
        </>
      )}
      <Fields
        schema={{
          ...(invoice(kind)
            ? {
                received: customer ? "Received ₹" : "Paid ₹",
                terms: "Payment terms",
              }
            : {}),
          ...(invoice(kind) || expense || pay
            ? {
                method: ["Method", methods],
                account: ["Account", ["Cash", "Bank"]],
              }
            : {}),
          notes: kind === "Stock Adjustments" ? "Reason" : "Notes",
        }}
        data={d}
        patch={(x) =>
          patch({
            ...x,
            ...(x.method
              ? { account: x.method === "Cash" ? "Cash" : "Bank" }
              : {}),
          })
        }
      />
      {error && <p>{error}</p>}
      {result && (
        <section className="summary">
          {Object.entries({
            gross: "Subtotal",
            discountValue: "Discount",
            base: "Taxable",
            cgst: "CGST",
            sgst: "SGST",
            igst: "IGST",
            rounding: "Round off",
            total: "Total",
            ...(invoice(kind) ? { outstanding: "Outstanding" } : {}),
          }).map(([k, l]) => (
            <span key={k}>
              {l}
              <b>{rupee(result[k])}</b>
            </span>
          ))}
        </section>
      )}
      <footer>
        {kind === "Sales" && !d.fromDraft && (
          <button onClick={() => save(kind, { ...d, draft: true })}>
            Save draft
          </button>
        )}
        <i />
        <button
          className="primary"
          onClick={() => {
            if (confirm("Post this entry? Corrections require reversal."))
              save(kind, d);
          }}
        >
          Post {kind.toLowerCase()}
        </button>
      </footer>
    </div>
  );
}
