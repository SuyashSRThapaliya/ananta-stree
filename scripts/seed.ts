import "./load-env";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/lib/db";
import { articles, articleTopics, stories, topics } from "../src/lib/db/schema";
import { publishArticle, saveDraft } from "../src/lib/editorial";
import type { Doc, Node } from "../src/lib/content/types";

/**
 * LOCAL TESTING ONLY: one clearly labelled sample post, one sample draft and one sample story,
 * so the site and dashboard can be tried out. Refuses to run in production, and deployments never run it.
 */
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refusing to seed a production database. Sample content is for local testing only.");
  process.exit(1);
}

const p = (text: string): Node => ({ type: "paragraph", content: [{ type: "text", text }] });
const h = (text: string): Node => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });

async function main() {
  const [existing] = await db.select({ id: articles.id }).from(articles).where(eq(articles.slug, "sample-post-for-testing"));
  if (existing) { console.log("Sample content already exists."); return; }

  const doc: Doc = { type: "doc", content: [
    p("This is a sample post created by the local seed command so you can see how articles look. It never appears on the live site."),
    h("How posts appear"),
    p("Each post belongs to one section (Nourish, Soothe, Love or Philosophy) and can have topics such as Nutrition or Recipes. Topics become the filters on the section page."),
    { type: "bulletList", content: [
      { type: "listItem", content: [p("Write in the dashboard with the Blogger-style toolbar.")] },
      { type: "listItem", content: [p("Choose a section and topics in Post settings.")] },
    ] },
    { type: "blockquote", content: [p("Every woman carries within her an infinite wellspring of wisdom, resilience, and grace.")] },
  ] };
  const [a] = await db.insert(articles).values({
    slug: "sample-post-for-testing", title: "Sample post (local testing only)", category: "nourish",
    description: "A placeholder post that shows how articles appear on the site.", content: doc,
  }).returning();
  const [d] = await db.insert(articles).values({
    slug: "sample-draft-for-testing", title: "Sample draft (local testing only)", category: "soothe",
    description: "A draft to try the editor with.", content: { type: "doc", content: [p("Start editing this draft in the dashboard.")] },
  }).returning();
  const [nutrition] = await db.select().from(topics).where(eq(topics.slug, "nutrition"));
  const [yoga] = await db.select().from(topics).where(eq(topics.slug, "yoga"));
  await db.insert(articleTopics).values([{ articleId: a.id, topicId: nutrition.id }, { articleId: d.id, topicId: yoga.id }]);
  await saveDraft(a.id, { content: doc }, a.version, "manual");
  await publishArticle(a.id);
  await db.insert(stories).values({
    title: "Sample story (local testing only)", authorName: "Sample Reader", authorEmail: "reader@example.com",
    content: "This sample story shows how approved community stories appear. Real stories arrive through the form on the Community page and wait for approval in the dashboard.",
    status: "approved", approvedAt: new Date(),
  });
  console.log("Seeded sample content for local testing: 1 post, 1 draft, 1 story.");
}

await main();
await pool().end();
