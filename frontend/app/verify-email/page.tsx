import "../login/auth.css";
import { Shell } from "../studios/Shell";
import { gateProps } from "../login/data";
import { Auth } from "../login/Auth";

export const metadata = { title: "Verify your email: TechPlay", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Shell><Auth {...await gateProps("verify", await searchParams)} /></Shell>;
}