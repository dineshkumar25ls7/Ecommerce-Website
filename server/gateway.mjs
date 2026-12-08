function problem(message, status = 502) {
  return Object.assign(new Error(message), { status });
}
export function gatewayEnabled(env) {
  const key = Boolean(env.RAZORPAY_KEY_ID),
    secret = Boolean(env.RAZORPAY_KEY_SECRET);
  if (key !== secret)
    throw problem("The payment provider configuration is incomplete.", 503);
  return key;
}
async function provider(path, env, body) {
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw problem(
      "The payment provider could not complete the request. Try again.",
    );
  return response.json();
}
export async function startGateway(db, row, env) {
  const enabled = gatewayEnabled(env);
  if (!enabled && row.gateway?.startsWith("order_"))
    throw problem("The payment provider is unavailable. Try again later.", 503);
  let id = row.gateway;
  if (!id || (enabled && !id.startsWith("order_"))) {
    const candidate = enabled
      ? (
          await provider("orders", env, {
            amount: row.cents,
            currency: "INR",
            receipt: row.id,
          })
        ).id
      : crypto.randomUUID();
    if (!candidate || (enabled && !/^order_[a-zA-Z0-9]+$/.test(candidate)))
      throw problem("The payment provider returned an invalid order.");
    await db
      .prepare(
        "UPDATE orders SET gateway=? WHERE id=? AND gateway IS ? AND payment='unpaid' AND status!='cancelled'",
      )
      .bind(candidate, row.id, row.gateway)
      .run();
    const current = await db
      .prepare("SELECT gateway,payment,status FROM orders WHERE id=?")
      .bind(row.id)
      .first();
    if (
      !current?.gateway ||
      current.payment !== "unpaid" ||
      current.status === "cancelled"
    )
      throw problem("This order has changed. Refresh the payment page.", 409);
    id = current.gateway;
  }
  return {
    provider: enabled ? "razorpay" : "demo",
    keyId: enabled ? env.RAZORPAY_KEY_ID : undefined,
    amount: row.cents / 100,
    currency: "INR",
    gatewayOrderId: id,
  };
}
export async function signatureMatches(secret, text, signature) {
  if (
    !secret ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(signature)
  )
    return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from(signature.match(/../g), (v) => parseInt(v, 16));
  return crypto.subtle.verify("HMAC", key, bytes, encoder.encode(text));
}
export function capturedFor(row, payment) {
  return (
    payment?.order_id === row.gateway &&
    payment.status === "captured" &&
    payment.currency === "INR" &&
    payment.amount === row.cents
  );
}
export async function verifyGateway(row, b, env) {
  if (!row.gateway) throw problem("Start the payment first.", 400);
  if (!gatewayEnabled(env)) {
    if (row.gateway.startsWith("order_") || b.demo !== true)
      throw problem("Payment could not be verified.", 400);
    return;
  }
  const id = b.razorpay_payment_id;
  if (
    typeof id !== "string" ||
    !/^pay_[a-zA-Z0-9]+$/.test(id) ||
    b.razorpay_order_id !== row.gateway ||
    !(await signatureMatches(
      env.RAZORPAY_KEY_SECRET,
      row.gateway + "|" + id,
      b.razorpay_signature,
    ))
  )
    throw problem("Payment verification failed.", 400);
  const payment = await provider("payments/" + id, env);
  if (!capturedFor(row, payment))
    throw problem(
      "Payment confirmation is pending. Check this order again before retrying.",
      409,
    );
}

export async function lookupPayment(row, env) {
  if (!row.gateway?.startsWith("order_") || !gatewayEnabled(env))
    return "unpaid";
  const data = await provider(
    "orders/" + encodeURIComponent(row.gateway) + "/payments",
    env,
  );
  if (data.items?.some((p) => capturedFor(row, p))) return "paid";
  return data.items?.some((p) => p.status === "authorized")
    ? "pending"
    : "unpaid";
}
