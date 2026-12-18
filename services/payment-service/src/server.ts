import { app, db, listen } from "./http";
import { charge, refund } from "./payments";
app.post("/internal/payments", async (req, res) => {
  res.status(201).json(await charge(req.body));
});
app.post("/internal/payments/:id/refund", async (req, res) => {
  res.json(await refund(req.params.id));
});
app.get("/payments/order/:orderId", async (req, res) => {
  res.json(
    await db.payment.findUniqueOrThrow({
      where: { orderId: req.params.orderId },
    }),
  );
});
app.get("/payments/:id", async (req, res) => {
  res.json(
    await db.payment.findUniqueOrThrow({ where: { id: req.params.id } }),
  );
});
listen();
