import { Link } from "react-router-dom";
import { Plus, Star } from "lucide-react";
import { money } from "../format";
import { displayImage, displayName, tone } from "../catalog";
export default function ProductCard({ product, onAdd }) {
  const name = displayName(product);
  return (
    <article className="product-card">
      <div className={"product-visual " + tone(product)}>
        <Link
          className="image-link"
          to={"/product/" + product._id}
          aria-label={"View " + name}
        >
          <img loading="lazy" src={displayImage(product)} alt={name} />
        </Link>
        {product.ratings > 0 && (
          <span className="rating">
            <Star size={13} fill="currentColor" />
            {Number(product.ratings || 0).toFixed(1)}
          </span>
        )}
        <button
          className="quick-add"
          aria-label={"Add " + name + " to bag"}
          disabled={!product.stock}
          onClick={() => onAdd(product)}
        >
          <Plus size={19} />
        </button>
      </div>
      <div className="cardcopy">
        <span className="category-label">{product.category}</span>
        <h3>
          <Link to={"/product/" + product._id}>{name}</Link>
        </h3>
        <strong className="price">{money(product.price)}</strong>
        {product.stock === 0 && <small>Sold out</small>}
      </div>
    </article>
  );
}
