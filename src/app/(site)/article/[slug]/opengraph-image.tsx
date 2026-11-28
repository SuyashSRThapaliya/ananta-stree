import { ImageResponse } from "next/og";
import { getPublicArticle } from "@/lib/articles";
import { getSettings } from "@/lib/settings";
import { categoryTitle } from "@/lib/categories";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [a, s] = await Promise.all([getPublicArticle(slug), getSettings()]);
  const title = a?.publishedTitle ?? s.publicationName;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72,
        background: "linear-gradient(135deg, #fbe9ee 0%, #fbf8f4 50%, #f3eefa 100%)", color: "#3b322b" }}>
        <div style={{ fontSize: 30, color: "#d1769f", display: "flex" }}>{s.publicationName}{a?.publishedCategory ? ` · ${categoryTitle(a.publishedCategory)}` : ""}</div>
        <div style={{ fontSize: title.length > 70 ? 56 : 68, lineHeight: 1.1, display: "flex", color: "#6B5B4F" }}>{title}</div>
        <div style={{ fontSize: 26, color: "#7a6f66", display: "flex" }}>A space created by women, for women</div>
      </div>
    ),
    size,
  );
}
