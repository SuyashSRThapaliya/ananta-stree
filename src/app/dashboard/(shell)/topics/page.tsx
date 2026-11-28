import { asc, count, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { articleTopics, topics } from "@/lib/db/schema";
import { deleteTopicAction, updateTopicAction } from "../../actions";
import { NewTopic } from "./NewTopic";
import { CATEGORIES } from "@/lib/categories";

export default async function Topics() {
  const rows = await db.select({ id: topics.id, name: topics.name, slug: topics.slug, description: topics.description, category: topics.category, n: count(articleTopics.articleId) })
    .from(topics).leftJoin(articleTopics, eq(articleTopics.topicId, topics.id)).groupBy(topics.id).orderBy(asc(topics.category), asc(topics.position), asc(topics.name));
  return (
    <>
      <div className="dash-head"><h1>Topics</h1></div>
      <p className="dash-help">Topics work like labels; a post can have several. Topics that belong to a section (Nourish, Soothe, Love) appear as that section&rsquo;s filter buttons. Nutrition, Recipes, Food &amp; Wellness, Yoga, PCOS Management, Wellness Practices, Self-Love, Self-Care, Personal Growth, Womanhood &amp; Society, Mind &amp; Body and Science &amp; Belief are linked from the menu, so keep their names and sections.</p>
      <NewTopic />
      <ul className="settings-list">
        {rows.map((t) => (
          <li key={t.id}>
            <form action={updateTopicAction} className="topic-row">
              <input type="hidden" name="id" value={t.id} />
              <label className="ed-field"><span className="ed-field-label">Name</span><input name="name" defaultValue={t.name} /></label>
              <label className="ed-field"><span className="ed-field-label">Section</span>
                <select name="category" defaultValue={t.category}>
                  <option value="">None (general tag)</option>
                  {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
                </select>
              </label>
              <span className="ed-help">{t.category ? `/category/${t.category}?topic=${t.slug}` : t.slug} · {Number(t.n)} post(s)</span>
              <button className="ed-btn" type="submit">Save</button>
            </form>
            <form action={deleteTopicAction}>
              <input type="hidden" name="id" value={t.id} />
              <button className="ed-btn ghost danger" type="submit">Delete</button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
