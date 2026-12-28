import "../../read/read.css";
import "../shop.css";
import { Shell } from "../../studios/Shell";
import { Head } from "../Head";
import { Pay } from "./Pay";

export const metadata = { title: "Checkout: TechPlay", robots: { index: false, follow: false } };

export default function Checkout() {
  return (
    <Shell>
      <main id="main" className="hb mkp">
        <Head title="Checkout" crumbs={[["Shop", "/shop"], ["Cart", "/cart"]]} />
        <div className="wrap mk"><Pay /></div>
      </main>
    </Shell>
  );
}
