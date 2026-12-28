import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const metadata = { title: "Cookie Policy: TechPlay" };

export default function Page() {
  return <Shell wide><LegalDoc id="cookies" /></Shell>;
}