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
