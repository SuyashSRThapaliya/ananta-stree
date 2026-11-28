import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/* ------------------------------------------------------------------ */
/* Authentication (Better Auth). Only the owner account exists.        */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: ts("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ------------------------------------------------------------------ */
/* Publication                                                         */
/* ------------------------------------------------------------------ */

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageKey: text("storage_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  mime: text("mime").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  bytes: integer("bytes").notNull(),
  variants: jsonb("variants").$type<number[]>().notNull(),
  isPublic: boolean("is_public").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const topics = pgTable("topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  // The main section this sub-topic belongs to (nourish, soothe, love, philosophy). Empty = general tag.
  category: text("category").notNull().default(""),
  position: integer("position").notNull().default(100),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Working copy (what the author is editing)
    kind: text("kind").notNull().default("article"),
    category: text("category").notNull().default("nourish"),
    authorName: text("author_name").notNull().default(""),
    layout: text("layout").notNull().default("standard"),
    title: text("title").notNull().default(""),
    description: text("description").notNull().default(""),
    slug: text("slug").notNull(),
    content: jsonb("content").notNull(),
    featuredMediaId: uuid("featured_media_id").references(() => media.id, { onDelete: "set null" }),
    relatedArticleId: uuid("related_article_id"),
    version: integer("version").notNull().default(1),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),

    // Publication state. An article is public when status = 'published'
    // and published_at <= now(). A future published_at means "scheduled".
    status: text("status").notNull().default("draft"),
    publishedAt: ts("published_at"),
    notifyOnPublish: boolean("notify_on_publish").notNull().default(false),

    // Public snapshot. Private notes are stripped before anything is written here.
    publishedSlug: text("published_slug"),
    publishedTitle: text("published_title"),
    publishedDescription: text("published_description"),
    publishedContent: jsonb("published_content"),
    publishedText: text("published_text"),
    publishedFeaturedMediaId: uuid("published_featured_media_id"),
    publishedRelatedArticleId: uuid("published_related_article_id"),
    publishedKind: text("published_kind"),
    publishedCategory: text("published_category"),
    publishedAuthorName: text("published_author_name"),
    publishedLayout: text("published_layout"),
    publicUpdatedAt: ts("public_updated_at"),
    searchVector: tsvector("search_vector"),
  },
  (t) => [
    uniqueIndex("articles_slug_unique").on(t.slug),
    uniqueIndex("articles_published_slug_unique").on(t.publishedSlug),
    index("articles_public_idx").on(t.status, t.publishedAt),
    index("articles_search_idx").using("gin", t.searchVector),
  ],
);

export const articleTopics = pgTable(
  "article_topics",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.topicId] })],
);

export const revisions = pgTable(
  "revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    content: jsonb("content").notNull(),
    reason: text("reason").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("revisions_article_idx").on(t.articleId, t.createdAt)],
);

export const corrections = pgTable("corrections", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sources = pgTable("sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  citeId: text("cite_id").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull().default(""),
  detail: text("detail").notNull().default(""),
  sourceKind: text("source_kind").notNull().default("paper"),
  position: integer("position").notNull(),
});

export const editorialNotes = pgTable("editorial_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  noteId: text("note_id").notNull(),
  passage: text("passage").notNull(),
  body: text("body").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const slugRedirects = pgTable("slug_redirects", {
  fromSlug: text("from_slug").primaryKey(),
  articleId: uuid("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const publicationJobs = pgTable(
  "publication_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    runAt: ts("run_at").notNull(),
    status: text("status").notNull().default("pending"), // pending | running | done | cancelled | failed
    attempts: integer("attempts").notNull().default(0),
    lockedAt: ts("locked_at"),
    lastError: text("last_error"),
    createdAt: ts("created_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
  },
  (t) => [
    // At most one live job per article.
    uniqueIndex("publication_jobs_one_pending")
      .on(t.articleId)
      .where(sql`status in ('pending','running')`),
  ],
);

/* ------------------------------------------------------------------ */
/* Community stories submitted by readers, shown only after approval.  */
/* ------------------------------------------------------------------ */

export const stories = pgTable(
  "stories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    authorName: text("author_name").notNull(),
    // Private: never shown publicly. Used only if the editor wants to reply.
    authorEmail: text("author_email").notNull(),
    status: text("status").notNull().default("pending"), // pending | approved | rejected
    submittedAt: ts("submitted_at").notNull().defaultNow(),
    approvedAt: ts("approved_at"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("stories_status_idx").on(t.status, t.approvedAt)],
);

/* ------------------------------------------------------------------ */
/* Subscribers and newsletters                                         */
/* ------------------------------------------------------------------ */

export const subscribers = pgTable(
  "subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    status: text("status").notNull().default("pending"), // pending | confirmed | unsubscribed | bounced | complained
    unsubscribeToken: text("unsubscribe_token").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    confirmedAt: ts("confirmed_at"),
    unsubscribedAt: ts("unsubscribed_at"),
    lastConfirmationSentAt: ts("last_confirmation_sent_at"),
  },
  (t) => [
    uniqueIndex("subscribers_email_unique").on(t.email),
    uniqueIndex("subscribers_unsub_token_unique").on(t.unsubscribeToken),
  ],
);

export const confirmationTokens = pgTable("confirmation_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  subscriberId: uuid("subscriber_id")
    .notNull()
    .references(() => subscribers.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const newsletterIssues = pgTable(
  "newsletter_issues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    intro: text("intro").notNull(),
    status: text("status").notNull().default("draft"), // draft | queued | sending | sent | needs_attention | cancelled
    scheduledFor: ts("scheduled_for"),
    queuedAt: ts("queued_at"),
    startedAt: ts("started_at"),
    completedAt: ts("completed_at"),
    lockedAt: ts("locked_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  // One announcement per post: edits and corrections can never trigger a second mailing.
  (t) => [uniqueIndex("newsletter_issues_article_unique").on(t.articleId)],
);

export const deliveries = pgTable(
  "deliveries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => newsletterIssues.id, { onDelete: "cascade" }),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"), // pending | sending | sent | failed | skipped | bounced | complained
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: ts("next_attempt_at").notNull().defaultNow(),
    lockedAt: ts("locked_at"),
    providerMessageId: text("provider_message_id"),
    lastError: text("last_error"),
    sentAt: ts("sent_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("deliveries_issue_subscriber_unique").on(t.issueId, t.subscriberId),
    index("deliveries_status_idx").on(t.status, t.nextAttemptAt),
    index("deliveries_provider_idx").on(t.providerMessageId),
  ],
);

export const emailEvents = pgTable("email_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  providerEventId: text("provider_event_id").notNull().unique(),
  type: text("type").notNull(),
  providerMessageId: text("provider_message_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const publicRateLimits = pgTable("public_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});

/** Local development inbox. Used only when EMAIL_TRANSPORT=dev. */
export const devEmails = pgTable("dev_emails", {
  id: uuid("id").primaryKey().defaultRandom(),
  idempotencyKey: text("idempotency_key").unique(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  headers: jsonb("headers").$type<Record<string, string>>().notNull().default({}),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const jobLog = pgTable("job_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  level: text("level").notNull(),
  scope: text("scope").notNull(),
  message: text("message").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type Article = typeof articles.$inferSelect;
export type Media = typeof media.$inferSelect;
export type Topic = typeof topics.$inferSelect;
