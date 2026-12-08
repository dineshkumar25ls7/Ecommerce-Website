import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  UserRound,
  ShoppingBag,
  X,
  PackageCheck,
  LogOut,
  Settings2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Brand from "./Brand";
export default function Header({ cartItems }) {
  const { user, logout, canAdmin } = useAuth(),
    loc = useLocation(),
    nav = useNavigate(),
    box = useRef(null);
  const [account, setAccount] = useState(false),
    [term, setTerm] = useState("");
  useEffect(() => {
    setAccount(false);
    setTerm(new URLSearchParams(loc.search).get("keyword") || "");
  }, [loc.pathname, loc.search]);
  useEffect(() => {
    if (!account) return;
    function close(e) {
      if (
        e.key === "Escape" ||
        (e.type === "pointerdown" && !box.current?.contains(e.target))
      )
        setAccount(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [account]);
  function search(e) {
    e.preventDefault();
    nav(
      term.trim()
        ? "/search?keyword=" + encodeURIComponent(term.trim())
        : "/#catalog",
    );
  }
  const count = cartItems.reduce((n, i) => n + i.qty, 0);
  return (
    <header className="top">
      <div className="top-inner wrap">
        <Link to="/" className="brandlink" aria-label="JVLcart home">
          <Brand />
        </Link>
        <form className="searchbox" onSubmit={search} role="search">
          <button aria-label="Search products">
            <Search size={19} />
          </button>
          <input
            aria-label="Search products"
            type="search"
            placeholder="Search products..."
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          {term && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setTerm("");
                if (loc.pathname === "/search") nav("/#catalog");
              }}
            >
              <X size={16} />
            </button>
          )}
        </form>
        <nav aria-label="Account and shopping bag">
          {canAdmin && (
            <Link
              to="/admin"
              className="operations-nav"
              aria-label="Admin dashboard"
            >
              <Settings2 size={19} />
              <span>Admin</span>
            </Link>
          )}
          <Link
            to="/orders"
            className="operations-nav"
            aria-label="Orders and tracking"
          >
            <PackageCheck size={19} />
            <span>Orders</span>
          </Link>
          <div className="accountwrap" ref={box}>
            {user ? (
              <>
                <button
                  className="accountbtn"
                  aria-expanded={account}
                  onClick={() => setAccount(!account)}
                >
                  <UserRound size={20} />
                  <span>{user.name.split(" ")[0]}</span>
                </button>
                {account && (
                  <div className="acctpop">
                    <button
                      onClick={() => {
                        logout();
                        setAccount(false);
                        nav("/");
                      }}
                    >
                      <LogOut size={17} /> Sign out
                    </button>
                  </div>
                )}
              </>
            ) : (
              <Link to="/login" className="accountbtn" aria-label="Sign in">
                <UserRound size={20} />
                <span>Sign in</span>
              </Link>
            )}
          </div>
          <span className="navrule" />
          <Link
            to="/cart"
            className="baglink"
            aria-label={
              "Shopping bag, " + count + (count === 1 ? " item" : " items")
            }
          >
            <ShoppingBag size={21} />
            <span className="bagword">Bag</span>
            <b>{count}</b>
          </Link>
        </nav>
      </div>
    </header>
  );
}
