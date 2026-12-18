import { app, listen } from "./http";
import * as orders from "./orders";
app.post("/orders", async (req, res) => {
  res.status(201).json(await orders.createOrder(req.body));
});
app.get("/orders", async (req, res) => {
  res.json(await orders.history());
});
app.get("/orders/customer/:customerId", async (req, res) => {
  res.json(await orders.history(req.params.customerId));
});
app.get("/orders/:id", async (req, res) => {
  res.json(await orders.detail(req.params.id));
});
app.post("/orders/:id/pay", async (req, res) => {
  res.json(await orders.pay(req.params.id, req.body));
});
app.post("/orders/:id/cancel", async (req, res) => {
  res.json(await orders.cancel(req.params.id));
});
app.post("/orders/:id/assign", async (req, res) => {
  res.json(await orders.assign(req.params.id));
});
app.patch("/internal/orders/:id/restaurant-status", async (req, res) => {
  res.json(await orders.restaurantUpdate(req.params.id, req.body));
});
app.patch("/internal/orders/:id/delivery-status", async (req, res) => {
  res.json(await orders.deliveryUpdate(req.params.id, req.body));
});
listen();
