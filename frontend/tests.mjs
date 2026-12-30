import { chromium } from "playwright";
import assert from "node:assert/strict";
const baseURL = "http://localhost:5173";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  baseURL,
  viewport: { width: 1366, height: 930 },
});
const page = await ctx.newPage();
ctx.setDefaultTimeout(12000);
const api = ctx.request,
  R = "/api/restaurant/restaurants",
  O = "/api/order/orders",
  P = "/api/payment/payments/order/";
const read = async (url) => {
  const res = await api.get(url);
  assert(res.ok(), url);
  return res.json();
};
const patch = async (url, data) =>
  assert((await api.patch(url, { data })).ok());
const errors = [];
ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
page.on("pageerror", (e) => errors.push(e.message));
const visible = (text) => page.getByText(text).first().waitFor();
const button = (name) =>
  page.getByRole("button", { name, exact: true }).first();
async function layout(width) {
  await page.setViewportSize({ width, height: 930 });
  await page.goto("/");
  await page.locator(".card").first().waitFor();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: "/tmp/ff" + width + ".jpg" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
}
try {
  const shops = await read(R);
  const shop = shops.find((s) => s.is_open);
  const url = R + "/" + shop.id;
  const item = (await read(url + "/menu")).menu.find((x) => x.is_available);
  await layout(1366);
  await layout(390);
  console.log("Discovery desktop and mobile");
  await page.getByText("Demo session", { exact: true }).first().click();
  const customer = "FLOW-TEST-" + Date.now();
  await page.getByLabel("Customer ID").fill(customer);
  await button("Switch customer").click();
  await page.keyboard.press("Escape");
  async function checkout(fail) {
    await page.goto("/");
    await page.locator(".card").filter({ hasText: shop.name }).click();
    await page
      .locator("article")
      .filter({ hasText: item.name })
      .first()
      .getByRole("button", { name: "Add", exact: true })
      .click();
    await page.reload();
    await page.getByText(/View cart/).click();
    await page.getByLabel("Delivery address").fill("Dwarka, New Delhi");
    await button("Confirm order").click();
    await page.waitForURL("**/pay/*");
    const id = page.url().split("/").pop();
    if (fail) {
      await page.getByText("Developer demo controls").click();
      await page.getByLabel("Simulate payment failure").check();
    }
    await page.getByRole("button", { name: /^Pay ₹/ }).click();
    await visible(fail ? "Payment failed" : "Payment successful");
    assert.equal((await read(O + "/" + id)).customer_id, customer);
    return id;
  }
  const kitchen = await ctx.newPage();
  kitchen.on("dialog", (d) => d.accept());
  async function board(id) {
    await kitchen.goto("/restaurant/orders");
    await kitchen
      .getByLabel("Operating restaurant")
      .selectOption(String(shop.id));
    const card = kitchen.locator("article").filter({ hasText: id });
    await card.waitFor();
    return card;
  }
  const id = await checkout(false);
  console.log("Persisted cart, checkout and payment", id);
  const before = await read(P + id);
  for (let i = 0; i < 2; i++) {
    const repeat = await api.post(O + "/" + id + "/pay", {
      data: { payment_method: "UPI", simulate_failure: false },
    });
    assert.equal((await repeat.json()).payment_id, before.id);
  }
  assert.equal((await read(P + id)).id, before.id);
  const card = await board(id);
  for (const name of ["Accept", "Start preparing", "Ready for pickup"])
    await card.getByRole("button", { name, exact: true }).click();
  await visible(/Your food is ready/);
  console.log("Idempotency, restaurant lifecycle and live tracking");
  // Drop only the response after the real Order Service finishes.
  await page.route(
    "**/api/order/orders/*/pay",
    async (route) => {
      const response = await route.fetch();
      assert(response.ok());
      await route.abort("connectionreset");
    },
    { times: 1 },
  );
  const rejected = await checkout(false);
  console.log("Recovered lost payment response");
  await (await board(rejected)).getByText("Reject", { exact: true }).click();
  await visible(/Refunded ₹/);
  assert.equal((await read(P + rejected)).status, "REFUNDED");
  assert.equal((await read(O + "/" + rejected)).status, "CANCELLED");
  console.log("Refund and cancellation", rejected);
  const failed = await checkout(true);
  assert(!(await read(url + "/orders")).some((x) => x.order_id === failed));
  assert.equal((await read(P + failed)).status, "FAILED");
  console.log("Failed payment isolation", failed);
  for (const closed of [false, true]) {
    const path = closed
      ? url + "/status"
      : "/api/restaurant/menu-items/" + item.id + "/availability";
    const field = closed ? "is_open" : "is_available";
    try {
      await patch(path, { [field]: false });
      await page.goto("/restaurants/" + shop.id);
      const add = page
        .locator("article")
        .filter({ hasText: item.name })
        .first()
        .getByRole("button", { name: "Add", exact: true });
      await add.waitFor();
      assert(await add.isDisabled());
      const res = await api.post(O, {
        data: {
          customer_id: customer,
          delivery_address: "Delhi",
          restaurant_id: shop.id,
          items: [{ menu_item_id: item.id, quantity: 1 }],
        },
      });
      assert.equal(res.status(), 409);
    } finally {
      await patch(path, { [field]: true });
    }
  }
  console.log("Availability and closed restaurant guards");
  await page.goto("/admin");
  await page.getByText("Healthy", { exact: true }).nth(2).waitFor();
  await visible("Not implemented");
  await page.goto("/admin/analytics");
  await page.locator(".recharts-surface").first().waitFor();
  await page.goto("/admin/payments?id=" + rejected);
  await visible("REFUNDED");
  await page.route("**/api/restaurant/restaurants", (r) => r.abort());
  await page.goto("/");
  await visible(/service unavailable/);
  assert.equal((await api.get("/api/order/internal/orders")).status(), 404);
  assert.deepEqual(errors, []);
  console.log(
    "Admin health, analytics, payment lookup, network failure and proxy isolation passed",
  );
} catch (e) {
  console.log((await page.locator("body").innerText()).slice(0, 500), errors);
  throw e;
} finally {
  await browser.close();
}
