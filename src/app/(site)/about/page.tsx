import type { Metadata } from "next";
import AboutContent from "@/components/ananta/AboutContent";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };
export default function Page() { return <AboutContent />; }
