import Brand from "./Brand";
export default function Footer() {
  return (
    <footer>
      <div className="wrap">
        <Brand />
        <a className="textlink" href="/admin">Store admin</a>
      </div>
    </footer>
  );
}
