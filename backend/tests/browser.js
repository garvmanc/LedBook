import { chromium } from "playwright";
import { app, connect } from "../server.js";
import { seed } from "../scripts/seed.js";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import { once } from "node:events";
await connect(process.env.MONGO_URI, {
  dbName: "ledbook_browser_" + Date.now(),
});
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
const page = await browser.newPage({ viewport: { width: 1400, height: 940 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("dialog", (d) => d.accept());
const button = (name) => page.getByRole("button", { name, exact: true });
try {
  const creds = await seed(url);
  await page.goto(url);
  await page.getByLabel("Email", { exact: true }).fill(creds.email);
  await page.getByLabel("Password", { exact: true }).fill(creds.password);
  await button("Sign in").click();
  await page.getByText("Trading activity").waitFor();
  await page.mouse.move(10, 10);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "dashboard.png" });
  await button("Sales invoice").click();
  await page.getByPlaceholder("Search name or code").first().fill("Awadh");
  await button(
    "Awadh Computers · " +
      (await page.locator(".picker section button").first().innerText()).split(
        " · ",
      )[1],
  ).click();
  const item = page.getByPlaceholder("Search name or code").last();
  await item.fill("SSD");
  await item.press("Enter");
  await page.screenshot({ path: "entry.png" });
  await button("Post sales").click();
  await page.getByText(/Saved · INV/).waitFor();
  await page.locator("tbody tr").first().click();
  await page.locator(".document").waitFor();
  await page.pdf({ path: "invoice.pdf", format: "A4" });
  await button("Record payment").click();
  await button("Post receipts").click();
  await page.getByText(/Saved · REC/).waitFor();
  await page.getByRole("link", { name: "Sales", exact: true }).first().click();
  await page.getByText("Paid", { exact: true }).first().waitFor();
  for (const name of ["Excel", "CSV"]) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      button(name).click(),
    ]);
    assert.equal(await file.failure(), null);
  }
  await button("Log out").click();
  await button("Create account").click();
  const field = (name) => page.getByLabel(name, { exact: true });
  await field("Full name").fill("Local owner");
  await field("Business name").fill("New business");
  await field("Phone").fill("0000000000");
  await field("Email").fill("local@example.test");
  await field("Password · 10+ characters").fill("browser-test-pass");
  await button("Create account").click();
  await field("GST state code").selectOption("09");
  await button("Save business").click();
  await page.getByText("Trading activity").waitFor();
  for (const [kind, label, value] of [
    ["Customers", "Name", "Retail client"],
    ["Suppliers", "Name", "Distributor"],
    ["Products", "Product name", "Router"],
  ]) {
    await page.locator("nav").getByText(kind, { exact: true }).click();
    await button("New " + kind.toLowerCase()).click();
    await field(label).fill(value);
    if (kind === "Products") {
      await field("Opening units").fill("2");
      await field("Purchase price ₹").fill("100");
      await field("Selling price ₹").fill("150");
    }
    await button("Save record").click();
    await page.locator(".scroll").getByText(value, { exact: true }).waitFor();
  }
  await page.locator("nav").getByText("Purchases", { exact: true }).click();
  await button("New purchases").click();
  const pick = async (idx, word) => {
    const input = page.getByPlaceholder("Search name or code").nth(idx);
    await input.fill(word);
    await input.press("Enter");
  };
  await pick(0, "Distributor");
  await pick(1, "Router");
  await field("Supplier invoice no.").fill("TX-1");
  await button("Post purchases").click();
  await page.getByText(/Saved · PUR/).waitFor();
  await page.locator("nav").getByText("Stock Summary", { exact: true }).click();
  await page
    .locator(".scroll")
    .getByText("3", { exact: true })
    .first()
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("Browser passed");
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(-800));
  throw e;
} finally {
  await browser.close();
  server.close();
  if (/^ledbook_browser_\d+$/.test(mongoose.connection.name))
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
