import "../../read/read.css";
import "../../shop/shop.css";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { Head } from "../../shop/Head";
import { Shell } from "../../studios/Shell";
import { Pledge } from "./Pledge";

export const metadata = { title: "Support checkout", robots: ROBOTS_NOINDEX };

/* Paying for a support tier, in the shop checkout's look. The tier is read from the address in the browser. */
export default function SupportCheckout() {
  return (
    <Shell>
      <main id="main" className="hb mkp">
        <Head title="Support checkout" crumbs={[["Support", "/support"]]} />
        <div className="wrap mk"><Pledge /></div>
      </main>
    </Shell>
  );
}
