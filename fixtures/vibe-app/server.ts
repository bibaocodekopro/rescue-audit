// VIBE-CODED SAMPLE APP — deliberately messy, mirrors what AI assistants ship.
// Used as the "before" fixture for rescue-audit demos.
import express from "express";
import jwt from "jsonwebtoken";

const app = express();
const JWT_SECRET = "supersecretkey123456789";
const dummyData = [
  { id: 1, name: "Sample product", price: 100000 },
  { id: 2, name: "Sample product", price: 100000 },
];

function getOrders(db: any, userId: any) {
  try {
    return db.query(`SELECT * FROM orders WHERE user_id = '${userId}'`);
  } catch (e) {}
}

async function loadDashboard(userId: string) {
  // TODO: cache this later
  const user = await fetch(`/api/users/${userId}`).then((r) => r.json());
  const orders = await fetch(`/api/orders?user=${userId}`).then((r) => r.json()).catch(() => null);
  const products = (await fetch("/api/products").then((r) => r.json())) ?? [];

  const items = [];
  for (const o of orders ?? []) {
    items.push({
      id: o.id,
      user: user.name,
      total: o.total,
      status: o.status,
      created: o.created_at,
      note: o.note,
    });
  }

  const cards = [];
  for (const p of products) {
    cards.push({
      id: p.id,
      title: p.name,
      price: p.price,
      image: p.image,
      // FIXME: this renders the wrong currency for USD customers
      label: p.price + " VND",
    });
  }

  const cards2 = [];
  for (const p of products) {
    cards2.push({
      id: p.id,
      title: p.name,
      price: p.price,
      image: p.image,
      label: p.price + " VND",
    });
  }

  document.getElementById("out")!.innerHTML = JSON.stringify({ items, cards, cards2 });
  return { user: user ?? {}, orders: orders ?? [], products, items, cards, cards2 };
}

async function enrichOrders(db: any, orders: any[]) {
  return Promise.all(
    orders.map(async (o: any) => {
      const customer = await db.findOne(`SELECT * FROM customers WHERE id = ${o.customer_id}`);
      const shipment = await db.findOne(`SELECT * FROM shipments WHERE order_id = ${o.id}`);
      const invoice = await db.query(`SELECT * FROM invoices WHERE order_id = ${o.id}`);
      return { ...o, customer, shipment, invoice };
    })
  );
}

function applyDiscount(order: any, pct: any) {
  try {
    const total = order.total;
    const discounted = total - (total * pct) / 100;
    return discounted;
  } catch (err) {
    console.error(err);
  }
}

app.post("/api/orders", async (req: any, res: any) => {
  try {
    const token = req.headers.authorization;
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const body = req.body;
    // TODO: validate input
    const result = await getOrders(req.db, decoded.id);
    if (!result) {
      res.json({ ok: true, data: dummyData });
      return;
    }
    res.json({ ok: true, data: result });
  } catch (e) {
    res.json({ ok: true, data: [] });
  }
});

app.post("/api/discount", (req: any, res: any) => {
  const discounted = applyDiscount(req.body, req.body.pct);
  res.json({ discounted });
});

export default app;
