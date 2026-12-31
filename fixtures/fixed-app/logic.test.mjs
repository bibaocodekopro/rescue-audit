import test from "node:test";
import assert from "node:assert/strict";
import { applyDiscount, enrichOrders, getOrdersForUser, indexBy } from "./logic.ts";

const mkDb = (rows) => ({ query: async (sql, params) => { mkDb.calls.push({ sql, params }); return rows; } });
mkDb.calls = [];

test("applyDiscount validates and applies percentage", () => {
  assert.equal(applyDiscount(1000, 10), 900);
  assert.throws(() => applyDiscount(1000, -5));
  assert.throws(() => applyDiscount(1000, 200));
  assert.throws(() => applyDiscount(-1, 10));
});

test("getOrdersForUser passes userId as a bound parameter", async () => {
  mkDb.calls = [];
  const db = mkDb([{ id: 1, userId: "u1", total: 100, status: "new", createdAt: "", note: null }]);
  const rows = await getOrdersForUser(db, "u1");
  assert.equal(rows.length, 1);
  assert.deepEqual(mkDb.calls[0].params, ["u1"]);
  assert.ok(!mkDb.calls[0].sql.includes("u1"), "user id must not be interpolated into SQL");
});

test("enrichOrders batches shipments in one query (no N+1)", async () => {
  mkDb.calls = [];
  const db = mkDb([{ orderId: 1, tracking: "GHN1" }]);
  const res = await enrichOrders(db, [
    { id: 1, userId: "u1", total: 100, status: "new", createdAt: "", note: null },
    { id: 2, userId: "u1", total: 200, status: "new", createdAt: "", note: null },
  ]);
  assert.equal(mkDb.calls.length, 1);
  assert.equal(res[0].shipment.tracking, "GHN1");
  assert.equal(res[1].shipment, null);
});

test("indexBy builds a lookup", () => {
  const m = indexBy([{ id: 1 }, { id: 2 }], (r) => r.id);
  assert.equal(m.get(2).id, 2);
});
