import { fy, today } from "../../shared/math.js";
export const date = today(),
  year = String(fy(date));
export const profile = {
  year,
  name: "Demo · Naza Digital Supply",
  phone: "0000000000",
  address: "Naza Market, Lucknow",
  state: "09",
  gst: "Registered",
  gstin: "09ABCDE1234F1Z5",
  prefix: "INV",
  rate: "18",
  openBank: "200000",
  bank: "Current",
  theme: "Dark",
};
export function client(url) {
  let token = "";
  async function call(path, body, key = crypto.randomUUID()) {
    const r = await fetch(url + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw Error(await r.text());
    const data = await r.json();
    if (data.token) token = data.token;
    return data;
  }
  async function post(kind, data, id, key) {
    return (await call("book", { kind, data, id }, key)).target;
  }
  return { call, post };
}
