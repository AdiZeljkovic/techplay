import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const generateMetadata = () => generatePageMetadata("/privacy", { title: "Privacy Policy" });

export default function Page() {
  return <Shell wide><LegalDoc id="privacy" /></Shell>;
}