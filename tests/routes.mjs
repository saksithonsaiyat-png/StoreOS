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
try {
  for (let route of "dashboard pos products inventory suppliers orders customers restaurant restaurant/tables restaurant/kitchen finance employees promotions analytics ai-assistant settings store store/products store/cart store/checkout store/orders store/profile login forgot-password reset-password setup".split(
    " ",
  )) {
    await p.goto("/" + route);
    await p.waitForSelector("h1", { timeout: 15000 });
    await p.evaluate(() => document.fonts.ready);
    for (let width of [360, 430, 768, 1024, 1440, 1920]) {
      await p.setViewportSize({ width, height: 900 });
      await p.waitForTimeout(route === "dashboard" ? 400 : 60);
      let extent = await p.evaluate(() => document.documentElement.scrollWidth);
      if (extent > width + 1) errors.push([route, width, extent]);
      if (route === "dashboard" && [360, 1440].includes(width))
        await p.screenshot({ path: "/tmp/screen" + width + ".png" });
    }
    console.log(route);
  }
  await p.goto("/dashboard");
  await p.getByLabel("ธีม").click();
  await p.reload();
  await p.waitForSelector(".dark");
  await p.setViewportSize({ width: 360, height: 800 });
  await p.getByLabel("เปิดเมนู").click();
  await p.waitForSelector("aside.open");
} finally {
  console.log(errors);
  await browser.close();
}
assert.equal(errors.length, 0);
