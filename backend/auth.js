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
