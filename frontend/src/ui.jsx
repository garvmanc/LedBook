import React, { useState, useEffect } from "react";
import { flushSync } from "react-dom";
import axios from "axios";
import {
  X,
  Search,
  ChevronRight,
  ChevronLeft,
  Printer,
  Download,
} from "lucide-react";
export const DateStyle = React.createContext("YYYY-MM-DD");
export const api = axios.create({ baseURL: "/api" });
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
api.interceptors.response.use(
  (r) => r.data,
  (e) => {
    if (e.response?.status === 401) {
      sessionStorage.clear();
      location.reload();
    }
    throw Error(e.response?.data?.error || e.message);
  },
);
export const rupee = (x) =>
  x == null
    ? "—"
    : (x / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const financial =
  "Sales Purchases Amount Discount Balance Debit Credit Total Value CGST SGST IGST ITC Taxable Due Price Cost".split(
    " ",
  );
export function download(content, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export async function workbook(rows) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  const sheet = book.addWorksheet("LedBook");
  sheet.addRows(rows);
  sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach((c) => (c.width = 22));
  download(await book.xlsx.writeBuffer(), "LedBook.xlsx");
}
export function Field({
  label,
  type = "text",
  value,
  set,
  options,
  disabled,
  required,
  autoFocus,
}) {
  const props = {
    "aria-label": label,
    disabled,
    required,
    autoFocus,
    value: value ?? "",
    onChange: (e) => set(e.target.value),
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...props}>
          <option value="">Select…</option>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : type === "check" ? (
        <input
          type="checkbox"
          disabled={disabled}
          checked={!!value}
          onChange={(e) => set(e.target.checked)}
        />
      ) : type === "area" ? (
        <textarea {...props} />
      ) : (
        <input {...props} type={type} step="any" />
      )}
    </label>
  );
}
export function Fields({ schema, data, patch, locked = [] }) {
  return (
    <div className="fields">
      {Object.entries(schema).map(([key, spec]) => {
        const [label, type = "text"] = Array.isArray(spec) ? spec : [spec];
        return (
          <Field
            key={key}
            label={label}
            type={type}
            options={Array.isArray(type) ? type : null}
            value={data[key]}
            set={(v) => patch({ [key]: v })}
            disabled={locked.includes(key)}
          />
        );
      })}
    </div>
  );
}
export function Picker({ label, items, value, choose }) {
  const display = (m) => (m ? m.data.name + " · " + m.code : "");
  const selected = display(items.find((m) => m._id === value));
  const [q, set] = useState(selected),
    [open, show] = useState(false);
  useEffect(() => set(selected), [selected]);
  const found = open
    ? items
        .filter(
          (m) =>
            !m.data.inactive &&
            (q === selected ||
              [display(m), m.data.sku, m.data.barcode, m.data.phone]
                .join(" ")
                .toLowerCase()
                .includes(q.toLowerCase())),
        )
        .slice(0, 40)
    : [];
  function pick(m) {
    choose(m);
    set(display(m));
    show(false);
  }
  return (
    <div className="picker">
      <label>
        {label}
        <input
          value={q}
          placeholder="Search name or code"
          onFocus={(e) => {
            show(true);
            e.target.select();
          }}
          onBlur={() => {
            show(false);
            set(selected);
          }}
          onChange={(e) => {
            set(e.target.value);
            show(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (found.length) pick(found[0]);
            }
          }}
        />
      </label>
      {open && (
        <section>
          {found.map((m) => (
            <button
              key={m._id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
            >
              {display(m)}
            </button>
          ))}
          {!found.length && "No active matches"}
        </section>
      )}
    </div>
  );
}
export function Dialog({ title, close, children, wide }) {
  useEffect(() => {
    function esc(e) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [close]);
  return (
    <div className="veil">
      <div
        className={"dialog " + (wide ? "wide" : "")}
        role="dialog"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
export function Table({ rows, title, onRow, compact = false, initial = "" }) {
  const [printing, print] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => print(true));
    const after = () => print(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  const style = React.useContext(DateStyle);
  const [query, set] = useState(initial),
    [column, col] = useState(""),
    [sort, order] = useState([]),
    [page, go] = useState(0);
  const keys = Object.keys(rows[0] || {}).filter((k) => !k.startsWith("_"));
  const filtered = rows.filter(
    (r) =>
      !query ||
      (column ? [column] : keys).some((k) =>
        String(r[k] ?? "")
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
  );
  const [k, dir] = sort;
  if (k)
    filtered.sort(
      (a, b) =>
        dir *
        String(a[k] ?? "").localeCompare(String(b[k] ?? ""), "en", {
          numeric: true,
        }),
    );
  const last = Math.max(0, Math.ceil(filtered.length / 25) - 1),
    p = Math.min(last, page);
  const data = () => [
    keys,
    ...filtered.map((r) =>
      keys.map((k) =>
        financial.includes(k) && r[k] != null ? r[k] / 100 : (r[k] ?? ""),
      ),
    ),
  ];
  function csv() {
    download(
      "\ufeff" +
        data()
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  (typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? "'" : "") +
                  String(v).replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      title + ".csv",
    );
  }
  const render = (list) => (
    <table>
      <thead>
        <tr>
          {keys.map((key) => (
            <th
              className={financial.includes(key) ? "num" : ""}
              key={key}
              onClick={() => order([key, key === k ? -dir : 1])}
            >
              {key}
              {key === k ? (dir > 0 ? " ↑" : " ↓") : ""}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.map((r, i) => (
          <tr
            tabIndex={onRow ? 0 : undefined}
            key={i}
            onKeyDown={(e) => e.key === "Enter" && onRow?.(r)}
            onClick={() => onRow?.(r)}
          >
            {keys.map((key) => (
              <td key={key} className={financial.includes(key) ? "num" : ""}>
                {key === "Status" ? (
                  <span className={"status " + r[key]}>{r[key]}</span>
                ) : financial.includes(key) ? (
                  rupee(r[key])
                ) : style === "DD/MM/YYYY" &&
                  ["Date", "Deadline"].includes(key) ? (
                  r[key].split("-").reverse().join("/")
                ) : r[key] || r[key] === 0 ? (
                  r[key]
                ) : (
                  "—"
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <article>
      {title && <h3>{title}</h3>}
      {!compact && (
        <div className="tools">
          <Search />
          <input
            placeholder="Filter records"
            value={query}
            onChange={(e) => {
              set(e.target.value);
              go(0);
            }}
          />
          <select value={column} onChange={(e) => col(e.target.value)}>
            <option value="">All columns</option>
            {keys.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <i />
          {!!rows.length && (
            <>
              <button onClick={csv}>CSV</button>
              <button onClick={() => workbook(data())}>
                <Download />
                Excel
              </button>
              <button onClick={() => window.print()}>
                <Printer />
                PDF
              </button>
            </>
          )}
        </div>
      )}
      <div className="scroll">
        {filtered.length ? (
          render(
            compact
              ? filtered.slice(0, 6)
              : filtered.slice(p * 25, p * 25 + 25),
          )
        ) : (
          <p className="empty">No records in this view</p>
        )}
      </div>
      {!compact && (
        <footer>
          {filtered.length} records
          <i />
          <button disabled={!p} onClick={() => go(p - 1)}>
            <ChevronLeft />
          </button>
          {p + 1} / {last + 1}
          <button disabled={p === last} onClick={() => go(p + 1)}>
            <ChevronRight />
          </button>
        </footer>
      )}
      {!compact && printing && <div className="paper">{render(filtered)}</div>}
    </article>
  );
}
