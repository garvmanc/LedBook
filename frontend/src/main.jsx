import React, { useState, useMemo, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  PanelLeft,
  LayoutDashboard,
  FileText,
  Users,
  Boxes,
  BookOpen,
  Landmark,
  Settings as Gear,
  Search,
  Plus,
  LogOut,
  ChevronRight,
  ArrowUpRight,
  Upload,
  Wallet,
  ArrowDownLeft,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Tooltip,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { reports } from "../../shared/reports";
import {
  types,
  fy,
  today,
  money,
  balances,
  invoice,
  sum,
} from "../../shared/math";
import { DateStyle, api, Dialog, Table, rupee } from "./ui";
import {
  Brand,
  Auth,
  Settings,
  MasterForm,
  Transaction,
  masters,
  importProducts,
} from "./forms";
import { Document } from "./Document";
import "@fontsource-variable/inter";
import "./style.css";
const groups = {
  Overview: ["Dashboard"],
  Transactions: types.slice(0, 7),
  Masters: masters,
  Inventory: [
    "Stock Summary",
    "Stock Movements",
    "Stock Adjustments",
    "Low Stock",
  ],
  Accounting: [
    "Chart of Accounts",
    "Ledgers",
    "Daybook",
    "Trial Balance",
    "Profit & Loss",
    "Balance Sheet",
  ],
  Taxation: ["GST Summary", "GSTR-1", "GSTR-3B"],
  Administration: ["Reports", "Settings", "Audit log"],
};
const icons = [
  LayoutDashboard,
  FileText,
  Users,
  Boxes,
  BookOpen,
  Landmark,
  Gear,
];
const href = (k) => "/" + encodeURIComponent(k);
function Dashboard({ book, open, edit }) {
  const { tables, metrics, trend, register } = book;
  return (
    <>
      <div className="metrics">
        {Object.entries(metrics).map(([k, value], i) => (
          <Link
            key={k}
            to={href(
              [
                "Sales",
                "Purchases",
                "Receivables",
                "Payables",
                "Cash book",
                "Bank book",
                "Profit & Loss",
                "Stock Summary",
                "GST Summary",
              ][i],
            )}
          >
            {k}
            <ArrowUpRight />
            <b>{rupee(value)}</b>
          </Link>
        ))}
      </div>
      <div className="grid">
        <article>
          <header>
            <h3>Trading activity</h3>
            <i />
            <span className="blue">Sales</span>
            <span className="green">Purchases</span>
          </header>
          {trend.length ? (
            <ResponsiveContainer width="100%" height={215}>
              <BarChart data={trend} margin={{ left: 16, right: 16, top: 12 }}>
                <CartesianGrid stroke="var(--edge)" vertical={false} />
                <XAxis dataKey="Month" tickLine={false} />
                <YAxis
                  tickFormatter={(x) =>
                    new Intl.NumberFormat("en-IN", {
                      notation: "compact",
                    }).format(x / 100)
                  }
                  width={56}
                />
                <Tooltip
                  formatter={rupee}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--edge)",
                  }}
                  cursor={{ fill: "var(--hover)" }}
                />
                <Bar dataKey="Sales" fill="#6185d9" maxBarSize={34} />
                <Bar dataKey="Purchases" fill="#50a683" maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="empty">No sales or purchases in this period</p>
          )}
        </article>
        <article>
          <h3>Quick entry</h3>
          {["Sales", "Purchases", "Receipts", "Payments", "Expenses"].map(
            (k, i) => (
              <button className="entry" key={k} onClick={() => edit(k)}>
                {React.createElement(
                  [FileText, Boxes, ArrowDownLeft, ArrowUpRight, Wallet][i],
                )}
                {
                  [
                    "Sales invoice",
                    "Purchase bill",
                    "Customer receipt",
                    "Supplier payment",
                    "Expense",
                  ][i]
                }
                <i />
                <ChevronRight />
              </button>
            ),
          )}
        </article>
      </div>
      <Table compact title="Recent transactions" rows={register} onRow={open} />
      <div className="grid">
        <Table
          compact
          title="Overdue invoices"
          rows={tables["Overdue invoices"]}
          onRow={open}
        />
        <Table
          compact
          title="Low stock"
          rows={tables["Low Stock"].map(
            ({ Product, Units, Threshold, _master }) => ({
              Product,
              Units,
              Threshold,
              _master,
            }),
          )}
          onRow={open}
        />
      </div>
      <Table
        compact
        title="Top sellers"
        rows={[...tables["Product sales"]].sort((a, b) => b.Units - a.Units)}
      />
    </>
  );
}
function App() {
  const [db, set] = useState(),
    [modal, show] = useState(),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false),
    [collapsed, collapse] = useState(false);
  const [year, select] = useState(fy(today())),
    [from, start] = useState(""),
    [to, end] = useState(today()),
    [q, search] = useState("");
  const query = React.useDeferredValue(q);
  const navigate = useNavigate(),
    location = useLocation(),
    lock = useRef(false);
  const page = decodeURIComponent(location.pathname.slice(1)) || "Dashboard";
  const group =
    Object.keys(groups).find((k) => groups[k].includes(page)) || "Reports";
  function choose(y) {
    select(+y);
    start(y + "-04-01");
    end(+y + 1 + "-03-31");
  }
  async function load(reset = false) {
    try {
      const next = await api.get("/book");
      set(next);
      if (reset || db?.profile.year !== next.profile.year)
        choose(next.profile.year || fy(today()));
    } catch (e) {
      tell(e.message);
    }
  }
  useEffect(() => {
    if (sessionStorage.token) load(true);
  }, []);
  useEffect(() => {
    document.body.className = db?.profile.theme === "Light" ? "light" : "";
  }, [db]);
  useEffect(() => {
    show(null);
    search("");
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => tell(""), 5000);
    return () => clearTimeout(id);
  }, [msg]);
  const book = useMemo(() => db && reports(db, from, to), [db, from, to]);
  const actual = useMemo(() => db && balances(db.vouchers), [db]);
  const pending = useRef({});
  async function save(kind, data, id) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      const body = { kind, data, id },
        digest = JSON.stringify(body);
      if (pending.current.digest !== digest)
        pending.current = { digest, key: crypto.randomUUID() };
      const r = await api.post("/book", body, {
        headers: { "Idempotency-Key": pending.current.key },
      });
      pending.current = {};
      show(null);
      await load();
      tell("Saved · " + r.target);
    } catch (e) {
      tell(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function logout(done = false) {
    try {
      if (!done) await api.post("/auth/logout", {});
    } finally {
      sessionStorage.clear();
      window.location.href = "/";
    }
  }
  const toast = (msg || busy) && (
    <div className="toast" onClick={() => tell("")}>
      {busy ? "Saving…" : msg}
    </div>
  );
  if (!db)
    return sessionStorage.token ? (
      <main className="center">
        {msg || "Opening books…"}
        {msg && <button onClick={() => load(true)}>Retry</button>}
      </main>
    ) : (
      <Auth
        enter={() => {
          navigate("/");
          load(true);
        }}
      />
    );
  const p = db.profile,
    settings = <Settings key={db.revision} {...{ db, save, logout }} />;
  if (!p.year)
    return (
      <main className="setup">
        <Brand />
        {settings}
        {toast}
      </main>
    );
  const { tables, register, stock, ledger } = book;
  function edit(kind, source, prefill) {
    show({ kind, source, prefill });
  }
  function open(r) {
    if (r._voucher) show({ voucher: r._voucher });
    else if (r._master) show({ detail: r._master });
    else if (r.Account) {
      show({ account: r.Account });
    }
  }
  const totalsByParty = new Map(
    tables[page === "Customers" ? "Receivables" : "Payables"].map((r) => [
      r._master._id,
      r.Balance,
    ]),
  );
  const masterRows = db.masters
    .filter((m) => m.kind === page)
    .map((m) => {
      const d = m.data;
      return {
        Name: d.name,
        Code: m.code,
        ...(page === "Products"
          ? {
              SKU: d.sku,
              Category: d.category,
              Brand: d.brand,
              Units: d.service || d.untracked ? "—" : stock[m._id]?.qty || 0,
              Price: money(d.price),
              Cost: money(d.cost),
            }
          : masters.slice(0, 2).includes(page)
            ? {
                Phone: d.phone,
                GSTIN: d.gstin,
                Balance: totalsByParty.get(m._id),
              }
            : {}),
        Status: d.inactive ? "Archived" : "Active",
        _master: m,
      };
    });
  const rows = masters.includes(page)
    ? masterRows
    : types.includes(page)
      ? register.filter(
          (r) => r.Type === page || (page === "Sales" && r.Type === "Draft"),
        )
      : page === "Corrections"
        ? register.filter((r) => ["Reversal", "Allocation"].includes(r.Type))
        : page === "Audit log"
          ? db.audit.map((a) => ({
              Time: a.createdAt,
              Action: a.action,
              Target: a.target,
            }))
          : tables[page];
  const create = types.includes(page) || masters.includes(page);
  const detail = modal?.detail;
  const history = detail && ledger.filter((j) => j._party === detail._id);
  function preset(type) {
    const date = today(),
      now = new Date(date),
      month = now.getUTCMonth(),
      y = fy(date);
    if (type === "FY") {
      choose(year);
      return;
    }
    select(y);
    end(date);
    if (type === "Today") start(date);
    if (type === "Week") {
      now.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
      start(now.toISOString().slice(0, 10));
    }
    if (type === "Month") start(date.slice(0, 8) + "01");
    if (type === "Quarter")
      start(
        date.slice(0, 5) +
          String(1 + 3 * Math.floor(month / 3)).padStart(2, "0") +
          "-01",
      );
  }
  const found = query
    ? [
        ...db.masters
          .filter((m) =>
            [m.data.name, m.code, m.data.phone, m.data.sku]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((m) => ({ name: m.kind + " · " + m.data.name, _master: m })),
        ...db.vouchers
          .filter((v) =>
            [v.number, v.data.reference, v.data.contact?.name]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
          )
          .map((v) => ({ name: v.number + " · " + v.kind, _voucher: v })),
      ].slice(0, 15)
    : [];
  return (
    <DateStyle.Provider value={p.dateFormat}>
      <div className={collapsed ? "app mini" : "app"}>
        <aside>
          <Brand />
          <div className="company">{p.name}</div>
          <nav>
            {Object.entries(groups).map(([g, items], i) => (
              <section key={g}>
                <small>{g}</small>
                {items.map((k) => (
                  <Link
                    className={page === k ? "active" : ""}
                    key={k}
                    to={href(k)}
                    title={k}
                  >
                    {React.createElement(icons[i])}
                    <span>{k}</span>
                  </Link>
                ))}
              </section>
            ))}
          </nav>
          <footer>
            <button onClick={() => show({ accountMenu: true })}>
              {db.user}
            </button>
            <i />
            <button title="Log out" onClick={() => logout()}>
              <LogOut />
            </button>
          </footer>
        </aside>
        <main>
          <div className="top">
            <button
              aria-label="Collapse menu"
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeft />
            </button>
            <span>{group}</span>
            <ChevronRight />
            {page}
            <i />
            <div className="picker">
              <input
                placeholder="Search LedBook…"
                value={q}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") search("");
                  if (e.key === "Enter" && found.length) {
                    open(found[0]);
                    search("");
                  }
                }}
              />
              {q && (
                <section>
                  {found.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        open(r);
                        search("");
                      }}
                    >
                      {r.name}
                    </button>
                  ))}
                  {!found.length && "No matches"}
                </section>
              )}
            </div>
            <select value={year} onChange={(e) => choose(e.target.value)}>
              {Array.from({ length: 20 }, (_, i) => fy(today()) - i).map(
                (y) => (
                  <option key={y} value={y}>
                    FY {y}–{String(y + 1).slice(-2)}
                  </option>
                ),
              )}
            </select>
            <button className="primary" onClick={() => show({ quick: true })}>
              <Plus />
              New
            </button>
            <button onClick={() => show({ accountMenu: true })}>
              {db.user.slice(0, 1)}
            </button>
          </div>
          <div className="content">
            <header>
              <h1>{page}</h1>
              <i />
              {page === "Products" && (
                <label className="button">
                  <Upload />
                  Import
                  <input
                    hidden
                    type="file"
                    accept=".csv,.xlsx"
                    onChange={(e) => {
                      importProducts(e.target.files[0], save);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
              {create && (
                <button className="primary" onClick={() => edit(page)}>
                  <Plus />
                  New {page.toLowerCase()}
                </button>
              )}
            </header>
            {!["Settings", "Audit log", "Reports"].includes(page) && (
              <div className="range">
                <span>{p.name}</span>
                <span className="paper">
                  {from} – {to}
                </span>
                <i />
                {["Today", "Week", "Month", "Quarter", "FY"].map((k) => (
                  <button key={k} onClick={() => preset(k)}>
                    {k}
                  </button>
                ))}
                <input
                  type="date"
                  value={from}
                  onChange={(e) => start(e.target.value)}
                />
                –
                <input
                  type="date"
                  value={to}
                  onChange={(e) => end(e.target.value)}
                />
              </div>
            )}
            {(group === "Taxation" || page === "HSN summary") && (
              <p>
                Preparation and reconciliation only. Verify independently before
                filing. Amounts exclude invoice rounding.
              </p>
            )}
            {page === "Dashboard" ? (
              <Dashboard {...{ book, edit, open }} />
            ) : page === "Settings" ? (
              settings
            ) : page === "Reports" ? (
              <article className="reports">
                {[...types, "Corrections", ...Object.keys(tables)].map((k) => (
                  <Link key={k} to={href(k)}>
                    {k}
                    <ArrowUpRight />
                  </Link>
                ))}
              </article>
            ) : (
              <Table
                key={page}
                rows={rows || []}
                onRow={
                  rows?.some((r) => r._voucher || r._master || r.Account)
                    ? open
                    : null
                }
              />
            )}
          </div>
        </main>
        {modal && (
          <Dialog
            wide={
              !!modal.voucher || !!modal.detail || types.includes(modal.kind)
            }
            title={
              modal.voucher?.number ||
              detail?.data.name ||
              modal.kind ||
              modal.account ||
              (modal.quick ? "Quick entry" : db.user)
            }
            close={() => show(null)}
          >
            {modal.accountMenu ? (
              <>
                <p>{db.email}</p>
                <Link to="/Settings" onClick={() => show(null)}>
                  Business & account settings
                </Link>
                <footer>
                  <button onClick={() => logout()}>Sign out</button>
                </footer>
              </>
            ) : modal.quick ? (
              <div className="reports">
                {[...types, ...masters].map((k) => (
                  <button key={k} onClick={() => edit(k)}>
                    {k}
                  </button>
                ))}
              </div>
            ) : modal.account ? (
              <Table
                title={modal.account}
                rows={tables.Ledgers.filter((j) => j.Account === modal.account)}
                onRow={open}
              />
            ) : modal.voucher ? (
              <Document
                voucher={modal.voucher}
                db={db}
                book={actual}
                edit={edit}
                save={save}
              />
            ) : detail ? (
              <>
                <div className="summary">
                  {Object.entries(detail.data)
                    .filter(([k, v]) => v && typeof v !== "boolean")
                    .map(([k, v]) => (
                      <span key={k}>
                        {k}
                        <b>{String(v)}</b>
                      </span>
                    ))}
                </div>
                <footer>
                  <button
                    onClick={() => show({ kind: detail.kind, record: detail })}
                  >
                    Edit / archive
                  </button>
                </footer>
                {detail.kind === "Products" ? (
                  <>
                    <Table
                      title="Product movements"
                      rows={tables["Stock Movements"].filter(
                        (r) => r._id === detail._id,
                      )}
                      onRow={open}
                    />
                    <Table
                      title="Transactions"
                      rows={book.lines.filter((r) => r._id === detail._id)}
                      onRow={open}
                    />
                  </>
                ) : (
                  masters.slice(0, 2).includes(detail.kind) && (
                    <Table
                      title={
                        "Statement through " +
                        to +
                        " · Net Dr (Cr) " +
                        rupee(sum(history, "Debit") - sum(history, "Credit"))
                      }
                      rows={history}
                      onRow={open}
                    />
                  )
                )}
              </>
            ) : masters.includes(modal.kind) ? (
              <MasterForm {...modal} db={db} save={save} />
            ) : (
              <Transaction {...modal} db={db} save={save} />
            )}
          </Dialog>
        )}
        {toast}
      </div>
    </DateStyle.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
