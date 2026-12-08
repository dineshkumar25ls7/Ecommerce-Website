import { Package } from "lucide-react";
export default function Brand() {
  return (
    <span className="brand">
      <span className="brandmark">
        <Package size={26} strokeWidth={1.8} />
      </span>
      <span>
        JVL<span className="brand-light">cart</span>
      </span>
    </span>
  );
}
