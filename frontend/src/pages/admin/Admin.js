import { useEffect, useState } from "react";
import { NavLink, Link, Routes, Route, Navigate } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  Truck,
  Package,
  Users,
  Wallet,
  Boxes,
} from "lucide-react";
import { api } from "../../api";
import { money } from "../../format";
import AdminProducts from "./AdminProducts";
import AdminOrders from "./AdminOrders";
function Dashboard() {
  const [stats, setStats] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    api("/admin/stats")
      .then((d) => setStats(d.stats))
      .catch((e) => setError(e.message));
  }, []);
  if (error)
    return (
      <p className="flow-error" role="alert">
        {error}
      </p>
    );
  if (!stats) return <p>Loading dashboard…</p>;
  const metrics = [
    [Wallet, "Paid revenue", money(stats.revenue)],
    [ShoppingBag, "Orders", stats.orders],
    [Package, "Products", stats.products],
    [Users, "Customers", stats.customers],
    [Boxes, "Low stock (3 or fewer)", stats.lowStock],
  ];
  return (
    <>
      <div className="admin-metrics">
        {metrics.map(([Icon, label, value]) => (
          <div className="metric" key={label}>
            <Icon size={19} />
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="admin-links">
        <Link to="/admin/orders" className="flow-panel">
          <span className="flow-icon">
            <Truck />
          </span>
          <h2>Order fulfillment</h2>
          <p>Update shipment status, tracking numbers and delivery dates.</p>
        </Link>
        <Link to="/admin/products" className="flow-panel">
          <span className="flow-icon">
            <Package />
          </span>
          <h2>Product catalog</h2>
          <p>Manage product details, prices and available stock.</p>
        </Link>
      </div>
    </>
  );
}
export default function Admin() {
  return (
    <main className="wrap flow-page">
      <div className="flow-heading">
        <div>
          <span className="eyebrow">
            <i />
            Store management
          </span>
          <h1>
            Admin dashboard<span className="period">.</span>
          </h1>
        </div>
      </div>
      <nav className="admin-tabs" aria-label="Admin sections">
        {[
          ["/admin", "Overview", LayoutDashboard],
          ["/admin/products", "Products", Package],
          ["/admin/orders", "Fulfillment", Truck],
        ].map(([url, name, Icon]) => (
          <NavLink to={url} end={url === "/admin"} key={url}>
            <Icon size={16} />
            {name}
          </NavLink>
        ))}
      </nav>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </main>
  );
}
