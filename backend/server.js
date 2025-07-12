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
function clean(data, depth = 0) {
  check(depth < 6, "Too deeply nested");
  for (const [key, v] of Object.entries(data)) {
    check(
      !/[.$]/.test(key) &&
        !["prototype", "__proto__", "constructor"].includes(key),
      "Invalid key",
    );
    if (v && typeof v === "object") clean(v, depth + 1);
    else
      check(
        typeof v === "boolean" ||
          typeof v === "number" ||
          (typeof v === "string" &&
            v.length <= (key === "logo" ? 180000 : 3000)),
        "Invalid field or field too long",
      );
  }
}
app.post("/api/book", async (req, res) => {
  const owner = req.user.id,
    { kind, data, id } = req.body,
    key = req.get("Idempotency-Key");
  check(
    typeof kind === "string" &&
      typeof data === "object" &&
      data &&
      /^[a-zA-Z0-9-]{12,80}$/.test(key || ""),
    "Invalid request or missing operation key",
  );
  if (kind !== "Restore") {
    clean(req.body);
    check(kind !== "Opening funds", "Use setup to enter initial funds");
    const flat = (obj) =>
      obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      Object.values(obj).every((v) =>
        ["string", "number", "boolean"].includes(typeof v),
      );
    if (kind === "Import")
      check(Array.isArray(data) && data.every(flat), "Invalid import");
    else if (
      [
        "Settings",
        "Customers",
        "Suppliers",
        "Products",
        "Categories",
        "Units",
      ].includes(kind)
    )
      check(flat(data), "Invalid profile");
    else {
      const { items, allocations, ...rest } = data;
      check(
        flat(rest) &&
          (!items || (Array.isArray(items) && items.every(flat))) &&
          (!allocations || flat(allocations)),
        "Invalid voucher",
      );
    }
  }
  const result = await mongoose.connection.transaction(async () => {
    // A write lock per business serializes stock checks, allocations and counters.
    const business = await Business.findOneAndUpdate(
      { owner },
      { $inc: { revision: 1 } },
      { new: true },
    );
    const previous = await Audit.findOne({ owner, key });
    if (previous) return previous.target;
    let target = kind;
    if (kind === "Settings") {
      validateParty(data);
      check(
        /^20\d\d$/.test(data.year) &&
          +data.year <= fy(today()) &&
          (!business.profile.year || data.year >= business.profile.year),
        "Cannot reopen a closed year",
      );
      check(
        /^[A-Z]{1,6}$/.test(data.prefix) &&
          ![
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
            "AL",
          ].includes(data.prefix),
        "Use a distinct uppercase invoice prefix",
      );
      check(
        data.gst === "Unregistered" ||
          (data.gst === "Registered" && data.gstin),
        "Registered businesses need GSTIN",
      );
      check(
        !data.logo ||
          /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data.logo),
        "Use a small PNG or JPEG",
      );
      check(money(data.rate) <= 10000, "Check default rate");
      if (!business.profile.year)
        await writeBook(
          owner,
          data,
          { kind: "Opening funds", data },
          req.user.name,
        );
      else
        check(
          money(data.openCash) === money(business.profile.openCash) &&
            money(data.openBank) === money(business.profile.openBank),
          "Opening funds locked",
        );
      business.profile = data;
      await business.save();
      if (data.ownerName?.trim())
        await User.updateOne({ _id: owner }, { name: data.ownerName });
    } else if (kind === "Restore") {
      const { payload, signature: s } = data;
      check(
        payload &&
          signature(payload) === s &&
          !business.profile.year &&
          !(await Voucher.exists({ owner })),
        "Use an intact backup and a new, unconfigured business on this server",
      );
      const ids = new Map();
      for (const m of payload.masters)
        ids.set(m._id, String(new mongoose.Types.ObjectId()));
      function remap(obj) {
        if (typeof obj === "string") return ids.get(obj) || obj;
        if (Array.isArray(obj)) return obj.map(remap);
        if (obj && typeof obj === "object")
          return Object.fromEntries(
            Object.entries(obj).map(([k, v]) => [k, remap(v)]),
          );
        return obj;
      }
      for (const [model, rows] of [
        [Master, payload.masters],
        [Voucher, payload.vouchers],
        [Audit, payload.audit],
        [Counter, payload.counters],
      ])
        if (rows.length)
          await model.insertMany(
            rows.map((r) => ({
              ...remap(r),
              owner,
              _id: ids.get(r._id) || new mongoose.Types.ObjectId(),
            })),
          );
      business.profile = payload.profile;
      await business.save();
    } else {
      check(business.profile.year, "Complete setup first");
      if (kind === "Import") {
        check(
          Array.isArray(data) && data.length > 0 && data.length <= 200,
          "Import 1–200 rows",
        );
        for (const row of data)
          await writeBook(
            owner,
            business.profile,
            { kind: "Products", data: row },
            req.user.name,
          );
      } else
        target = await writeBook(
          owner,
          business.profile,
          req.body,
          req.user.name,
        );
    }
    await Audit.create({ owner, key, action: kind, target });
    return target;
  });
  res.json({ target: result });
});
const dist = fileURLToPath(new URL("../frontend/dist", import.meta.url));
app.use(express.static(dist));
app.get("/{*rest}", (req, res) => res.sendFile(dist + "/index.html"));
app.use((err, req, res, next) => {
  const status = err.code === 11000 ? 409 : err.status || 400;
  console.error(JSON.stringify({ error: err.name, status, code: err.code }));
  res
    .status(status)
    .json({
      error:
        status === 409
          ? "Duplicate code or reference"
          : err.status === 400 && !err.type
            ? err.message
            : "Operation failed. Check fields and MongoDB replica set.",
    });
});
export async function connect(uri = env.MONGO_URI, options) {
  if (
    !uri ||
    !(env.JWT_SECRET?.length >= 32) ||
    ["MAX_SALES", "MAX_CUSTOMERS"].some((k) => env[k] && !/^\d+$/.test(env[k]))
  )
    throw Error("Run npm run setup and check backend/.env");
  await mongoose.connect(uri, options);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await connect();
  const port = Number(env.PORT || 4100);
  app.listen(port, "127.0.0.1", () =>
    console.log("LedBook http://127.0.0.1:" + port),
  );
}
