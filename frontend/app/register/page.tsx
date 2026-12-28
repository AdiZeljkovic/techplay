import "../login/auth.css";
import { Shell } from "../studios/Shell";
import { gateProps } from "../login/data";
import { Auth } from "../login/Auth";

export const metadata = { title: "Create an account: TechPlay", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Shell><Auth {...await gateProps("register", await searchParams)} /></Shell>;
}