import test from "node:test";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:8080/api";
async function api(path, body, method = body ? "POST" : "GET", expected) {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (expected) {
    assert.equal(res.status, expected, path + " " + text);
    return;
  }
  assert.ok(res.ok, path + " " + res.status + " " + text);
  return JSON.parse(text);
}
const patch = (path, data, code) => api(path, data, "PATCH", code);
const shop = "/restaurants/01-pizza";
const cart = {
  customerId: "integration",
  restaurantId: "01-pizza",
  deliveryAddress: "12 Demo Road",
  items: [
    { menuItemId: "01-pizza-0", quantity: 2, priceInPaise: 1 },
    { menuItemId: "01-pizza-1", quantity: 1 },
  ],
};
const create = () => api("/orders", cart);
const tickets = () => api(shop + "/orders");
const read = (id) => api("/orders/" + id);
async function paid() {
  const { id } = await create();
  const order = await api("/orders/" + id + "/pay", {});
  assert.equal(order.status, "PAYMENT_COMPLETED");
  const ticket = (await tickets()).find((t) => t.orderId === id);
  assert.ok(ticket);
  return {
    id,
    kitchen: (status, code) =>
      patch("/restaurant-orders/" + ticket.id + "/status", { status }, code),
  };
}
test("gateway hides internal endpoints", async () => {
  await api("/internal/payments", {}, "POST", 404);
});
test("stored prices determine total and snapshots", async () => {
  const menu = await api(shop + "/menu");
  const order = await create();
  const price = (i) =>
    menu.find((m) => m.id === cart.items[i].menuItemId).priceInPaise;
  assert.equal(order.totalAmountInPaise, price(0) * 2 + price(1));
  assert.equal(
    order.items.find((i) => i.menuItemId === cart.items[0].menuItemId)
      .priceInPaise,
    price(0),
  );
  assert.equal(
    (await api("/orders/" + order.id + "/cancel", {})).status,
    "CANCELLED",
  );
});
test("unavailable food and closed restaurants block checkout", async () => {
  const path = "/menu-items/01-pizza-0";
  const { isOpen } = await api(shop);
  const { isAvailable } = (await api(shop + "/menu")).find(
    (item) => item.id === "01-pizza-0",
  );
  try {
    await patch(path, { isAvailable: false });
    await api("/orders", cart, "POST", 409);
    await patch(path, { isAvailable: true });
    await patch(shop + "/status", { isOpen: false });
    await api("/orders", cart, "POST", 409);
  } finally {
    await patch(path, { isAvailable });
    await patch(shop + "/status", { isOpen });
  }
});
test("failed payment never reaches kitchen", async () => {
  const { id } = await create();
  const order = await api("/orders/" + id + "/pay", { simulateFailure: true });
  assert.equal(order.status, "PAYMENT_FAILED");
  assert.equal((await api("/payments/order/" + id)).status, "FAILED");
  assert.ok(!(await tickets()).some((t) => t.orderId === id));
});
test("paid order rejects skipped transitions and duplicate payment, rejection refunds", async () => {
  const { id, kitchen } = await paid();
  await api("/orders/" + id + "/pay", {}, "POST", 409);
  await kitchen("READY_FOR_PICKUP", 409);
  await kitchen("REJECTED");
  assert.equal((await read(id)).status, "CANCELLED");
  const payment = await api("/payments/order/" + id);
  assert.equal(payment.status, "REFUNDED");
  assert.ok(payment.refundedAt && payment.completedAt);
});
test("paid customer cancellation refunds and closes ticket", async () => {
  const { id } = await paid();
  await api("/orders/" + id + "/cancel", {});
  assert.equal((await api("/payments/order/" + id)).status, "REFUNDED");
  assert.equal(
    (await tickets()).find((t) => t.orderId === id).status,
    "CANCELLED",
  );
});
async function deliver(noRiders) {
  const { id, kitchen } = await paid();
  await kitchen("ACCEPTED");
  await api("/orders/" + id + "/cancel", {}, "POST", 409);
  await kitchen("PREPARING");
  const available = (await api("/riders")).filter((r) => r.isAvailable);
  assert.ok(available.length);
  const setAvailable = (r, isAvailable) =>
    patch("/riders/" + r.id + "/availability", { isAvailable });
  if (noRiders) {
    try {
      for (const r of available) await setAvailable(r, false);
      await kitchen("READY_FOR_PICKUP");
      assert.equal((await read(id)).status, "READY_FOR_PICKUP");
      await api("/orders/" + id + "/assign", {}, "POST", 409);
    } finally {
      for (const r of available) await setAvailable(r, true);
    }
    await api("/orders/" + id + "/assign", {});
  } else await kitchen("READY_FOR_PICKUP");
  const order = await read(id);
  assert.equal(order.status, "RIDER_ASSIGNED");
  const url = "/deliveries/" + order.deliveryId;
  const delivery = await api(url);
  const rider = async () =>
    (await api("/riders")).find((r) => r.id === delivery.riderId);
  assert.equal((await rider()).isAvailable, false);
  await patch(url + "/status", { status: "DELIVERED" }, 409);
  await patch(url + "/status", { status: "PICKED_UP" });
  assert.equal((await read(id)).status, "OUT_FOR_DELIVERY");
  await patch(url + "/status", { status: "DELIVERED" });
  assert.equal((await read(id)).status, "DELIVERED");
  assert.equal((await rider()).isAvailable, true);
}
test("assignment, pickup, delivery and rider release", () => deliver(false));
test("no riders leaves food ready until manual assignment", () =>
  deliver(true));
test("invalid quantities and mixed menus are rejected", async () => {
  await api(
    "/orders",
    { ...cart, items: [{ menuItemId: "01-pizza-0", quantity: 0 }] },
    "POST",
    400,
  );
  await api(
    "/orders",
    { ...cart, items: [{ menuItemId: "02-indian-0", quantity: 1 }] },
    "POST",
    409,
  );
});
test("rider location range and persistence", async () => {
  const [rider] = await api("/riders");
  const path = "/riders/" + rider.id + "/location";
  await patch(path, { latitude: 92, longitude: 0 }, 400);
  try {
    await patch(path, { latitude: 13, longitude: 77 });
    assert.equal((await api("/riders"))[0].latitude, 13);
  } finally {
    await patch(path, { latitude: rider.latitude, longitude: rider.longitude });
  }
});
