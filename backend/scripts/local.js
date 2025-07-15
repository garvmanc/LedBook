import { MongoBinary } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import mongoose from "mongoose";
import { app, connect } from "../server.js";
const dir = join(homedir(), ".ledbook", "data");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const binary = await MongoBinary.getPath({ version: "7.0.24" });
const host = "127.0.0.1:27172";
const args = [
  "--dbpath",
  dir,
  "--bind_ip",
  "127.0.0.1",
  "--port",
  "27172",
  "--replSet",
  "ledbook",
  "--logpath",
  join(dir, "mongo.log"),
  "--logappend",
];
if (process.platform !== "win32") args.push("--nounixsocket");
const mongo = spawn(binary, args, { stdio: "inherit" });
let closing = false;
mongo.on("exit", () => {
  if (!closing) {
    console.error("Local database stopped. Check " + join(dir, "mongo.log"));
    process.exit(1);
  }
});
function stop() {
  closing = true;
  mongo.kill();
  process.exit();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
try {
  const admin = await mongoose
    .createConnection("mongodb://" + host + "/admin?directConnection=true")
    .asPromise();
  try {
    await admin.db.admin().command({ replSetGetStatus: 1 });
  } catch (e) {
    if (e.code !== 94) throw e;
    await admin.db
      .admin()
      .command({
        replSetInitiate: { _id: "ledbook", members: [{ _id: 0, host }] },
      });
  }
  await admin.close();
  await connect("mongodb://" + host + "/ledbook?replicaSet=ledbook");
  const port = Number(process.env.PORT || 4100);
  app.listen(port, "127.0.0.1", (err) => {
    if (err) throw err;
    console.log("LedBook http://127.0.0.1:" + port + " · Data in " + dir);
  });
} catch (e) {
  closing = true;
  mongo.kill();
  throw e;
}
