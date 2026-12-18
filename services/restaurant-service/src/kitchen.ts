import { db, env, HttpError, request } from "./http";
import { z } from "zod";
const line = z.object({
  menuItemId: z.string().min(1),
  quantity: z.int().min(1).max(20),
});
const cart = z.object({
  restaurantId: z.string().min(1),
  items: z.array(line).min(1).max(50),
});
export const incoming = cart.extend({
  orderId: z.string().min(1),
  items: z
    .array(
      line.extend({ itemName: z.string(), priceInPaise: z.int().positive() }),
    )
    .min(1),
});
export async function validateMenu(body: unknown) {
  const { restaurantId, items } = cart.parse(body);
  const restaurant = await db.restaurant.findUniqueOrThrow({
    where: { id: restaurantId },
    include: { menu: true },
  });
  if (!restaurant.isOpen) throw new HttpError(409, "Restaurant is closed");
  if (new Set(items.map((i) => i.menuItemId)).size !== items.length)
    throw new HttpError(400, "Duplicate menu item");
  return {
    pickupAddress: restaurant.address,
    items: items.map((line) => {
      const item = restaurant.menu.find((i) => i.id === line.menuItemId);
      if (!item?.isAvailable) throw new HttpError(409, "Menu item unavailable");
      return { ...line, itemName: item.name, priceInPaise: item.priceInPaise };
    }),
  };
}
export async function progress(id: string, body: unknown) {
  const { status } = z
    .object({
      status: z.enum(["ACCEPTED", "REJECTED", "PREPARING", "READY_FOR_PICKUP"]),
    })
    .parse(body);
  const order = await db.restaurantOrder.findUniqueOrThrow({ where: { id } });
  const required = {
    ACCEPTED: "NEW",
    REJECTED: "NEW",
    PREPARING: "ACCEPTED",
    READY_FOR_PICKUP: "PREPARING",
  };
  if (order.status !== required[status])
    throw new HttpError(409, "Invalid kitchen transition");
  const result = await request(
    env.ORDER_URL + "/internal/orders/" + order.orderId + "/restaurant-status",
    { status },
    "PATCH",
  );
  const ticket = await db.restaurantOrder.update({
    where: { id },
    data: { status },
  });
  return { ...ticket, orderStatus: result.status };
}
