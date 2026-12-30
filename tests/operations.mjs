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
p.setDefaultTimeout(40000);
try {
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const db = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("storeos:1")));
  await p.goto("/products");
  await click("เพิ่มรายการ");
  for (const [label, value] of Object.entries({
    ชื่อสินค้า: "สินค้า QA",
    SKU: "QA-1",
    หมวดหมู่: "QA",
    ราคาขาย: "123",
    คงเหลือ: "16",
  }))
    await p.getByLabel(label, { exact: true }).fill(value);
  await p.locator("dialog").getByText("บันทึก", { exact: true }).click();
  await p.waitForSelector("dialog", { state: "detached" });
  assert.equal((await db()).lists.products.at(-1).stock, "16");
  console.log("Product OK");
  await p.goto("/restaurant?q=t0");
  await p.locator(".product").first().click();
  await click("ส่งเข้าครัว");
  await p.waitForSelector("dialog");
  await p.goto("/restaurant/kitchen");
  await p.getByRole("button", { name: "พร้อมเสิร์ฟ" }).click();
  await p.getByRole("button", { name: "เสิร์ฟแล้ว" }).click();
  await p.getByRole("checkbox").first().check();
  await p.getByLabel("หารเท่ากัน (คน)").fill("3");
  await p.getByRole("button", { name: /รับชำระรวม/ }).click();
  assert.equal((await db()).orders[0].status, "สำเร็จ");
  assert.equal((await db()).lists.tables[0].status, "ทำความสะอาด");
  assert.deepEqual((await db()).orders[0].settlement.amounts,[430,430,430]);
  console.log("KDS OK");
  await p.goto("/setup");
  await p.getByLabel("ชื่อร้าน").fill("QA Store");
  for (let i = 0; i < 3; i++) await click("ถัดไป");
  await click("บันทึก");
  await p.waitForURL("**/dashboard");
  assert.equal((await db()).config.shop, "QA Store");
  await p.goto("/login");
  await p.locator("select").selectOption("e2");
  await p.locator("input[type=password]").fill("1234");
  await click("ดำเนินการต่อ");
  await p.waitForURL("**/dashboard");
  assert.equal((await db()).user, "e2");
  await p.goto("/employees");
  await p.getByText(/ไม่มีสิทธิ์/).waitFor();
  console.log("Wizard and role OK");
} finally {
  console.log(errors.slice(0, 4));
  await browser.close();
}
assert.equal(errors.length, 0);
