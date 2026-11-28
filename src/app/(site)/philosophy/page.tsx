import type { Metadata } from "next";
import PhilosophyContent from "@/components/ananta/PhilosophyContent";

export const metadata: Metadata = { title: "Philosophy", alternates: { canonical: "/philosophy" } };
export default function Page() { return <PhilosophyContent />; }
