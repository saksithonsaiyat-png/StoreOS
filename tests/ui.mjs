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
  for (let url of process.argv.slice(2)) {
    await p.goto("/" + url);
    await p.waitForSelector("h1", { timeout: 30000 });
    await p.waitForTimeout(500);
    console.log(url, await p.locator("h1").first().textContent());
    if (!url) await p.screenshot({ path: "/tmp/dashboard.png" });
  }
} finally {
  console.log(errors.slice(0, 4));
  await browser.close();
}
assert.equal(errors.length, 0);
