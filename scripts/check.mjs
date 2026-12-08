import assert from "node:assert/strict";
import { localDB } from "./local-db.mjs";
import { api } from "../server/api.mjs";
const DB = localDB();
async function call(path, { method = "GET", token, body, status = 200 } = {}) {
  const response = await api(
    new Request("https://example.test/api/v1" + path, {
      method,
      headers: token ? { Authorization: "Bearer " + token } : {},
      body: body && JSON.stringify(body),
    }),
    { DB },
  );
  const payload = await response.json();
  assert.equal(response.status, status, JSON.stringify(payload));
  return payload;
}
const all = await call("/products");
assert.equal(all.products.length, 50);
assert.equal(new Set(all.products.map((p) => p.name)).size, 50);
const newItem = all.products.find((p) => p.name === "Apple iPhone 13 Pro");
assert.equal(
  (await call("/products?keyword=iPhone%2013")).products[0]._id,
  newItem._id,
);
assert.equal((await call("/products?category=Storage")).products.length, 4);
// Recreate the deployed seven-item catalog, including a previously edited stock level.
await DB.prepare("DELETE FROM products WHERE rowid > 7").run();
await DB.prepare("UPDATE products SET stock=3 WHERE id='jvl-1'").run();
assert.equal((await call("/products")).products.length, 50);
assert.equal((await call("/product/jvl-1")).product.stock, 3);
assert.equal(
  (await call("/product/" + newItem._id)).product.name,
  newItem.name,
);
assert.equal((await call("/products?category=Laptops")).products.length, 8);
assert.equal((await call("/product/jvl-2")).product.price, 150.32);
const account = {
  name: "Test customer",
  email: "test@example.invalid",
  password: "ephemeral-test",
};
const { token } = await call("/register", { method: "POST", body: account });
await call("/register", { method: "POST", body: account, status: 409 });
await call("/login", { method: "POST", body: account });
await call("/me", { token });
await call("/admin/orders", { token, status: 403 });
const orderBody = {
  items: [{ product: { _id: "jvl-2" }, qty: 2 }],
  paymentMethod: "cod",
  requestKey: "one",
};
const created = (
  await call("/order", { token, method: "POST", body: orderBody, status: 201 })
).order;
assert.equal(created.amount, 300.64);
assert.equal(
  (await call("/order", { token, method: "POST", body: orderBody })).order._id,
  created._id,
);
assert.equal((await call("/product/jvl-2")).product.stock, 7);
await call("/order", {
  token,
  method: "POST",
  body: {
    items: [{ product: { _id: "jvl-2" }, qty: 99 }],
    paymentMethod: "cod",
  },
  status: 409,
});
const other = (
  await call("/register", {
    method: "POST",
    body: { ...account, email: "other@example.invalid" },
  })
).token;
await call("/order/" + created._id + "/cancel", {
  token: other,
  method: "PUT",
  status: 404,
});
await call("/order/" + created._id + "/cancel", { token, method: "PUT" });
await call("/order/" + created._id + "/cancel", {
  token,
  method: "PUT",
  status: 409,
});
assert.equal((await call("/product/jvl-2")).product.stock, 9);
const paid = (
  await call("/order", {
    token,
    method: "POST",
    body: { ...orderBody, paymentMethod: "online", requestKey: "two" },
    status: 201,
  })
).order;
await call("/order/" + paid._id + "/pay", { token, method: "POST" });
assert.equal(
  (
    await call("/payment/verify", {
      token,
      method: "POST",
      body: { orderId: paid._id, demo: true },
    })
  ).order.paymentStatus,
  "paid",
);
assert.equal((await call("/orders/me", { token })).orders.length, 2);
await DB.prepare("UPDATE users SET role='admin' WHERE email=?")
  .bind(account.email)
  .run();
assert.equal((await call("/admin/stats", { token })).stats.revenue, 300.64);
const fixture = {
  name: "Sample",
  stock: 1,
  price: 1.23,
  category: "Accessories",
};
const p = (
  await call("/admin/product", { token, method: "POST", body: fixture })
).product;
const payload = {
  items: [{ product: { _id: p._id }, qty: 1 }],
  paymentMethod: "cod",
};
const results = await Promise.all(
  [1, 2].map(() =>
    api(
      new Request("https://example.test/api/v1/order", {
        method: "POST",
        headers: { Authorization: "Bearer " + other },
        body: JSON.stringify(payload),
      }),
      { DB },
    ),
  ),
);
assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
await call("/admin/product/" + p._id, {
  token,
  method: "PUT",
  body: { ...fixture, stock: 2, price: 2 },
});
await call("/admin/product/" + p._id, { token, method: "DELETE" });
await call("/product/" + p._id, { status: 404 });
// Fulfillment updates are durable, owner-scoped and visible through the customer's detail endpoint.
const myOrderPath = "/order/" + paid._id;
await call(myOrderPath, { token: other, status: 404 });
const details = (await call(myOrderPath, { token })).order;
assert.match(details.shipment.estimatedDelivery, /^\d{4}-\d{2}-\d{2}$/);
assert.deepEqual(
  details.shipment.history.map((h) => h.status),
  ["pending", "processing"],
);
await call("/admin/order/" + paid._id, {
  token,
  method: "PUT",
  body: {
    status: "shipped",
    carrier: "Demo Courier",
    trackingNumber: "SHIP-42",
    estimatedDelivery: "2099-04-20",
  },
});
await call("/admin/order/" + paid._id, {
  token,
  method: "PUT",
  body: { status: "out_for_delivery" },
});
await call("/admin/order/" + paid._id, {
  token,
  method: "PUT",
  body: { status: "delivered" },
});
const delivered = (await call(myOrderPath, { token })).order;
assert.equal(delivered.shipment.trackingNumber, "SHIP-42");
assert.equal(delivered.shipment.estimatedDelivery, "2099-04-20");
assert.equal(delivered.shipment.history.at(-1).status, "delivered");
assert.ok(Date.parse(delivered.shipment.history.at(-1).at));
await call("/admin/order/" + paid._id, {
  token,
  method: "PUT",
  body: { status: "pending" },
  status: 400,
});
const legacy = (
  await call("/order", {
    token: other,
    method: "POST",
    body: { ...orderBody, requestKey: "legacy" },
    status: 201,
  })
).order;
await DB.prepare("UPDATE orders SET shipment=NULL WHERE id=?")
  .bind(legacy._id)
  .run();
assert.equal(
  (await call("/order/" + legacy._id, { token: other })).order.shipment
    .history[0].status,
  "pending",
);
await call("/admin/order/" + legacy._id, {
  token,
  method: "PUT",
  body: { status: "pending", estimatedDelivery: "2099-02-30" },
  status: 400,
});
const env = { DB, STORE_OWNER_EMAIL: "owner@example.invalid" };
const ownerHeaders = {
  "oai-authenticated-user-email": env.STORE_OWNER_EMAIL,
  "oai-authenticated-user-id": "test-site-identity",
};
const req = (path, extras = {}) =>
  new Request("https://example.test/api/v1" + path, extras);
assert.equal(
  (await api(req("/admin/stats", { headers: ownerHeaders }), env)).status,
  200,
);
assert.equal(
  (
    await api(
      req("/admin/stats", {
        headers: {
          ...ownerHeaders,
          "oai-authenticated-user-email": "someone@example.invalid",
        },
      }),
      env,
    )
  ).status,
  401,
);
assert.equal(
  (
    await api(
      req("/admin/order/" + legacy._id, {
        headers: ownerHeaders,
        method: "PUT",
        body: JSON.stringify({ status: "processing" }),
      }),
      env,
    )
  ).status,
  403,
);
assert.equal(
  (
    await api(
      req("/admin/order/" + legacy._id, {
        headers: { ...ownerHeaders, Origin: "https://example.test" },
        method: "PUT",
        body: JSON.stringify({ status: "processing" }),
      }),
      env,
    )
  ).status,
  200,
);
const future = (
  await call("/order", {
    token: other,
    method: "POST",
    body: { ...orderBody, paymentMethod: "online", requestKey: "gateway" },
    status: 201,
  })
).order;
await call("/admin/order/" + future._id, {
  token,
  method: "PUT",
  body: { status: "shipped" },
  status: 400,
});
const originalFetch = globalThis.fetch;
const gatewayEnv = {
  DB,
  RAZORPAY_KEY_ID: "rzp_test_fixture",
  RAZORPAY_KEY_SECRET: "fixture-secret",
  RAZORPAY_WEBHOOK_SECRET: "webhook-fixture",
};
const gatewayId = "order_Fixture1",
  paymentId = "pay_Fixture1";
const capture = {
  id: paymentId,
  order_id: gatewayId,
  amount: Math.round(future.amount * 100),
  currency: "INR",
  status: "captured",
};
const payReq = (path, body) =>
  api(
    req(path, {
      method: "POST",
      headers: { Authorization: "Bearer " + other },
      body: JSON.stringify(body),
    }),
    gatewayEnv,
  );
try {
  let gatewayCreates = 0;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith("/payments/" + paymentId)) return Response.json(capture);
    if (url.endsWith("/payments")) return Response.json({ items: [] });
    assert.equal(JSON.parse(init.body).amount, capture.amount);
    gatewayCreates++;
    return Response.json({ id: gatewayId });
  };
  const startPath = "/order/" + future._id + "/pay";
  assert.equal(
    (await (await payReq(startPath, {})).json()).payment.provider,
    "razorpay",
  );
  await payReq(startPath, {});
  assert.equal(gatewayCreates, 1);
  assert.equal(
    (await payReq("/payment/verify", { orderId: future._id, demo: true }))
      .status,
    400,
  );
  const { createHmac } = await import("node:crypto");
  const callback = {
    orderId: future._id,
    razorpay_order_id: gatewayId,
    razorpay_payment_id: paymentId,
    razorpay_signature: createHmac("sha256", gatewayEnv.RAZORPAY_KEY_SECRET)
      .update(gatewayId + "|" + paymentId)
      .digest("hex"),
  };
  capture.status = "authorized";
  assert.equal((await payReq("/payment/verify", callback)).status, 409);
  capture.status = "captured";
  capture.amount--;
  assert.equal((await payReq("/payment/verify", callback)).status, 409);
  capture.amount++;
  assert.equal(
    (await (await payReq("/payment/verify", callback)).json()).order
      .paymentStatus,
    "paid",
  );
  const raw = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: capture } },
  });
  const sig = createHmac("sha256", gatewayEnv.RAZORPAY_WEBHOOK_SECRET)
    .update(raw)
    .digest("hex");
  assert.equal(
    (
      await api(
        req("/payment/webhook", {
          method: "POST",
          body: raw,
          headers: { "x-razorpay-signature": sig },
        }),
        gatewayEnv,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await api(
        req("/payment/webhook", {
          method: "POST",
          body: raw,
          headers: { "x-razorpay-signature": "invalid" },
        }),
        gatewayEnv,
      )
    ).status,
    403,
  );
} finally {
  globalThis.fetch = originalFetch;
}
await call("/logout", { token, method: "POST" });
await call("/me", { token, status: 401 });
console.log(
  "Passed catalog, accounts, checkout, retry, order history, demo payment, cancellation, stock, access and admin checks.",
);
