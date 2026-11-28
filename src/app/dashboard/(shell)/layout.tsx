import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { newPostAction } from "../actions";
import { Icon } from "@/editor/icons";
import { DashNav } from "./DashNav";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { stories } from "@/lib/db/schema";
import { SignOut } from "./SignOut";

export default async function Shell({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const [{ n: pendingStories }] = await db.select({ n: count() }).from(stories).where(eq(stories.status, "pending"));
  return (
    <div className="dash">
      <header className="dash-top">
        <Link href="/dashboard" className="dash-brand">{/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-256.png" alt="" width={36} height={36} style={{ borderRadius: "50%" }} />{s.publicationName}</Link>
        <div className="dash-top-right">
          <a href="/" target="_blank" rel="noopener" className="dash-link">View site <Icon name="open" size={16} /></a>
          <SignOut />
        </div>
      </header>
      <div className="dash-main">
        <nav className="dash-nav" aria-label="Dashboard">
          <form action={newPostAction}>
            <button className="dash-new" type="submit" data-testid="new-post"><Icon name="add" /> New post</button>
          </form>
          <DashNav pendingStories={Number(pendingStories)} />
        </nav>
        <main className="dash-content" id="main">{children}</main>
      </div>
    </div>
  );
}
