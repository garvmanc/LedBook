import fs from "node:fs";
import { randomBytes } from "node:crypto";
const path = new URL("../.env", import.meta.url);
if (!fs.existsSync(path))
  fs.writeFileSync(
    path,
    fs
      .readFileSync(new URL("../.env.example", import.meta.url), "utf8")
      .replace("JWT_SECRET=", "JWT_SECRET=" + randomBytes(48).toString("hex")),
    { mode: 0o600 },
  );
