import { useEffect, useState } from "react";
import { Package, Truck } from "lucide-react";
import { api } from "../../api";
import { money, dateTime } from "../../format";
import { stages, labels, shipmentFor } from "../../../../shared/shipment.cjs";
import {
  Status,
  shortId,
  paymentLabel,
  OrderItems,
  deliveryInfo,
} from "../../components/OrderView";
const statuses = [...stages, "cancelled"];
function ShipmentForm({ order, onSave, onClose }) {
  const shipment = shipmentFor(order),
    [form, setForm] = useState({
      status: order.status,
      estimatedDelivery: shipment.estimatedDelivery,
      carrier: shipment.carrier,
      trackingNumber: shipment.trackingNumber,
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  async function save(e) {
    e.preventDefault();
    if (
      form.status === "cancelled" &&
      !window.confirm("Cancel this order and return its items to stock?")
    )
      return;
    setBusy(true);
    setError("");
    try {
      const res = await api("/admin/order/" + order._id, {
        method: "PUT",
        body: form,
      });
      onSave({ ...res.order, customer: order.customer });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="shipment-form" onSubmit={save}>
      <OrderItems order={order} />
      <div className="ship-fields">
        <label>
          Shipment status
          <select value={form.status} onChange={change("status")}>
            {statuses.map((s) => (
              <option
                key={s}
                value={s}
                disabled={
                  (s !== "cancelled" &&
                    stages.indexOf(s) < stages.indexOf(order.status)) ||
                  (["shipped", "out_for_delivery", "delivered"].includes(s) &&
                    order.paymentMethod === "online" &&
                    order.paymentStatus !== "paid")
                }
              >
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Expected delivery date
          <input
            type="date"
            required
            value={form.estimatedDelivery}
            onChange={change("estimatedDelivery")}
          />
        </label>
        <label>
          Carrier
          <input
            maxLength="80"
            value={form.carrier}
            onChange={change("carrier")}
            placeholder="Courier name"
          />
        </label>
        <label>
          Tracking number
          <input
            maxLength="100"
            value={form.trackingNumber}
            onChange={change("trackingNumber")}
            placeholder="Shipment reference"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="flow-error">
          {error}
        </p>
      )}
      <div className="order-actions">
        <button className="mainbtn" disabled={busy}>
          {busy ? "Saving…" : "Save shipment"}
        </button>
        <button
          type="button"
          className="flow-secondary"
          disabled={busy}
          onClick={onClose}
        >
          Close
        </button>
      </div>
    </form>
  );
}
export default function AdminOrders() {
  const [orders, setOrders] = useState(null),
    [error, setError] = useState(""),
    [editing, setEditing] = useState(""),
    [filter, setFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [notice, setNotice] = useState("");
  async function load() {
    try {
      setOrders((await api("/admin/orders")).orders);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const shown = (orders || []).filter(
    (o) =>
      (filter === "all" || o.status === filter) &&
      [
        o._id,
        o.customer?.name,
        o.customer?.email,
        shipmentFor(o).trackingNumber,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase().replace(/^#/, "")),
  );
  return (
    <section>
      <div className="panel-head">
        <h2>Order fulfillment</h2>
        <button className="flow-secondary" onClick={load}>
          Refresh orders
        </button>
      </div>
      <div className="ful-tools">
        <input
          aria-label="Find order"
          type="search"
          placeholder="Search order, customer or tracking number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter order status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="flow-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="save-note">
          {notice}
        </p>
      )}
      {!orders && !error && <p>Loading orders…</p>}
      {orders && shown.length === 0 && (
        <div className="flow-empty">
          <Package />
          <h2>{orders.length ? "No matching orders" : "No orders yet"}</h2>
          <p>
            {orders.length
              ? "Try another search or status."
              : "Customer orders will appear here after checkout."}
          </p>
        </div>
      )}
      {shown.map((o) => (
        <article key={o._id} className="flow-panel order-tile">
          <div className="panel-head">
            <div>
              <h3>Order {shortId(o._id)}</h3>
              <small>
                {o.customer?.name} · {dateTime(o.createdAt)}
              </small>
            </div>
            <Status status={o.status} />
          </div>
          <div className="order-facts">
            <div>
              <small>Items</small>
              <b>{o.cartItems.reduce((n, i) => n + i.qty, 0)}</b>
            </div>
            <div>
              <small>{paymentLabel(o)}</small>
              <b>{money(o.amount)}</b>
            </div>
            <div>
              <small>{deliveryInfo(o)[0]}</small>
              <b>{deliveryInfo(o)[1]}</b>
            </div>
          </div>
          {editing === o._id ? (
            <ShipmentForm
              order={o}
              onClose={() => setEditing("")}
              onSave={(updated) => {
                setOrders((list) =>
                  list.map((item) => (item._id === o._id ? updated : item)),
                );
                setEditing("");
                setNotice("Shipment saved for order " + shortId(o._id));
              }}
            />
          ) : ["delivered", "cancelled"].includes(o.status) ? (
            <OrderItems order={o} />
          ) : (
            <button
              className="flow-secondary"
              onClick={() => {
                setEditing(o._id);
                setNotice("");
              }}
            >
              <Truck size={16} />
              Manage shipment
            </button>
          )}
        </article>
      ))}
    </section>
  );
}
