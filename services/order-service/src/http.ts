import express, { ErrorRequestHandler } from "express";
import { PrismaClient, Prisma } from "@prisma/client";
import { z } from "zod";

export const env = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535),
    DATABASE_URL: z.url(),
    RESTAURANT_URL: z.url(),
    PAYMENT_URL: z.url(),
    DELIVERY_URL: z.url(),
  })
  .parse(process.env);
export const db = new PrismaClient();
export const app = express();
app.use((req, res, next) => {
  res.on("finish", () => {
    if (req.path !== "/health")
      console.log(req.method, req.path, res.statusCode);
  });
  next();
});
app.use(express.json({ limit: "64kb" }));
app.get("/health", async (req, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
});

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request(url: string, body: unknown, method = "POST") {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
    const result = await response.json();
    if (!response.ok)
      throw new HttpError(
        response.status,
        result.error || "Service request failed",
      );
    return result;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error(error);
    throw new HttpError(
      502,
      "Service unavailable or timed out. Check order status.",
    );
  }
}
const errors: ErrorRequestHandler = (error, req, res, next) => {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    res.status(400).json({ error: issue.path.join(".") + " " + issue.message });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025" || error.code === "P2003") {
      res.status(404).json({ error: "Record not found" });
      return;
    }
    if (error.code === "P2002") {
      res.status(409).json({ error: "Record already exists" });
      return;
    }
  }
  if (
    error.type === "entity.parse.failed" ||
    error.type === "entity.too.large"
  ) {
    res.status(error.status).json({ error: "Invalid JSON or payload size" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Internal service error" });
};
export function listen() {
  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });
  app.use(errors);
  app.listen(env.PORT, () => console.log("order listening on", env.PORT));
}
