import type { Metadata } from "next";
import { requireOwnerPage } from "@/lib/session";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/playfair-display/500.css";
import "./dashboard.css";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default async function DashboardRoot({ children }: { children: React.ReactNode }) {
  await requireOwnerPage();
  return <div className="dash-root">{children}</div>;
}
