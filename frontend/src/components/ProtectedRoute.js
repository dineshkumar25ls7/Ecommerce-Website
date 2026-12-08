import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, adminOnly }) {
  const { user, loading, checkingOwner, canAdmin, ownerSignIn } = useAuth();
  const location = useLocation();

  if (loading || (adminOnly && checkingOwner))
    return <p className="text-center mt-5">Loading...</p>;
  if (adminOnly && canAdmin) return children;
  if (adminOnly && ownerSignIn) {
    const ownerLogin = "/signin-with-chatgpt?return_to=" + encodeURIComponent(location.pathname);
    return (
      <section className="wrap state-page">
        <h1>Store administration</h1>
        <p>Sign in with the ChatGPT account that owns JVLcart to manage products and deliveries.</p>
        <a className="mainbtn" href={ownerLogin} target="_top">Sign in as store owner</a>
        <p><Link className="textlink" to="/login" state={{ from: location.pathname }}>Use a store admin account</Link></p>
      </section>
    );
  }
  if (!user)
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== "admin") {
    return <h2 className="text-center mt-5">Admin access only</h2>;
  }
  return children;
}
