import { Master, Voucher, Counter } from "../models.js";
import { entry } from "./accounting.js";
import { allocate } from "./payments.js";
import { move } from "./inventory.js";
import {
  stockOf,
  balances,
  check,
  fy,
  validDate,
  today,
  money,
  states,
  invoice,
  note,
  customerSide,
  payment,
  methods,
  expenses,
  types,
  line,
  totals,
} from "../../shared/math.js";
const prefixes = [
  "INV",
  "PUR",
  "REC",
  "PAY",
  "EXP",
  "CN",
  "DN",
  "ADJ",
  "OP",
  "REV",
  "DR",
];
const kinds = [...types, "Opening", "Reversal", "Draft", "Allocation"];
prefixes.push("AL");
export function validateParty(d) {
  check(
    d.name?.trim() && states.includes(d.state),
    "Enter name and two-digit GST state code",
  );
  if (d.gstin)
    check(
      /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(d.gstin) &&
        d.gstin.startsWith(d.state),
      "Check GSTIN and state",
    );
  if (d.pan) check(/^[A-Z]{5}\d{4}[A-Z]$/.test(d.pan), "Invalid PAN");
  if (d.pin) check(/^\d{6}$/.test(d.pin), "Invalid PIN");
}
