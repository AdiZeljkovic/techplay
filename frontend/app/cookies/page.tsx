import { generatePageMetadata } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { LegalDoc } from "../legal/Doc";

export const generateMetadata = () => generatePageMetadata("/cookies", { title: "Cookie Policy" });

export default function Page() {
  return <Shell wide><LegalDoc id="cookies" /></Shell>;
}