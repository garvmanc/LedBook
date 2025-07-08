import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { createHmac } from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { auth, protect } from "./auth.js";
import { User, Business, Master, Voucher, Counter, Audit } from "./models.js";
import { writeBook, validateParty } from "./services/book.js";
import { check, fy, today, money } from "../shared/math.js";
dotenv.config({
  path: fileURLToPath(new URL(".env", import.meta.url)),
  quiet: true,
});
const env = process.env;
mongoose.set("transactionAsyncLocalStorage", true);
export const app = express();
app.use(
  helmet({
    contentSecurityPolicy: { directives: { "script-src": ["'self'"] } },
  }),
  cors({ origin: env.ORIGIN || "http://localhost:5173" }),
  express.json({ limit: "12mb" }),
);
app.use(
  "/api",
  rateLimit({ windowMs: 60000, limit: 300 }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.on("finish", () =>
      console.log(
        JSON.stringify({
          method: req.method,
          status: res.statusCode,
          time: new Date(),
        }),
      ),
    );
    if (req.method === "POST")
      check(req.body && typeof req.body === "object", "JSON body required");
    next();
  },
);
app.use("/api/auth", auth);
app.use("/api", protect);
const list = (owner, model) => model.find({ owner }).lean();
const signature = (payload) =>
  createHmac("sha256", env.JWT_SECRET)
    .update(JSON.stringify(payload))
    .digest("hex");
async function snapshot(owner) {
  const { profile, revision } = await Business.findOne({ owner });
  const masters = await list(owner, Master);
  const vouchers = await list(owner, Voucher).sort({ serial: 1 });
  return { profile, revision, masters, vouchers };
}
app.get("/api/book", async (req, res) => {
  const owner = req.user.id;
  const data = await mongoose.connection.transaction(() => snapshot(owner));
  res.json({
    ...data,
    user: req.user.name,
    email: req.user.email,
    audit: await list(owner, Audit).sort({ _id: -1 }).limit(100),
  });
});
app.get("/api/backup", async (req, res) => {
  const owner = req.user.id;
  const payload = await mongoose.connection.transaction(async () => ({
    ...(await snapshot(owner)),
    counters: await list(owner, Counter),
    audit: await list(owner, Audit),
  }));
  res.json({ payload, signature: signature(payload) });
});
app.get("/api/records", async (req, res) => {
  const { kind, page = 1, from = "", to = "9999" } = req.query;
  check(
    [kind, from, to].every((s) => typeof s === "string") &&
      Number.isInteger(+page) &&
      page > 0,
    "Invalid query",
  );
  res.json(
    await Voucher.find({
      owner: req.user.id,
      kind,
      date: { $gte: from, $lte: to },
    })
      .sort({ serial: -1 })
      .skip((page - 1) * 50)
      .limit(50),
  );
});
