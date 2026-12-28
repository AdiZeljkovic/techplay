import "../settings/settings.css";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { Shell } from "../studios/Shell";
import { Welcome } from "./Welcome";

export const metadata = { title: "Welcome", robots: ROBOTS_NOINDEX };

/* The first screen after a new member signs in (lib/newcomer decides who that is) */
export default function Page() { return <Shell><Welcome /></Shell>; }
