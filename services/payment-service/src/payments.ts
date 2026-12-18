import { db, env, HttpError } from "./http";
import { z } from "zod";
export async function charge(body: unknown) {
  const { simulateFailure, ...data } = z
    .object({
      orderId: z.string().min(1),
      amountInPaise: z.int().positive(),
      simulateFailure: z.boolean().default(false),
    })
    .parse(body);
  if (simulateFailure && env.NODE_ENV !== "development")
    throw new HttpError(400, "Simulation disabled");
  const payment = await db.payment.create({ data });
  return db.payment.update({
    where: { id: payment.id },
    data: simulateFailure
      ? { status: "FAILED" }
      : { status: "COMPLETED", completedAt: new Date() },
  });
}
export async function refund(id: string) {
  const result = await db.payment.updateMany({
    where: { id, status: "COMPLETED" },
    data: { status: "REFUNDED", refundedAt: new Date() },
  });
  if (!result.count) throw new HttpError(409, "Payment is not refundable");
  return db.payment.findUniqueOrThrow({ where: { id } });
}
