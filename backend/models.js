import mongoose from "mongoose";
const { Schema, model } = mongoose;
const tenant = { type: Schema.Types.ObjectId, required: true, index: true };
const define = (name, fields, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true, versionKey: false });
  for (const [key, options] of indexes) schema.index(key, options);
  return model(name, schema);
};
export const User = define("User", {
  email: { type: String, unique: true },
  name: String,
  password: String,
  version: { type: Number, default: 0 },
  reset: String,
  expires: Date,
});
export const Business = define("Business", {
  owner: { ...tenant, unique: true },
  profile: Object,
  revision: { type: Number, default: 0 },
});
export const Master = define(
  "Master",
  { owner: tenant, kind: String, code: String, data: Object },
  [[{ owner: 1, kind: 1, code: 1 }, { unique: true }]],
);
export const Voucher = define(
  "Voucher",
  {
    owner: tenant,
    kind: String,
    date: String,
    number: String,
    data: Object,
    journal: [Object],
    moves: [Object],
    party: String,
    total: Number,
    serial: Number,
  },
  [
    [{ owner: 1, number: 1 }, { unique: true }],
    [{ owner: 1, date: 1 }],
    [{ owner: 1, serial: 1 }, { unique: true }],
  ],
);
export const Audit = define(
  "Audit",
  { owner: tenant, key: String, action: String, target: String },
  [[{ owner: 1, key: 1 }, { unique: true }]],
);
export const Counter = define(
  "Counter",
  { owner: tenant, series: String, value: Number },
  [[{ owner: 1, series: 1 }, { unique: true }]],
);
