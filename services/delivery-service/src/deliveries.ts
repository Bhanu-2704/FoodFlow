import { z } from "zod";
import { db, env, HttpError, request } from "./http";
const text = z.string().trim().min(1);
export async function assign(body: unknown) {
  const data = z
    .object({ orderId: text, pickupAddress: text, deliveryAddress: text })
    .parse(body);
  return db.$transaction(async (tx) => {
    const rider = await tx.rider.findFirst({
      where: { isAvailable: true },
      orderBy: { id: "asc" },
    });
    if (!rider)
      throw new HttpError(409, "No riders available. Try again later.");
    const claim = await tx.rider.updateMany({
      where: { id: rider.id, isAvailable: true },
      data: { isAvailable: false },
    });
    if (!claim.count)
      throw new HttpError(409, "Rider just became busy. Try again.");
    return tx.delivery.create({ data: { ...data, riderId: rider.id } });
  });
}
export async function availability(id: string, body: unknown) {
  const data = z.object({ isAvailable: z.boolean() }).parse(body);
  const result = await db.rider.updateMany({
    where: { id, deliveries: { none: { status: { not: "DELIVERED" } } } },
    data,
  });
  if (!result.count) throw new HttpError(409, "Rider missing or on a delivery");
  return db.rider.findUniqueOrThrow({ where: { id } });
}
export async function progress(id: string, body: unknown) {
  const { status } = z
    .object({ status: z.enum(["PICKED_UP", "DELIVERED"]) })
    .parse(body);
  const delivery = await db.delivery.findUniqueOrThrow({ where: { id } });
  const required = status === "PICKED_UP" ? "ASSIGNED" : "PICKED_UP";
  if (delivery.status !== required)
    throw new HttpError(409, "Invalid delivery transition");
  await request(
    env.ORDER_URL + "/internal/orders/" + delivery.orderId + "/delivery-status",
    { deliveryId: id, status },
    "PATCH",
  );
  return db.$transaction(async (tx) => {
    const done = status === "DELIVERED";
    const updated = await tx.delivery.update({
      where: { id, status: required },
      data: { status, deliveredAt: done ? new Date() : null },
    });
    if (done)
      await tx.rider.update({
        where: { id: delivery.riderId },
        data: { isAvailable: true },
      });
    return updated;
  });
}
