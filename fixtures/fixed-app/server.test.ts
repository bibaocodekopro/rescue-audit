import test from "node:test";
import assert from "node:assert/strict";
import { applyDiscount, getOrdersForUser, enrichOrders, type Db } from "./server.js";

test("applyDiscount validates and applies percentage", () => {
  assert.equal(applyDiscount(1000, 10), 900);
  assert.throws(() => applyDiscount(1000, -5));
  assert.throws(() => applyDiscount(1000, 200));
});

test("getOrdersForUser uses a parameterised query", async () => {
  const calls: { sql: string; params?: unknown[] }[] = [];
  const db: Db = {
    query: async <T,>(sql: string, params?: unknown[]) => {
      calls.push({ sql, params });
      return [{ id: 1, userId: "u1", total: 100, status: "new", createdAt: "2026-01-01", note: null }] as T[];
    },
  };
  const rows = await getOrdersForUser(db, "u1");
  assert.equal(rows.length, 1);
  assert.equal(calls[0].params?.[0], "u1");
  assert.ok(!calls[0].sql.includes("u1"), "user id must not be interpolated into SQL");
});

test("enrichOrders batches shipments in one query (no N+1)", async () => {
  let queries = 0;
  const db: Db = {
    query: async <T,>() => {
      queries++;
      return [{ orderId: 1, tracking: "GHN1" }] as T[];
    },
  };
  const res = await enrichOrders(
    db,
    [
      { id: 1, userId: "u1", total: 100, status: "new", createdAt: "", note: null },
      { id: 2, userId: "u1", total: 200, status: "new", createdAt: "", note: null },
    ]
  );
  assert.equal(queries, 1);
  assert.equal(res[0].shipment?.tracking, "GHN1");
  assert.equal(res[1].shipment, null);
});
