import { Status } from "@prisma/client";
import { z } from "zod";
import { db, env, HttpError, request } from "./http";
const idField = z.string().trim().min(1).max(80);
const line = z.object({
  menuItemId: idField,
  quantity: z.int().min(1).max(20),
});
const snapshot = z.object({
  pickupAddress: z.string(),
  items: z
    .array(
      line.extend({
        itemName: z.string(),
        priceInPaise: z.int().positive().max(1000000),
      }),
    )
    .min(1)
    .max(50),
});
const include = { items: true };
export function detail(id: string) {
  return db.order.findUniqueOrThrow({ where: { id }, include });
}
export function history(customerId?: string) {
  return db.order.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include,
  });
}

export async function createOrder(body: unknown) {
  const { customerId, restaurantId, deliveryAddress, items } = z
    .object({
      customerId: idField,
      restaurantId: idField,
      deliveryAddress: z.string().trim().min(5).max(300),
      items: z.array(line).min(1).max(50),
    })
    .parse(body);
  const menu = snapshot.parse(
    await request(env.RESTAURANT_URL + "/internal/menu/validate", {
      restaurantId,
      items,
    }),
  );
  const totalAmountInPaise = menu.items.reduce(
    (sum, i) => sum + i.priceInPaise * i.quantity,
    0,
  );
  return db.order.create({
    data: {
      customerId,
      restaurantId,
      deliveryAddress,
      pickupAddress: menu.pickupAddress,
      totalAmountInPaise,
      items: { create: menu.items },
    },
    include,
  });
}

// Compare and update in one statement so stale callbacks cannot overwrite newer states.
async function transition(
  id: string,
  from: Status,
  status: Status,
  extra: { paymentId?: string; deliveryId?: string } = {},
) {
  const result = await db.order.updateMany({
    where: { id, status: from },
    data: { status, ...extra },
  });
  if (!result.count) throw new HttpError(409, "Order must be " + from);
  return detail(id);
}

export async function pay(id: string, body: unknown) {
  const { simulateFailure } = z
    .object({ simulateFailure: z.boolean().default(false) })
    .parse(body ?? {});
  // Leave this flag set on timeout. A charge may already have succeeded.
  const claim = await db.order.updateMany({
    where: { id, status: "PENDING", paymentStarted: false },
    data: { paymentStarted: true },
  });
  if (!claim.count)
    throw new HttpError(409, "Payment already started or order is not payable");
  const order = await detail(id);
  const payment = await request(env.PAYMENT_URL + "/internal/payments", {
    orderId: id,
    amountInPaise: order.totalAmountInPaise,
    simulateFailure,
  });
  if (payment.status === "FAILED")
    return transition(id, "PENDING", "PAYMENT_FAILED", {
      paymentId: payment.id,
    });
  if (payment.status !== "COMPLETED")
    throw new HttpError(502, "Payment outcome unknown");
  const paid = await transition(id, "PENDING", "PAYMENT_COMPLETED", {
    paymentId: payment.id,
  });
  await request(env.RESTAURANT_URL + "/internal/restaurant-orders", {
    orderId: id,
    restaurantId: paid.restaurantId,
    items: paid.items,
  });
  return paid;
}

async function refund(id: string, customerCancellation: boolean) {
  const order = await transition(id, "PAYMENT_COMPLETED", "REFUND_PENDING");
  if (customerCancellation) {
    try {
      await request(
        env.RESTAURANT_URL + "/internal/restaurant-orders/" + id + "/cancel",
        {},
      );
    } catch (error) {
      // A missing or unreachable kitchen must not prevent a customer refund.
      console.error("Kitchen cancellation needs review", id, error);
    }
  }
  try {
    const payment = await request(
      env.PAYMENT_URL + "/internal/payments/" + order.paymentId + "/refund",
      {},
    );
    if (payment.status === "REFUNDED")
      return transition(id, "REFUND_PENDING", "CANCELLED");
  } catch (error) {
    console.error("Refund pending", id, error);
  }
  return order;
}
export async function cancel(id: string) {
  const order = await detail(id);
  if (order.status === "PAYMENT_COMPLETED") return refund(id, true);
  const result = await db.order.updateMany({
    where: { id, status: "PENDING", paymentStarted: false },
    data: { status: "CANCELLED" },
  });
  if (!result.count) throw new HttpError(409, "Order cannot be cancelled");
  return detail(id);
}

export async function assign(id: string) {
  const order = await detail(id);
  if (order.status !== "READY_FOR_PICKUP")
    throw new HttpError(409, "Food is not ready");
  const delivery = await request(
    env.DELIVERY_URL + "/internal/deliveries/assign",
    {
      orderId: id,
      pickupAddress: order.pickupAddress,
      deliveryAddress: order.deliveryAddress,
    },
  );
  return transition(id, "READY_FOR_PICKUP", "RIDER_ASSIGNED", {
    deliveryId: delivery.id,
  });
}
export async function restaurantUpdate(id: string, body: unknown) {
  const { status } = z
    .object({
      status: z.enum(["ACCEPTED", "REJECTED", "PREPARING", "READY_FOR_PICKUP"]),
    })
    .parse(body);
  if (status === "REJECTED") return refund(id, false);
  if (status === "ACCEPTED")
    return transition(id, "PAYMENT_COMPLETED", "RESTAURANT_ACCEPTED");
  if (status === "PREPARING")
    return transition(id, "RESTAURANT_ACCEPTED", "PREPARING");
  const ready = await transition(id, "PREPARING", "READY_FOR_PICKUP");
  try {
    return await assign(id);
  } catch (error) {
    console.warn("Awaiting allocation", id, error);
    return ready;
  }
}
export async function deliveryUpdate(id: string, body: unknown) {
  const { status, deliveryId } = z
    .object({ status: z.enum(["PICKED_UP", "DELIVERED"]), deliveryId: idField })
    .parse(body);
  if ((await detail(id)).deliveryId !== deliveryId)
    throw new HttpError(409, "Delivery does not match");
  return status === "PICKED_UP"
    ? transition(id, "RIDER_ASSIGNED", "OUT_FOR_DELIVERY")
    : transition(id, "OUT_FOR_DELIVERY", "DELIVERED");
}
