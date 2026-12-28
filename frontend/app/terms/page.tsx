import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const metadata = { title: "Terms of Service: TechPlay" };

export default function Page() {
  return <Shell wide><LegalDoc id="terms" /></Shell>;
}