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
