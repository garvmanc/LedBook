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
