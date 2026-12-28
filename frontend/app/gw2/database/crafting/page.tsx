import { redirect } from "next/navigation";

/* The database front is the crafting index: every reviewed item, searched instantly */
export default async function Page({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  redirect((await searchParams).as === "member" ? "/gw2/database?as=member" : "/gw2/database");
}
