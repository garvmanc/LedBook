import mongoose from "mongoose";
const { Schema, model } = mongoose;
const tenant = { type: Schema.Types.ObjectId, required: true, index: true };
const define = (name, fields, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true, versionKey: false });
  for (const [key, options] of indexes) schema.index(key, options);
  return model(name, schema);
};
