import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { ShoppingBag, Minus, Plus, Trash2 } from "lucide-react";
import { api } from "../api";
import { money } from "../format";
import { defaultEstimate } from "../../../shared/shipment.cjs";
import { formatDay } from "../components/OrderView";
import { useAuth } from "../context/AuthContext";
import { displayName, displayImage, tone } from "../catalog";
export default function Cart({ cartItems, setCartItems }) {
  const [method, setMethod] = useState("cod"),
    [placing, setPlacing] = useState(false),
    [error, setError] = useState("");
  const [demo, setDemo] = useState(null);
  useEffect(() => {
    api("/payment-mode")
      .then((d) => setDemo(d.demo))
      .catch(() => setDemo(null));
  }, []);
  const request = useRef({ signature: "", key: "" }),
    lock = useRef(false);
  const { user } = useAuth(),
    navigate = useNavigate();
  const count = cartItems.reduce((n, i) => n + i.qty, 0),
    total =
      cartItems.reduce(
        (n, i) => n + Math.round(i.product.price * 100) * i.qty,
        0,
      ) / 100;
  function change(id, amount) {
    setError("");
    setCartItems((rows) =>
      rows.map((i) =>
        i.product._id === id
          ? {
              ...i,
              qty: Math.max(1, Math.min(i.product.stock, i.qty + amount)),
            }
          : i,
      ),
    );
  }
  async function checkout() {
    if (!user) {
      navigate("/login", { state: { from: "/cart" } });
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setPlacing(true);
    setError("");
    const items = cartItems.map((i) => ({
        product: { _id: i.product._id },
        qty: i.qty,
      })),
      signature = JSON.stringify([items, method, user._id]);
    if (request.current.signature !== signature)
      request.current = { signature, key: crypto.randomUUID() };
    try {
      const { order } = await api("/order", {
        method: "POST",
        body: { items, paymentMethod: method, requestKey: request.current.key },
      });
      setCartItems([]);
      if (method === "cod") toast.success("Order placed");
      navigate((method === "online" ? "/payment/" : "/track/") + order._id, {
        replace: true,
      });
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setPlacing(false);
    }
  }
  if (!count)
    return (
      <main className="wrap state-page">
        <div className="empty-icon">
          <ShoppingBag />
        </div>
        <h1>Your bag is empty</h1>
        <p>Explore the collection to find your everyday essentials.</p>
        <Link to="/" className="mainbtn">
          Shop the collection
        </Link>
      </main>
    );
  return (
    <main className="wrap bagpage">
      <div className="eyebrow">
        <i />
        Shopping bag
      </div>
      <h1>
        Your bag<span className="period">.</span>
      </h1>
      <div className="baggrid">
        <div>
          {cartItems.map(({ product: p, qty }) => (
            <article className="bagitem" key={p._id}>
              <Link to={"/product/" + p._id} className={"bagphoto " + tone(p)}>
                <img src={displayImage(p)} alt={displayName(p)} />
              </Link>
              <div className="baginfo">
                <span className="category-label">{p.category}</span>
                <h3>
                  <Link to={"/product/" + p._id}>{displayName(p)}</Link>
                </h3>
                <div className="qty">
                  <button
                    disabled={placing || qty <= 1}
                    aria-label={"Decrease " + displayName(p) + " quantity"}
                    onClick={() => change(p._id, -1)}
                  >
                    <Minus size={14} />
                  </button>
                  <span>{qty}</span>
                  <button
                    disabled={placing || qty >= p.stock}
                    aria-label={"Increase " + displayName(p) + " quantity"}
                    onClick={() => change(p._id, 1)}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              <div className="bagend">
                <b>{money(p.price * qty)}</b>
                <button
                  disabled={placing}
                  aria-label={"Remove " + displayName(p)}
                  onClick={() =>
                    setCartItems((rows) =>
                      rows.filter((i) => i.product._id !== p._id),
                    )
                  }
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
          <Link to="/" className="textlink">
            Continue shopping
          </Link>
        </div>
        <section className="summary">
          <h2>Order summary</h2>
          <div className="totalrow">
            <span>Items</span>
            <span>{count}</span>
          </div>
          <div className="totalrow total">
            <b>Total</b>
            <b>{money(total)}</b>
          </div>
          <p className="estimate">
            Estimated delivery · <b>{formatDay(defaultEstimate(new Date()))}</b>
          </p>
          <fieldset>
            <legend>Payment method</legend>
            <label>
              <input
                type="radio"
                checked={method === "cod"}
                disabled={placing}
                onChange={() => setMethod("cod")}
              />{" "}
              Cash on delivery
            </label>
            <label>
              <input
                type="radio"
                checked={method === "online"}
                disabled={placing}
                onChange={() => setMethod("online")}
              />{" "}
              {demo === true ? "Online demo payment" : "Pay online"}
            </label>
          </fieldset>
          {demo && (
            <p className="demo-note">
              Demo store. Orders are for testing only.
            </p>
          )}
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
          <button className="mainbtn" disabled={placing} onClick={checkout}>
            {placing
              ? "Placing order…"
              : user
                ? method === "online"
                  ? "Continue to payment"
                  : "Place order"
                : "Sign in to order"}
          </button>
        </section>
      </div>
    </main>
  );
}
