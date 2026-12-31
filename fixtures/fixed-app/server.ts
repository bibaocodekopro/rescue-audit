// The same feature after a rescue sprint: typed boundaries, no silent
// fallbacks, parameterised queries, no N+1, errors surfaced, tests pinned.
import express from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";

export type OrderRow = {
  id: number;
  userId: string;
  total: number;
  status: string;
  createdAt: string;
  note: string | null;
};

export type ProductRow = { id: number; name: string; price: number; image: string };

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class ApiError extends Error {
  constructor(message: string, readonly status = 500) {
    super(message);
  }
}

const OrderSchema = z.object({
  id: z.number(),
  total: z.number().nonnegative(),
  pct: z.number().min(0).max(100),
});

/** Parameterised: never interpolate ids into SQL. */
export async function getOrdersForUser(db: Db, userId: string): Promise<OrderRow[]> {
  const rows = await db.query<OrderRow>(
    "SELECT id, user_id AS userId, total, status, created_at AS createdAt, note FROM orders WHERE user_id = ?",
    [userId]
  );
  return rows;
}

/** One query instead of three per order (N+1 removed). */
export async function enrichOrders(db: Db, orders: OrderRow[]) {
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const placeholders = ids.map(() => "?").join(",");
  const shipments = await db.query<{ orderId: number; tracking: string }>(
    `SELECT order_id AS orderId, tracking FROM shipments WHERE order_id IN (${placeholders})`,
    ids
  );
  const byOrder = new Map(shipments.map((s) => [s.orderId, s]));
  return orders.map((o) => ({ ...o, shipment: byOrder.get(o.id) ?? null }));
}

export function applyDiscount(total: number, pct: number): number {
  const parsed = OrderSchema.pick({ total: true, pct: true }).parse({ total, pct });
  return parsed.total - (parsed.total * parsed.pct) / 100;
}

export function createApp(db: Db, jwtSecret: string) {
  const app = express();

  app.post("/api/orders", async (req, res) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ ok: false, error: "missing token" });
      return;
    }
    let userId: string;
    try {
      const payload = jwt.verify(header.slice(7), jwtSecret);
      if (typeof payload === "string" || typeof payload.sub !== "string") {
        res.status(401).json({ ok: false, error: "bad token subject" });
        return;
      }
      userId = payload.sub;
    } catch {
      res.status(401).json({ ok: false, error: "invalid token" });
      return;
    }

    try {
      const orders = await getOrdersForUser(db, userId);
      res.json({ ok: true, data: await enrichOrders(db, orders) });
    } catch (err) {
      const message = err instanceof Error ? err.message : "unknown";
      res.status(502).json({ ok: false, error: `orders unavailable: ${message}` });
    }
  });

  app.post("/api/discount", (req, res) => {
    const parsed = OrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: parsed.error.issues.map((i) => i.message) });
      return;
    }
    res.json({ discounted: applyDiscount(parsed.data.total, parsed.data.pct) });
  });

  return app;
}

export default createApp;
