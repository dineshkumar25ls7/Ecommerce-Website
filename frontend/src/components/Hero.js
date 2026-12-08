import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Sparkle } from "lucide-react";
import { displayImage } from "../catalog";
const edits = [
  {
    image: "2",
    label: "The wearable edit",
    lines: ["Time for", "an upgrade."],
    summary:
      "Meet the WRISTIO HD. Calls, activity and everyday essentials, right on your wrist.",
    cta: "Shop the watch",
    caption: "WRISTIO HD",
    color: "lilac",
  },
  {
    image: "1",
    label: "The mobile edit",
    lines: ["Stay in", "the picture."],
    summary:
      "Explore the OPPO F21s Pro 5G, built for your everyday connections.",
    cta: "Shop the phone",
    caption: "OPPO F21s Pro 5G",
    color: "apricot",
  },
  {
    image: "4",
    label: "The audio edit",
    lines: ["Find your", "daily rhythm."],
    summary:
      "Take your music along with the pTron Tangent Sports wireless neckband.",
    cta: "Shop the neckband",
    caption: "pTron Tangent Sports",
    color: "mint",
  },
];
export default function Hero({ products }) {
  const [index, setIndex] = useState(0);
  const slides = edits
    .map((e) => ({
      ...e,
      product: products.find(
        (p) => p.images?.[0]?.image === "/images/products/" + e.image + ".jpg",
      ),
    }))
    .filter((e) => e.product);
  if (!slides.length) return null;
  const active = index % slides.length,
    s = slides[active];
  function move(d) {
    setIndex((active + d + slides.length) % slides.length);
  }
  return (
    <section
      className={"hero " + s.color}
      aria-label="Featured products"
      aria-roledescription="carousel"
    >
      <div className="hero-art" aria-hidden="true">
        <div className="orbit-lines">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <i key={n} style={{ "--n": n }} />
          ))}
        </div>
        <div className="cast-shadow" />
        <img
          className={"hero-photo hero-photo-" + s.image}
          src={displayImage(s.product)}
          alt=""
        />
      </div>
      <div className="hero-content">
        <div className="edit-label">
          <Sparkle size={16} fill="currentColor" />
          {s.label}
        </div>
        <h1>
          {s.lines[0]}
          <br />
          {s.lines[1]}
        </h1>
        <p>{s.summary}</p>
        <Link className="mainbtn" to={"/product/" + s.product._id}>
          {s.cta}
        </Link>
      </div>
      <div className="hero-bottom">
        <div className="slide-counter" aria-live="polite">
          <b>{String(active + 1).padStart(2, "0")}</b>
          <span className="slide-track">
            {slides.map((_, i) => (
              <i key={i} className={i === active ? "active" : ""} />
            ))}
          </span>
          <span>{String(slides.length).padStart(2, "0")}</span>
        </div>
        <div className="hero-controls">
          <button
            onClick={() => move(-1)}
            aria-label="Previous featured product"
          >
            <ChevronLeft size={19} />
          </button>
          <button onClick={() => move(1)} aria-label="Next featured product">
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
    </section>
  );
}
