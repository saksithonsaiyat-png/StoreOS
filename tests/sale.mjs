import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const p = await browser.newPage({
  baseURL: process.env.BASE || "http://localhost:3000",
});
let errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 250));
});
p.setDefaultTimeout(120000);
try {
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const db = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("storeos:1")));
  await p.goto("/pos");
  await p.locator(".product").first().click();
  await click("พักบิล");
  await click("บิลที่พัก (1)");
  await p.locator("dialog button").last().click();
  await click("ยืนยันการขาย Demo");
  await p.waitForSelector("dialog");
  assert.equal((await db()).lists.products[0].stock, "89");
  await p.reload();
  await p.waitForSelector("h1");
  assert.equal((await db()).orders[0].total, 1290);
  console.log("POS OK");
  await p.goto("/orders");
  p.on("dialog", (dialog) => dialog.accept());
  await p.getByRole("button", { name: "คืนสินค้า" }).first().click();
  await p.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("storeos:1")).orders[0].status ===
      "คืนสินค้า",
  );
  assert.equal((await db()).lists.products[0].stock, "90");
  await p.goto("/store");
  await p.locator(".product").first().click();
  await click("เพิ่มลงตะกร้า");
  await p.goto("/store/checkout");
  for (let label of ["ชื่อ", "เบอร์โทร", "ที่อยู่จัดส่ง"])
    await p.getByLabel(label + " (ข้อมูลจำลอง)").fill("Demo");
  await click("ยืนยันการขาย Demo");
  await p.waitForURL("**/store/orders?**");
  assert.equal((await db()).orders[0].source, "Online");
  console.log("Return and checkout OK");
} finally {
  console.log(errors.slice(0, 4));
  await browser.close();
}
assert.equal(errors.length, 0);
