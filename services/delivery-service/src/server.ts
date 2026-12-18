import { z } from "zod";
import { app, db, listen } from "./http";
import { assign, availability, progress } from "./deliveries";
app.get("/riders", async (req, res) => {
  res.json(await db.rider.findMany({ orderBy: { id: "asc" } }));
});
app.patch("/riders/:id/availability", async (req, res) => {
  res.json(await availability(req.params.id, req.body));
});
app.patch("/riders/:id/location", async (req, res) => {
  const data = z
    .object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .parse(req.body);
  res.json(await db.rider.update({ where: { id: req.params.id }, data }));
});
app.post("/internal/deliveries/assign", async (req, res) => {
  res.status(201).json(await assign(req.body));
});
app.get("/deliveries/rider/:riderId", async (req, res) => {
  res.json(
    await db.delivery.findMany({
      where: { riderId: req.params.riderId },
      orderBy: { createdAt: "desc" },
    }),
  );
});
app.get("/deliveries/:id", async (req, res) => {
  res.json(
    await db.delivery.findUniqueOrThrow({ where: { id: req.params.id } }),
  );
});
app.patch("/deliveries/:id/status", async (req, res) => {
  res.json(await progress(req.params.id, req.body));
});
listen();
