import { sectionMeta, SectionRoute } from "../../_section/route";

type P = { params: Promise<{ path?: string[] }> };
export const revalidate = 300;
export const generateStaticParams = async () => [];
export const generateMetadata = (p: P) => sectionMeta("hardware", p);
export default function Page({ params }: P) { return <SectionRoute section="hardware" params={params} />; }