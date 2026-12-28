import { redirect } from "next/navigation";

/* Tonight is the GW2 Advisor's own front screen, so the live /gw2/tonight opens it */
export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  redirect((await searchParams).as === "member" ? "/gw2?as=member" : "/gw2");
}
