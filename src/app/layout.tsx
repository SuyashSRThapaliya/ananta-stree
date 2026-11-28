import type { Metadata, Viewport } from "next";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  return {
    metadataBase: new URL(site),
    title: { default: s.publicationName, template: `%s · ${s.publicationName}` },
    description: s.tagline,
    alternates: { types: { "application/rss+xml": [{ url: "/feed.xml", title: s.publicationName }] } },
    openGraph: { siteName: s.publicationName, type: "website", locale: "en_US", images: [{ url: "/images/logo-256.png" }] },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#fbf8f4", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
