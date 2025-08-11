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
