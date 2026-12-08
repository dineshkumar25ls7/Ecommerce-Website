import { Link } from "react-router-dom";
import { money } from "../format";
import { labels, shipmentFor, storeDate } from "../../../shared/shipment.cjs";
export const shortId = (id) => "#" + String(id).slice(-8).toUpperCase();
export const formatDay = (iso) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso));
export function deliveryInfo(o) {
  const s = shipmentFor(o);
  if (o.status === "cancelled") return ["Delivery", "Cancelled"];
  if (o.status === "delivered") {
    const at = s.history.find((e) => e.status === "delivered")?.at;
    return ["Delivered", at ? formatDay(at) : "Date unavailable"];
  }
  if (s.estimatedDelivery < storeDate())
    return ["Expected delivery", "Updated estimate pending"];
  return ["Expected delivery", formatDay(s.estimatedDelivery)];
}
export const paymentLabel = (o) =>
  o.paymentStatus === "paid"
    ? "Paid"
    : o.paymentStatus === "refund_pending"
      ? "Refund pending"
      : o.status === "cancelled"
        ? "Unpaid"
        : o.paymentMethod === "cod"
          ? "Cash on delivery"
          : "Payment due";
export function Status({ status }) {
  return (
    <span className={"ful-status s-" + status}>{labels[status] || status}</span>
  );
}
export function OrderItems({ order }) {
  return (
    <div className="order-items">
      {order.cartItems.map((i) => (
        <div className="order-line" key={i.product._id}>
          {i.product.image && <img src={i.product.image} alt="" />}
          <div>
            <Link to={"/product/" + i.product._id}>{i.product.name}</Link>
            <small>
              Qty {i.qty} · {money(i.product.price)} each
            </small>
          </div>
          <b>{money(i.qty * i.product.price)}</b>
        </div>
      ))}
    </div>
  );
}
