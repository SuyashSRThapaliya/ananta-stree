import type { Metadata } from "next";
import CommunityContent from "@/components/ananta/CommunityContent";
import { approvedStories } from "@/lib/cards";

export const metadata: Metadata = { title: "Community", alternates: { canonical: "/community" } };
export default async function Page() { return <CommunityContent stories={await approvedStories()} />; }
