import catalog from "../backend/data/products.json" with { type: "json" };

import {
  gatewayEnabled,
  startGateway,
  verifyGateway,
  signatureMatches,
  capturedFor,
  lookupPayment,
} from "./gateway.mjs";
import fulfillment from "../shared/shipment.cjs";
const { shipmentFor, changeShipment } = fulfillment;
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireValue(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message);
}
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
const encode = (s) => new TextEncoder().encode(s);
const digest = async (str) =>
  hex(await crypto.subtle.digest("SHA-256", encode(str)));
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encode(salt),
        iterations: 100000,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );
}
const product = (row) => ({
  ...JSON.parse(row.data),
  _id: row.id,
  stock: row.stock,
});
const publicUser = (u) => ({
  _id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
});
const order = (r) => ({
  _id: r.id,
  user: r.userId,
  cartItems: JSON.parse(r.items),
  amount: r.cents / 100,
  status: r.status,
  paymentMethod: r.method,
  paymentStatus: r.payment,
  createdAt: r.created,
  shipment: shipmentFor({
    createdAt: r.created,
    shipment: r.shipment ? JSON.parse(r.shipment) : null,
  }),
});
const json = (obj, status = 200) =>
  Response.json(obj, { status, headers: { "Cache-Control": "no-store" } });
const ok = (value = {}, status = 200) =>
  json({ success: true, ...value }, status);
async function seed(db) {
  // Seed IDs follow the append-only catalog. The batch commits all rows together.
  const lastSeedId = "jvl-" + catalog.length;
  if (
    await db
      .prepare("SELECT id FROM products WHERE id=?")
      .bind(lastSeedId)
      .first()
  )
    return;
  await db.batch(
    catalog.map((p, i) => {
      const { stock, ...data } = p;
      return db
        .prepare("INSERT OR IGNORE INTO products(id,data,stock) VALUES(?,?,?)")
        .bind("jvl-" + (i + 1), JSON.stringify(data), stock);
    }),
  );
}
async function session(db, user) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await db
    .prepare("INSERT INTO sessions(token,userId,expires) VALUES(?,?,?)")
    .bind(await digest(token), user.id, Date.now() + 7 * 86400000)
    .run();
  return ok({ token, user: publicUser(user) });
}
async function authenticate(db, action, b, env) {
  const email = String(b.email || "")
      .trim()
      .toLowerCase(),
    password = b.password;
  requireValue(
    email.length <= 254 &&
      typeof password === "string" &&
      password.length <= 256,
    "Enter a valid email and password",
  );
  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail && email === adminEmail && env.ADMIN_PASSWORD) {
    requireValue(action === "login", "This email is reserved", 409);
    requireValue(
      password === env.ADMIN_PASSWORD,
      "Incorrect email or password",
      401,
    );
    const salt = crypto.randomUUID();
    await db
      .prepare(
        "INSERT OR IGNORE INTO users(id,email,name,hash,salt,role) VALUES(?,?,?, ?,?, 'admin')",
      )
      .bind(
        crypto.randomUUID(),
        email,
        "Store admin",
        await passwordHash(password, salt),
        salt,
      )
      .run();
    const admin = await db
      .prepare("SELECT * FROM users WHERE email=?")
      .bind(email)
      .first();
    requireValue(
      admin.role === "admin",
      "Choose an unused administrator email in the server settings",
      409,
    );
    return session(db, admin);
  }
  if (action === "register") {
    const name = String(b.name || "").trim();
    requireValue(
      name.length > 0 &&
        name.length <= 100 &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        password.length >= 6,
      "Enter your name, a valid email and a password of at least 6 characters",
    );
    const id = crypto.randomUUID(),
      salt = crypto.randomUUID();
    const result = await db
      .prepare(
        "INSERT OR IGNORE INTO users(id,name,email,hash,salt) VALUES(?,?,?,?,?)",
      )
      .bind(id, name, email, await passwordHash(password, salt), salt)
      .run();
    requireValue(
      result.meta.changes === 1,
      "An account already uses this email",
      409,
    );
    return session(db, { id, email, name, role: "user" });
  }
  const user = await db
    .prepare("SELECT * FROM users WHERE email=?")
    .bind(email)
    .first();
  const hash = await passwordHash(password, user?.salt || "jvlcart");
  requireValue(user && user.hash === hash, "Incorrect email or password", 401);
  return session(db, user);
}
async function createOrder(db, user, b) {
  requireValue(
    Array.isArray(b.items) && b.items.length > 0 && b.items.length <= 50,
    "Choose at least one item",
  );
  requireValue(
    ["online", "cod"].includes(b.paymentMethod),
    "Select a payment method",
  );
  const requestKey = b.requestKey
    ? user.id + ":" + String(b.requestKey).slice(0, 100)
    : crypto.randomUUID();
  const existing = () =>
    db
      .prepare("SELECT * FROM orders WHERE requestKey=?")
      .bind(requestKey)
      .first();
  const previous = await existing();
  if (previous) return ok({ order: order(previous) });
  const quantities = new Map();
  for (const item of b.items) {
    const id = item?.product?._id,
      qty = item?.qty;
    requireValue(
      typeof id === "string" &&
        Number.isSafeInteger(qty) &&
        qty >= 1 &&
        qty <= 999,
      "Invalid item quantity",
    );
    quantities.set(id, (quantities.get(id) || 0) + qty);
  }
  const rows = (
    await db
      .prepare(
        "SELECT * FROM products WHERE active=1 AND id IN (" +
          [...quantities].map(() => "?").join(",") +
          ")",
      )
      .bind(...quantities.keys())
      .all()
  ).results;
  requireValue(
    rows.length === quantities.size,
    "A product in your bag is no longer available",
    409,
  );
  const lines = [],
    statements = [];
  let cents = 0;
  for (const row of rows) {
    const p = product(row),
      qty = quantities.get(p._id);
    requireValue(qty <= p.stock, "Insufficient stock for " + p.name, 409);
    cents += Math.round(p.price * 100) * qty;
    lines.push({
      qty,
      product: {
        _id: p._id,
        name: p.name,
        price: p.price,
        image: p.images?.[0]?.image || "",
      },
    });
    statements.push(
      db
        .prepare(
          "UPDATE products SET stock=CASE WHEN active=1 AND data=? THEN stock-? ELSE -1 END WHERE id=?",
        )
        .bind(row.data, qty, p._id),
    );
  }
  const id = crypto.randomUUID(),
    created = new Date().toISOString();
  statements.push(
    db
      .prepare(
        "INSERT INTO orders(id,userId,items,cents,method,payment,status,created,requestKey,shipment) VALUES(?,?,?,?,?,'unpaid','pending',?,?,?)",
      )
      .bind(
        id,
        user.id,
        JSON.stringify(lines),
        cents,
        b.paymentMethod,
        created,
        requestKey,
        JSON.stringify(shipmentFor({ createdAt: created })),
      ),
  );
  try {
    await db.batch(statements);
  } catch (error) {
    const previous = await existing();
    if (previous) return ok({ order: order(previous) });
    if (/constraint/i.test(error.message))
      throw new HttpError(
        409,
        "Stock or pricing has changed. Review your bag and try again.",
      );
    throw error;
  }
  return ok(
    {
      order: order(
        await db.prepare("SELECT * FROM orders WHERE id=?").bind(id).first(),
      ),
    },
    201,
  );
}
async function updateStatus(db, row, status, admin, changes = {}) {
  requireValue(
    [
      "pending",
      "processing",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ].includes(status),
    "Invalid order status",
  );
  requireValue(
    row.status !== "cancelled",
    "This order is already cancelled",
    409,
  );
  let shipment;
  try {
    shipment = JSON.stringify(
      changeShipment(order(row), { ...changes, status }),
    );
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  let payment = row.payment;
  const ops = [];
  if (status === "cancelled") {
    requireValue(
      row.status !== "delivered" &&
        (admin || (row.status === "pending" && payment === "unpaid")),
      "This order can no longer be cancelled",
      409,
    );
    for (const line of JSON.parse(row.items))
      ops.push(
        db
          .prepare(
            "UPDATE products SET stock=stock+? WHERE id=? AND EXISTS (SELECT id FROM orders WHERE id=? AND status=? AND payment=? AND shipment IS ?)",
          )
          .bind(
            line.qty,
            line.product._id,
            row.id,
            row.status,
            row.payment,
            row.shipment,
          ),
      );
    if (payment === "paid") payment = "refund_pending";
  } else if (status === "delivered" && row.method === "cod") payment = "paid";
  ops.push(
    db
      .prepare(
        "UPDATE orders SET status=?,payment=?,shipment=? WHERE id=? AND status=? AND payment=? AND shipment IS ?",
      )
      .bind(
        status,
        payment,
        shipment,
        row.id,
        row.status,
        row.payment,
        row.shipment,
      ),
  );
  const result = await db.batch(ops);
  requireValue(
    result.at(-1).meta.changes === 1,
    "Order changed. Refresh and try again.",
    409,
  );
  return ok({ order: order({ ...row, status, payment, shipment }) });
}
async function adminRoute(db, path, method, b) {
  if (path === "/admin/orders" && method === "GET") {
    const rows = (
      await db
        .prepare(
          "SELECT o.*,u.name,u.email FROM orders o JOIN users u ON u.id=o.userId ORDER BY created DESC",
        )
        .all()
    ).results;
    return ok({
      orders: rows.map((r) => ({
        ...order(r),
        customer: { name: r.name, email: r.email },
      })),
    });
  }
  if (path === "/admin/stats" && method === "GET") {
    const stats = await db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM products WHERE active=1) products,(SELECT COUNT(*) FROM products WHERE active=1 AND stock<=3) lowStock,(SELECT COUNT(*) FROM users WHERE role='user') customers, COUNT(*) orders,COALESCE(SUM(CASE WHEN payment='paid' THEN cents ELSE 0 END),0)/100.0 revenue FROM orders",
      )
      .first();
    return ok({ stats });
  }
  const m = path.match(/^\/admin\/(product|order)(?:\/([^/]+))?$/);
  requireValue(m, "Page not found", 404);
  const [, type, id] = m;
  if (type === "order" && method === "PUT") {
    const row = await db
      .prepare("SELECT * FROM orders WHERE id=?")
      .bind(id)
      .first();
    requireValue(row, "Order not found", 404);
    return updateStatus(db, row, b.status ?? row.status, true, b);
  }
  requireValue(type === "product", "Page not found", 404);
  if (method === "DELETE" && id) {
    const result = await db
      .prepare("UPDATE products SET active=0 WHERE id=? AND active=1")
      .bind(id)
      .run();
    requireValue(result.meta.changes === 1, "Product not found", 404);
    return ok();
  }
  requireValue(
    (method === "POST" && !id) || (method === "PUT" && id),
    "Method not allowed",
    405,
  );
  const p = {
    name: String(b.name || "").trim(),
    price: Number(b.price),
    ratings: Number(b.ratings || 0),
    category: String(b.category || ""),
    description: String(b.description || ""),
    seller: String(b.seller || ""),
    images: b.image ? [{ image: String(b.image) }] : [],
  };
  const stock = Number(b.stock);
  requireValue(
    p.name &&
      Number.isFinite(p.price) &&
      p.price >= 0 &&
      Number.isSafeInteger(stock) &&
      stock >= 0 &&
      p.ratings >= 0 &&
      p.ratings <= 5,
    "Check the product name, price, rating and stock",
  );
  const newId = id || crypto.randomUUID();
  const result = id
    ? await db
        .prepare("UPDATE products SET data=?,stock=? WHERE id=? AND active=1")
        .bind(JSON.stringify(p), stock, id)
        .run()
    : await db
        .prepare("INSERT INTO products(id,data,stock) VALUES(?,?,?)")
        .bind(newId, JSON.stringify(p), stock)
        .run();
  requireValue(result.meta.changes === 1, "Product not found", 404);
  return ok({ product: { ...p, _id: newId, stock } });
}
async function recordPayment(db, row) {
  if (row.payment !== "unpaid") return order(row);
  const nextStatus = row.status === "pending" ? "processing" : row.status;
  const shipment =
    nextStatus === row.status
      ? row.shipment
      : JSON.stringify(
          changeShipment(
            { ...order(row), paymentStatus: "paid" },
            { status: nextStatus },
          ),
        );
  const result = await db
    .prepare(
      "UPDATE orders SET payment=?,status=?,shipment=? WHERE id=? AND payment='unpaid' AND status=? AND shipment IS ?",
    )
    .bind(
      row.status === "cancelled" ? "refund_pending" : "paid",
      nextStatus,
      shipment,
      row.id,
      row.status,
      row.shipment,
    )
    .run();
  const current = await db
    .prepare("SELECT * FROM orders WHERE id=?")
    .bind(row.id)
    .first();
  requireValue(
    result.meta.changes === 1 || current.payment !== "unpaid",
    "Order changed. Try again.",
    409,
  );
  return order(current);
}
async function paymentWebhook(request, env) {
  requireValue(
    gatewayEnabled(env) && env.RAZORPAY_WEBHOOK_SECRET,
    "Webhook is not configured",
    503,
  );
  const raw = await request.text();
  requireValue(
    await signatureMatches(
      env.RAZORPAY_WEBHOOK_SECRET,
      raw,
      request.headers.get("x-razorpay-signature"),
    ),
    "Invalid webhook signature",
    403,
  );
  const event = JSON.parse(raw);
  if (event.event !== "payment.captured") return ok();
  const payment = event.payload?.payment?.entity;
  requireValue(
    typeof payment?.order_id === "string",
    "Missing gateway order",
    400,
  );
  const row = await env.DB.prepare("SELECT * FROM orders WHERE gateway=?")
    .bind(payment.order_id)
    .first();
  if (!row) return ok();
  requireValue(
    capturedFor(row, payment),
    "Payment details do not match the order",
    400,
  );
  await recordPayment(env.DB, row);
  return ok();
}
export async function api(request, env) {
  try {
    const db = env.DB,
      url = new URL(request.url),
      path = url.pathname.slice("/api/v1".length),
      method = request.method;
    // Sites dispatch supplies this identity after the owner signs in to the hosted site.
    const visitorEmail = request.headers
      .get("oai-authenticated-user-email")
      ?.trim()
      .toLowerCase();
    const siteOwner = Boolean(
      visitorEmail &&
        request.headers.get("oai-authenticated-user-id") &&
        visitorEmail === env.STORE_OWNER_EMAIL?.trim().toLowerCase(),
    );
    if (path === "/store-access" && method === "GET")
      return ok({ owner: siteOwner, ownerSignIn: Boolean(env.STORE_OWNER_EMAIL) });
    if (path === "/payment/webhook" && method === "POST")
      return await paymentWebhook(request, env);
    if (path === "/health" && method === "GET") return ok();
    if (path === "/payment-mode" && method === "GET")
      return ok({ demo: !gatewayEnabled(env) });
    await seed(db);
    if (path === "/products" && method === "GET") {
      const rows = (
        await db
          .prepare("SELECT * FROM products WHERE active=1 ORDER BY rowid")
          .all()
      ).results;
      const query = (url.searchParams.get("keyword") || "").toLowerCase(),
        category = url.searchParams.get("category");
      return ok({
        products: rows
          .map(product)
          .filter(
            (p) =>
              p.name.toLowerCase().includes(query) &&
              (!category || p.category === category),
          ),
      });
    }
    if (path.startsWith("/product/") && method === "GET") {
      const row = await db
        .prepare("SELECT * FROM products WHERE id=? AND active=1")
        .bind(path.slice(9))
        .first();
      requireValue(row, "Product not found", 404);
      return ok({ product: product(row) });
    }
    let b = {};
    if (["POST", "PUT"].includes(method) && request.body) {
      try {
        b = await request.json();
      } catch {
        throw new HttpError(400, "Invalid JSON");
      }
      requireValue(b && typeof b === "object", "Invalid request");
    }
    if (method === "POST" && ["/register", "/login"].includes(path))
      return await authenticate(db, path.slice(1), b, env);
    if (siteOwner && path.startsWith("/admin/")) {
      if (method !== "GET")
        requireValue(
          request.headers.get("Origin") === url.origin,
          "Open the admin page to make changes",
          403,
        );
      return await adminRoute(db, path, method, b);
    }
    const token = (request.headers.get("Authorization") || "").replace(
      /^Bearer /,
      "",
    );
    requireValue(token, "Sign in to continue", 401);
    const sessionToken = await digest(token);
    const user = await db
      .prepare(
        "SELECT u.* FROM users u JOIN sessions s ON u.id=s.userId WHERE s.token=? AND s.expires>?",
      )
      .bind(sessionToken, Date.now())
      .first();
    requireValue(user, "Your session has expired. Sign in again.", 401);
    if (path === "/me" && method === "GET")
      return ok({ user: publicUser(user) });
    if (path === "/logout" && method === "POST") {
      await db
        .prepare("DELETE FROM sessions WHERE token=?")
        .bind(sessionToken)
        .run();
      return ok();
    }
    if (path.startsWith("/admin/")) {
      requireValue(user.role === "admin", "Admin access required", 403);
      return await adminRoute(db, path, method, b);
    }
    if (path === "/order" && method === "POST")
      return await createOrder(db, user, b);
    if (path === "/orders/me" && method === "GET")
      return ok({
        orders: (
          await db
            .prepare(
              "SELECT * FROM orders WHERE userId=? ORDER BY created DESC",
            )
            .bind(user.id)
            .all()
        ).results.map(order),
      });
    const detail = path.match(/^\/order\/([^/]+)$/);
    if (detail && method === "GET") {
      const row = await db
        .prepare("SELECT * FROM orders WHERE id=? AND userId=?")
        .bind(detail[1], user.id)
        .first();
      requireValue(row, "Order not found", 404);
      if (
        url.searchParams.get("payment") === "check" &&
        row.payment === "unpaid" &&
        row.gateway?.startsWith("order_")
      ) {
        const settlement = await lookupPayment(row, env);
        if (settlement === "paid")
          return ok({ order: await recordPayment(db, row) });
        return ok({ order: { ...order(row), settlement } });
      }
      return ok({ order: order(row) });
    }
    const m = path.match(/^\/order\/([^/]+)\/(pay|cancel)$/);
    const verify = path === "/payment/verify" && method === "POST";
    requireValue(verify || m, "Page not found", 404);
    const row = await db
      .prepare("SELECT * FROM orders WHERE id=? AND userId=?")
      .bind(verify ? String(b.orderId || "") : m[1], user.id)
      .first();
    requireValue(row, "Order not found", 404);
    if (m?.[2] === "cancel" && method === "PUT")
      return await updateStatus(db, row, "cancelled", false);
    requireValue(
      method === "POST" && (verify || m?.[2] === "pay"),
      "Method not allowed",
      405,
    );
    requireValue(
      row.method === "online" && row.status !== "cancelled",
      "Payment unavailable",
      409,
    );
    if (verify && row.payment === "paid") return ok({ order: order(row) });
    requireValue(row.payment === "unpaid", "Payment already handled", 409);
    if (!verify) {
      const settlement = await lookupPayment(row, env);
      if (settlement === "paid")
        return ok({ order: await recordPayment(db, row) });
      requireValue(
        settlement !== "pending",
        "Payment confirmation is pending. Check the receipt again shortly.",
        409,
      );
      return ok({ payment: await startGateway(db, row, env), orderId: row.id });
    }
    await verifyGateway(row, b, env);
    return ok({ order: await recordPayment(db, row) });
  } catch (e) {
    if (!e.status) console.error("Shop API", e.message);
    return json(
      {
        success: false,
        message: e.status
          ? e.message
          : "The store could not complete this request.",
      },
      e.status || 500,
    );
  }
}
