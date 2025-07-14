import { client, profile, date, year } from "./client.js";
import { randomBytes } from "node:crypto";
import dotenv from "dotenv";
dotenv.config({ quiet: true });
export async function seed(url) {
  const { call, post } = client(url);
  const credentials = {
    email: "demo-" + Date.now() + "@example.test",
    password: randomBytes(12).toString("hex"),
  };
  await call("auth/register", {
    ...credentials,
    name: "Demo owner",
    business: profile.name,
    phone: profile.phone,
  });
  await post("Settings", profile);
  const buyers = [],
    vendors = [],
    products = [];
  for (const name of [
    "Awadh Computers",
    "Gomti Office Systems",
    "Hazratganj Retail",
    "Tech Corner",
  ])
    buyers.push(await post("Customers", { name, state: "09", days: "15" }));
  for (const name of ["Delhi Distribution", "NCR Print Supply"])
    vendors.push(await post("Suppliers", { name, state: "07" }));
  for (const [name, category, cost, price] of [
    ["Optical mouse", "Peripherals", 185, 265],
    ["USB keyboard", "Peripherals", 340, 475],
    ["1 TB SSD", "Storage", 4800, 5650],
    ["2 TB hard drive", "Storage", 5400, 6250],
    ["Mono laser printer", "Printing", 10900, 12750],
    ["Black ink cartridge", "Printing", 480, 615],
    ["Laser toner", "Printing", 840, 1090],
    ["Dual band router", "Network", 1240, 1620],
  ])
    products.push({
      id: await post("Products", {
        name,
        category,
        cost,
        price,
        opening: 4,
        low: 5,
        tax: 18,
        unit: "pcs",
      }),
      cost,
      price,
    });
  const days = Math.floor(
    (Date.parse(date) - Date.parse(year + "-04-01")) / 86400000,
  );
  for (let i = 0; i < 6; i++) {
    const when = new Date(
      Date.parse(date) - Math.min(days, (5 - i) * 30) * 86400000,
    )
      .toISOString()
      .slice(0, 10);
    const base = {
      date: when,
      place: "09",
      due: when,
      method: "Bank transfer",
      account: "Bank",
    };
    const buy = await post("Purchases", {
      ...base,
      party: vendors[i % 2],
      supplierInvoice: "DEL-" + i,
      eligible: true,
      items: products.map((p, j) => ({
        id: p.id,
        qty: 2 + ((i + j) % 3),
        price: p.cost,
        tax: 18,
      })),
    });
    await post("Payments", {
      ...base,
      party: vendors[i % 2],
      amount: 42000,
      allocations: { [buy]: 42000 },
    });
    const sale = await post("Sales", {
      ...base,
      party: buyers[i % 4],
      items: products.map((p, j) => ({
        id: p.id,
        qty: j === 0 ? 3 : 1 + ((i + j) % 3),
        price: p.price,
        tax: 18,
      })),
    });
    await post("Receipts", {
      ...base,
      party: buyers[i % 4],
      amount: 25000,
      allocations: { [sale]: 25000 },
    });
    await post("Expenses", {
      ...base,
      vendorState: "09",
      category: "Transportation",
      amount: 800 + i * 100,
      tax: 0,
    });
  }
  return credentials;
}
if (process.argv[1]?.endsWith("seed.js"))
  console.log(
    "Demo only",
    await seed("http://127.0.0.1:" + (process.env.PORT || 4100)),
  );
