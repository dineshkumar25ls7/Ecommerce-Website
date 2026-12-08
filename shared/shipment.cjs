const stages = [
  "pending",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
];
const labels = {
  pending: "Order placed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function storeDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type) => parts.find((p) => p.type === type).value;
  return [part("year"), part("month"), part("day")].join("-");
}
function defaultEstimate(created) {
  const date = new Date(storeDate(created) + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + 5);
  return date.toISOString().slice(0, 10);
}
function shipmentFor(order) {
  const created = new Date(order.createdAt).toISOString();
  return {
    estimatedDelivery: defaultEstimate(created),
    carrier: "",
    trackingNumber: "",
    history: [{ status: "pending", at: created }],
    ...order.shipment,
  };
}
function changeShipment(order, changes, at = new Date().toISOString()) {
  const shipment = shipmentFor(order);
  const next = { ...shipment };
  for (const [key, max] of [
    ["carrier", 80],
    ["trackingNumber", 100],
  ]) {
    if (changes[key] === undefined) continue;
    if (typeof changes[key] !== "string" || changes[key].length > max)
      throw Error(
        "Check the " + (key === "carrier" ? "carrier name" : "tracking number"),
      );
    next[key] = changes[key].trim();
  }
  if (
    changes.estimatedDelivery !== undefined &&
    changes.estimatedDelivery !== shipment.estimatedDelivery
  ) {
    const date = changes.estimatedDelivery;
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      date < storeDate(order.createdAt)
    )
      throw Error("Enter a valid delivery date on or after the order date");
    next.estimatedDelivery = date;
  }
  const status = changes.status ?? order.status;
  if (![...stages, "cancelled"].includes(status))
    throw Error("Choose a valid shipment status");
  if (
    order.status === "cancelled" ||
    (order.status === "delivered" && status !== order.status)
  )
    throw Error("This order is closed");
  if (
    status !== "cancelled" &&
    stages.indexOf(status) < stages.indexOf(order.status)
  )
    throw Error("Choose the current or a later shipment stage");
  if (
    ["shipped", "out_for_delivery", "delivered"].includes(status) &&
    order.paymentMethod === "online" &&
    order.paymentStatus !== "paid"
  )
    throw Error("Online payment must be completed before shipping");
  if (status !== order.status)
    next.history = [...shipment.history, { status, at }];
  return next;
}
module.exports = {
  stages,
  labels,
  storeDate,
  defaultEstimate,
  shipmentFor,
  changeShipment,
};
