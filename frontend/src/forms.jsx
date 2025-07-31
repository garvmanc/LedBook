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
