import "./App.css";
import "./fulfillment.css";
import OrderDetail from "./pages/OrderDetail";
import { Scroll } from "./components/Scroll";
import Home from "./pages/Home";
import Header from "./components/Header";
import Footer from "./components/Footer";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import ProductDetail from "./pages/ProductDetail";
import { useState, useEffect } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Cart from "./pages/Cart";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Orders from "./pages/Orders";
import Admin from "./pages/admin/Admin";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";

const CART_KEY = "jvlcart_items";

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (e) {
    return [];
  }
}

function App() {
  const [cartItems, setCartItems] = useState(loadCart);

  // keep the cart across page refreshes
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
    } catch (e) {
      /* storage unavailable - cart just stays in memory */
    }
  }, [cartItems]);

  function addToBag(product, qty = 1) {
    const current = cartItems.find((i) => i.product._id === product._id);
    if ((current?.qty || 0) + qty > product.stock) {
      toast.info("All available units are already in your bag");
      return;
    }
    setCartItems((items) => {
      const line = items.find((i) => i.product._id === product._id);
      return line
        ? items.map((i) =>
            i === line
              ? { product, qty: Math.min(product.stock, i.qty + qty) }
              : i,
          )
        : [...items, { product, qty }];
    });
    toast.success("Added to your bag", { autoClose: 1700 });
  }
  return (
    <div className="App">
      <Router>
        <AuthProvider>
          <Scroll />
          <div>
            <ToastContainer theme="dark" position="top-center" />
            <Header cartItems={cartItems} />
            <Routes>
              <Route path="/" element={<Home onAdd={addToBag} />} />
              <Route path="/search" element={<Home onAdd={addToBag} />} />
              <Route
                path="/product/:id"
                element={
                  <ProductDetail cartItems={cartItems} onAdd={addToBag} />
                }
              />
              <Route
                path="/cart"
                element={
                  <Cart cartItems={cartItems} setCartItems={setCartItems} />
                }
              />
              <Route path="/payment/:id" element={<ProtectedRoute><OrderDetail payment /></ProtectedRoute>} />
              <Route path="/track/:id" element={<ProtectedRoute><OrderDetail /></ProtectedRoute>} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute>
                    <Orders />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/*"
                element={
                  <ProtectedRoute adminOnly>
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="*"
                element={<h2 className="mt-5 text-center">Page not found</h2>}
              />
            </Routes>
          </div>
        </AuthProvider>
      </Router>
      <Footer />
    </div>
  );
}

export default App;
