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
