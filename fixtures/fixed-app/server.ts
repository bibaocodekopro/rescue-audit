// The same feature after a rescue sprint: logic extracted & tested (logic.ts),
// typed boundaries, no silent fallbacks, parameterised queries, no N+1,
// errors surfaced as real HTTP statuses.
import express from "express";
import jwt from "jsonwebtoken";
import { applyDiscount, enrichOrders, getOrdersForUser, type Db } from "./logic.js";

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
    const total = Number(req.body?.total);
    const pct = Number(req.body?.pct);
    try {
      res.json({ discounted: applyDiscount(total, pct) });
    } catch (err) {
      const status = typeof (err as { status?: number }).status === "number" ? (err as { status: number }).status : 500;
      res.status(status).json({ ok: false, error: err instanceof Error ? err.message : "unknown" });
    }
  });

  return app;
}

export default createApp;
