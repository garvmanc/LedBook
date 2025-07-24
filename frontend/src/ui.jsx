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
