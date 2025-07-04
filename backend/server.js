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
