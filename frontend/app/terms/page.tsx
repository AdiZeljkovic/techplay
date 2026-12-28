import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const generateMetadata = () => generatePageMetadata("/terms", { title: "Terms of Service" });

export default function Page() {
  return <Shell wide><LegalDoc id="terms" /></Shell>;
}