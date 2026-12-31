// Pure logic for the fixed app (no HTTP deps) — what the rescue sprint extracted
// so it can be unit-tested and reused.
export type OrderRow = {
  id: number;
  userId: string;
  total: number;
  status: string;
  createdAt: string;
  note: string | null;
};

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

const PctSchema = {
  valid(pct: number) {
    return Number.isFinite(pct) && pct >= 0 && pct <= 100;
  },
};

/** Parameterised: never interpolate ids into SQL. */
export async function getOrdersForUser(db: Db, userId: string): Promise<OrderRow[]> {
  return db.query<OrderRow>(
    "SELECT id, user_id AS userId, total, status, created_at AS createdAt, note FROM orders WHERE user_id = ?",
    [userId]
  );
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
  if (!Number.isFinite(total) || total < 0) throw new ApiError("total must be >= 0", 400);
  if (!PctSchema.valid(pct)) throw new ApiError("pct must be between 0 and 100", 400);
  return total - (total * pct) / 100;
}

/** Groups rows by a key — used to keep the dashboard payload flat. */
export function indexBy<T>(rows: T[], key: (row: T) => string | number): Map<string | number, T> {
  const map = new Map<string | number, T>();
  for (const r of rows) map.set(key(r), r);
  return map;
}
