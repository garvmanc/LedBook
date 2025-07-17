import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { app, connect } from "../server.js";
import { client, profile, year, date } from "../scripts/client.js";
import { sum, line, stockOf, balances } from "../../shared/math.js";
import { reports } from "../../shared/reports.js";
test("inclusive interstate tax and half-up rounding", () => {
  assert.equal(line({ price: 118, tax: 18, qty: 1 }, true, false).igst, 1800);
  assert.equal(
    line({ price: 1.25, tax: 18, qty: 1 }, false, true).taxValue,
    23,
  );
});
