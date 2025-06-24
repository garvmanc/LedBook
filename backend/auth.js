import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import { randomBytes, createHash } from "node:crypto";
import mongoose from "mongoose";
import { User, Business } from "./models.js";
import { check } from "../shared/math.js";
const env = process.env;
const hash = (s) => createHash("sha256").update(s).digest("hex");
const password = (s) => {
  check(
    typeof s === "string" && s.length >= 10 && Buffer.byteLength(s) <= 72,
    "Use 10–72 bytes for your password",
  );
  return bcrypt.hash(s, 12);
};
export async function protect(req, res, next) {
  let token;
  try {
    token = jwt.verify(
      (req.headers.authorization || "").slice(7),
      env.JWT_SECRET,
    );
  } catch {
    return res.sendStatus(401);
  }
  req.user = await User.findOne({ _id: token.id, version: token.version });
  if (!req.user) return res.sendStatus(401);
  next();
}
export const auth = Router();
auth.use(rateLimit({ windowMs: 900000, limit: 60 }));
auth.post("/:action", async (req, res, next) => {
  const { action } = req.params;
  if (["logout", "password"].includes(action))
    return protect(req, res, async () => {
      const u = req.user;
      if (action === "password") {
        check(
          await bcrypt.compare(String(req.body.old), u.password),
          "Incorrect password",
        );
        u.password = await password(req.body.password);
        u.reset = undefined;
        u.expires = undefined;
      }
      u.version++;
      await u.save();
      res.json({ ok: true });
    });
  const { name, business, phone, token } = req.body;
  const email = String(req.body.email || "")
    .trim()
    .toLowerCase();
  if (action === "reset") {
    const u = await User.findOneAndUpdate(
      { reset: hash(String(token)), expires: { $gt: new Date() } },
      {
        $set: { password: await password(req.body.password) },
        $unset: { reset: 1, expires: 1 },
        $inc: { version: 1 },
      },
    );
    check(u, "Invalid or expired code");
    return res.json({ ok: true });
  }
  check(/^\S+@\S+\.\S+$/.test(email), "Enter a valid email");
  let user = await User.findOne({ email });
  if (action === "forgot") {
    check(
      env.SMTP_URL && env.MAIL_FROM,
      "Configure SMTP_URL and MAIL_FROM for email recovery",
    );
    if (user) {
      const code = randomBytes(32).toString("hex");
      user.reset = hash(code);
      user.expires = new Date(Date.now() + 900000);
      await user.save();
      await nodemailer
        .createTransport(env.SMTP_URL)
        .sendMail({
          from: env.MAIL_FROM,
          to: { address: email },
          subject: "LedBook password recovery",
          text: "One-time code (15 minutes): " + code,
        });
    }
    return res.json({ ok: true });
  }
  if (action === "register") {
    check(
      !user &&
        [name, business, phone].every((v) => typeof v === "string" && v.trim()),
      "Check all fields or use another email",
    );
    user = new User({
      email,
      name,
      password: await password(req.body.password),
    });
    await mongoose.connection.transaction(async (session) => {
      await user.save({ session });
      await Business.create(
        [
          {
            owner: user._id,
            profile: {
              name: business,
              phone,
              email,
              prefix: "INV",
              theme: "Dark",
              bank: "Bank",
              gst: "Unregistered",
              rate: "18",
            },
          },
        ],
        { session },
      );
    });
  } else
    check(
      action === "login" &&
        user &&
        (await bcrypt.compare(String(req.body.password), user.password)),
      "Incorrect email or password",
    );
  res.json({
    token: jwt.sign({ id: user.id, version: user.version }, env.JWT_SECRET, {
      expiresIn: "8h",
    }),
  });
});
