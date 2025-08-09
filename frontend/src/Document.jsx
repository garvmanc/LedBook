import React from "react";
import { Printer } from "lucide-react";
import { rupee, Table, Field } from "./ui";
import {
  payment,
  invoice,
  note,
  customerSide,
  today,
  sum,
  fy,
} from "../../shared/math";
const small =
  "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(
    " ",
  );
function words(n) {
  if (n < 20) return small[n];
  for (const [factor, name] of [
    [10000000, "Crore"],
    [100000, "Lakh"],
    [1000, "Thousand"],
    [100, "Hundred"],
    [10, ""],
  ]) {
    if (n >= factor)
      return (
        (factor === 10
          ? "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(
              " ",
            )[Math.floor(n / 10)]
          : words(Math.floor(n / factor)) + " " + name) +
        (n % factor ? " " + words(n % factor) : "")
      );
  }
}
