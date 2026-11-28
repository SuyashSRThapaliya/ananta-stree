import type { Metadata } from "next";
import AboutContent from "@/components/ananta/AboutContent";
import AboutAuthor from "@/components/ananta/AboutAuthor";
import { renderDoc } from "@/components/article/Render";
import { mediaForDoc, mediaInfo } from "@/lib/articles";
import { plainText } from "@/lib/content/walk";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about" } };

export default async function Page() {
  const s = await getSettings();
  const [photo, media] = await Promise.all([mediaInfo(s.authorPhotoId), mediaForDoc(s.authorBio)]);
  // The author section appears once a bio or photo has been added in Dashboard → Settings.
  const hasAuthor = plainText(s.authorBio).trim().length > 0 || !!photo;
  const { body } = renderDoc(s.authorBio, media);
  return (
    <>
      {hasAuthor && (
        <AboutAuthor name={s.authorName} title={s.authorTitle} photo={photo} instagramUrl={s.instagramUrl}>{body}</AboutAuthor>
      )}
      <AboutContent afterAuthor={hasAuthor} />
    </>
  );
}
