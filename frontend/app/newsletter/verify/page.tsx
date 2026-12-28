import { Shell } from "../../studios/Shell";
import { Confirm } from "../Forms";

export const metadata = { title: "Newsletter", robots: { index: false, follow: false } };

/* Where the confirmation link lands: the browser hands the token to the API and shows what it said */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return <Shell wide><main id="main" className="co abt cpg cpg--rc"><Confirm token={typeof token === "string" ? token : undefined} /></main></Shell>;
}
