import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, ChevronDown, SearchX } from "lucide-react";
import Hero from "../components/Hero";
import ProductCard from "../components/ProductCard";
import { categories } from "../catalog";
import { api } from "../api";
export default function Home({ onAdd }) {
  const [products, setProducts] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [params, setParams] = useSearchParams(),
    loc = useLocation();
  const keyword = (params.get("keyword") || "").trim(),
    category = params.get("category") || "All products",
    sort = params.get("sort") || "featured";
  useEffect(() => {
    let valid = true;
    setError("");
    api("/products")
      .then((d) => valid && setProducts(d.products))
      .catch((e) => valid && setError(e.message));
    return () => {
      valid = false;
    };
  }, [retry]);
  useEffect(() => {
    if (products && loc.hash === "#catalog")
      document.getElementById("catalog")?.scrollIntoView();
  }, [products, loc.hash]);
  function set(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { preventScrollReset: true });
  }
  const shown = (products || []).filter(
    (p) =>
      (category === "All products" || category === p.category) &&
      (!keyword ||
        (p.name + " " + p.category + " " + p.seller)
          .toLowerCase()
          .includes(keyword.toLowerCase())),
  );
  if (sort === "featured") {
    const featured = [
      "/art/catalog/apple-iphone-13-pro.webp",
      "/art/catalog/apple-airpods-max-silver.webp",
      "/art/catalog/asus-zenbook-pro-duo.webp",
      "/art/catalog/apple-ipad-mini-2021-starlight.webp",
    ];
    const rank = (p) => {
      const position = featured.indexOf(p.images?.[0]?.image);
      return position < 0 ? featured.length : position;
    };
    shown.sort((a, b) => rank(a) - rank(b));
  } else if (sort === "low") shown.sort((a, b) => a.price - b.price);
  else if (sort === "high") shown.sort((a, b) => b.price - a.price);
  else if (sort === "rating") shown.sort((a, b) => b.ratings - a.ratings);
  return (
    <main className="wrap storefront">
      {!keyword && products && <Hero products={products} />}
      <section id="catalog" className="catalog">
        <div className="catalog-heading">
          <div>
            <div className="eyebrow">
              <i />
              {keyword ? "Product search" : "The collection"}
              {products && (
                <span aria-live="polite">
                  · {shown.length} {shown.length === 1 ? "product" : "products"}
                </span>
              )}
            </div>
            <h2>
              {keyword ? "Results for “" + keyword + "”" : "Shop essentials"}
              <span className="period">.</span>
            </h2>
          </div>
          <div className="sortbox">
            <SlidersHorizontal size={15} />
            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) =>
                set("sort", e.target.value === "featured" ? "" : e.target.value)
              }
            >
              <option value="featured">Featured</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="rating">Top rated</option>
            </select>
            <ChevronDown size={14} />
          </div>
        </div>
        <div className="filters" aria-label="Product categories">
          {categories.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={category === name}
              className={category === name ? "active" : ""}
              onClick={() =>
                set("category", name === "All products" ? "" : name)
              }
            >
              <Icon size={16} />
              {name === "Mobile Phones" ? "Mobile phones" : name}
            </button>
          ))}
        </div>
        {error ? (
          <div className="empty">
            <p>{error}</p>
            <button className="mainbtn" onClick={() => setRetry(retry + 1)}>
              Try again
            </button>
          </div>
        ) : products === null ? (
          <p role="status">Loading the collection…</p>
        ) : shown.length ? (
          <div className="product-grid">
            {shown.map((p) => (
              <ProductCard key={p._id} product={p} onAdd={onAdd} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <SearchX />
            <h3>No products found</h3>
            <p>Try a different search or category.</p>
            <button className="mainbtn" onClick={() => setParams({})}>
              Show all products
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
