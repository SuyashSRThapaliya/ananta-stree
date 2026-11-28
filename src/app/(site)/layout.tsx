import { Suspense } from "react";
import "./site.css";
import Navbar from "@/components/ananta/Navbar";
import Footer from "@/components/ananta/Footer";
import { getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary">Skip to content</a>
      <Suspense fallback={null}>
        <Navbar name={s.publicationName} instagramUrl={s.instagramUrl} contactEmail={s.contactEmail} />
      </Suspense>
      <main id="main" tabIndex={-1}>{children}</main>
      <Footer name={s.publicationName} tagline={s.tagline} instagramUrl={s.instagramUrl} contactEmail={s.contactEmail} />
    </div>
  );
}
