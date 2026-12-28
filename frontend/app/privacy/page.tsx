import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const metadata = { title: "Privacy Policy: TechPlay" };

export default function Page() {
  return <Shell wide><LegalDoc id="privacy" /></Shell>;
}