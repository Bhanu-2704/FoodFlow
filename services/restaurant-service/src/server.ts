import { app, db, listen } from "./http";
import { z } from "zod";
import { validateMenu, incoming, progress } from "./kitchen";
const text = z.string().trim().min(1).max(100);
const item = z.object({
  name: text,
  description: z.string().trim().max(300).optional(),
  priceInPaise: z.int().positive().max(1000000),
  category: text,
  isAvailable: z.boolean().optional(),
});
app.get("/restaurants", async (req, res) => {
  res.json(await db.restaurant.findMany({ orderBy: { id: "asc" } }));
});
app.get("/restaurants/:id", async (req, res) => {
  res.json(
    await db.restaurant.findUniqueOrThrow({ where: { id: req.params.id } }),
  );
});
app.get("/restaurants/:id/menu", async (req, res) => {
  const restaurant = await db.restaurant.findUniqueOrThrow({
    where: { id: req.params.id },
    include: { menu: { orderBy: { id: "asc" } } },
  });
  res.json(restaurant.menu);
});
app.post("/restaurants/:id/menu", async (req, res) => {
  res
    .status(201)
    .json(
      await db.menuItem.create({
        data: {
          description: "",
          ...item.parse(req.body),
          restaurantId: req.params.id,
        },
      }),
    );
});
app.patch("/menu-items/:id", async (req, res) => {
  const data = item
    .partial()
    .refine((v) => Object.keys(v).length > 0)
    .parse(req.body);
  res.json(await db.menuItem.update({ where: { id: req.params.id }, data }));
});
app.patch("/restaurants/:id/status", async (req, res) => {
  res.json(
    await db.restaurant.update({
      where: { id: req.params.id },
      data: z.object({ isOpen: z.boolean() }).parse(req.body),
    }),
  );
});
app.get("/restaurants/:id/orders", async (req, res) => {
  res.json(
    await db.restaurantOrder.findMany({
      where: { restaurantId: req.params.id },
      orderBy: { createdAt: "desc" },
    }),
  );
});
app.post("/internal/menu/validate", async (req, res) => {
  res.json(await validateMenu(req.body));
});
app.post("/internal/restaurant-orders", async (req, res) => {
  res
    .status(201)
    .json(await db.restaurantOrder.create({ data: incoming.parse(req.body) }));
});
app.post("/internal/restaurant-orders/:orderId/cancel", async (req, res) => {
  res.json(
    await db.restaurantOrder.update({
      where: { orderId: req.params.orderId, status: "NEW" },
      data: { status: "CANCELLED" },
    }),
  );
});
app.patch("/restaurant-orders/:id/status", async (req, res) => {
  res.json(await progress(req.params.id, req.body));
});
listen();
