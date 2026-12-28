import { ApiError, why } from "@/lib/client";

/* The payment endpoints answer { error }, the rest of the API { message } */
export const words = (e: unknown) => (e instanceof ApiError && typeof e.body?.error === "string" ? (e.body.error as string) : why(e));
