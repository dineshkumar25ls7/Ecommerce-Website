import {
  LayoutGrid,
  Smartphone,
  Watch,
  Laptop,
  Headphones,
  Footprints,
  Tablet,
  Speaker,
  Monitor,
  HardDrive,
} from "lucide-react";
export const categories = [
  ["All products", LayoutGrid],
  ["Mobile Phones", Smartphone],
  ["Accessories", Watch],
  ["Laptops", Laptop],
  ["Headphones", Headphones],
  ["Tablets", Tablet],
  ["Speakers", Speaker],
  ["Computing", Monitor],
  ["Storage", HardDrive],
  ["Sports", Footprints],
];
export const productImage = (p) => p?.images?.[0]?.image || "/brand.svg";
export function displayImage(p) {
  return productImage(p).replace(
    /^\/images\/products\/(\d)\.jpg$/,
    "/art/$1.webp",
  );
}
const titles = {
  "WRISTIO HD, Bluetooth Calling Smart Watch": "WRISTIO HD Smart Watch",
  "PTron Newly Launched Tangent Sports, 60Hrs Playtime":
    "pTron Tangent Sports Neckband",
};
export const displayName = (p) => titles[p.name] || p.name;
export const tone = (p) =>
  ({
    Accessories: "violet",
    "Mobile Phones": "sand",
    Laptops: "blue",
    Headphones: "sage",
    Sports: "peach",
    Tablets: "violet",
    Speakers: "sage",
    Computing: "blue",
    Storage: "peach",
  })[p.category] || "sand";
