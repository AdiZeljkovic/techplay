"use client";
import { createContext, useContext, type ReactNode } from "react";

/* Addresses set in the admin that a part running in the browser prints. The root layout reads them, once for every page. */
const Ctx = createContext({ discord: "" });
export const SiteLinks = ({ discord, children }: { discord: string; children: ReactNode }) => <Ctx.Provider value={{ discord }}>{children}</Ctx.Provider>;
export const useSiteLinks = () => useContext(Ctx);