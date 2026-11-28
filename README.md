# Ananta Stree

*A space created by women, for women.* A wellness blog with a private, Blogger-style writing dashboard.

This is the original Ananta Stree design (same layout, colors, fonts, images and text) rebuilt so it can actually publish. The demo articles and demo community stories are gone. Everything on the site now comes from the dashboard:

- **Articles** appear automatically on the home page, in their section (Nourish, Soothe, Love, Philosophy), in search, in the RSS feed and in the sitemap as soon as they're published.
- **Menu sub-items** (e.g. Nourish → Nutrition, Recipes, Food & Wellness) open the section page with that filter already selected and scroll to the posts. The filter buttons on each section page work as before.
- **"Share Your Story"** on the Community page now saves submissions. They wait in the dashboard until the admin approves them; only approved stories appear, with the writer's name but never their email.
- **"Join Our Circle"** in the footer is a real email subscription (confirm-by-email, one-click unsubscribe), and the admin can send each new article as a newsletter.

**What was removed from the original design (as requested):** the decorative icon tiles above card titles, the pill-shaped section labels (like "Wellness • Wisdom • Womanhood"), the floating blurred bubbles, the demo articles and stories, the placeholder "Lorem ipsum" article text, and the made-up statistics on the Philosophy page. Category tags on article cards and the filter buttons were kept, because they carry information.

**Fixed along the way:** "for women" in the hero had a missing space; the mobile-menu email link was broken; the footer Instagram link pointed to instagram.com instead of @ananta_stree; Privacy and Terms links led nowhere (both pages now exist).

Stack (identical to The Wondering Neuron): Next.js 16 + TypeScript, PostgreSQL (Drizzle), Better Auth (single admin, no public sign-up), TipTap editor, Tailwind (her original theme), Cloudflare R2 for images, Resend or Gmail for email.

---

## 1. Try it on your computer

```bash
npm install
cp .env.example .env
docker compose up -d db                    # or any local Postgres (edit DATABASE_URL)
npm run db:migrate                         # creates tables + the menu's sections and sub-topics
npm run owner:create -- --email her@example.com
npm run db:seed                            # optional: one sample post, draft and story (local only)
npm run dev                                # http://localhost:3000, sign in at /login
```

With `EMAIL_TRANSPORT=dev`, emails appear at `/dev/inbox` instead of being sent.

Tests: `npm test` (unit) and, with the app running on port 3001, `npm run test:e2e` (**wipes the local database named in DATABASE_URL**; never point it at the live one).

---

## 2. Writing (for the admin)

Sign in at **`/login`**. The dashboard works like Blogger:

1. **+ New post**, then write with the toolbar (fonts, headings, bold/italic, colors, links, images, lists, quotes, tables, HTML view).
2. In **Post settings** (gear icon):
   - **Category**: which section it belongs to (Nourish, Soothe, Love, Philosophy).
   - **Topics**: tick sub-topics such as *Nutrition* or *Yoga*. These are the menu sub-items and filter buttons.
   - **Description**: the short line shown on cards and in search.
   - **Featured image**: the picture on the card and at the top of the article.
   - **Author**: leave empty to use the default name, or type a guest writer's name.
3. **Preview** (eye icon) shows desktop and phone side by side.
4. **Publish**: review the title, address and time, then confirm. You can also schedule it.
5. **Community stories**: new submissions show a number in the menu. Approve, edit, hide or delete them.
6. **Newsletter**: after publishing, choose *Prepare newsletter*, write a short note, **Send test**, then **Send**.
7. **Settings**: site name, footer line, default author name, time zone, Instagram link and contact email.

Private notes (speech-bubble button) are never shown publicly. Corrections, revision history and URL changes work exactly as in The Wondering Neuron.

---

## 3. Put it online (same steps as The Wondering Neuron)

Use **separate** resources from Suyash's blog: a new Neon project, a new R2 bucket and a new Vercel project. All are free and can live in the same accounts.

1. **GitHub**: put this folder in a new repository (it can replace the contents of the `anantastree` repo).
2. **Neon** → new project → copy the *pooled* connection string, ending in `?sslmode=verify-full` (remove `&channel_binding=require`).
3. **Cloudflare R2** → new bucket `anantastree-media` (private) + an API token with Object Read & Write.
4. **Vercel** → *Add New → Project* → import the repository → add the environment variables from `.env.example`:
   - `DATABASE_URL`, `BETTER_AUTH_SECRET`, `CRON_SECRET` (two long random strings)
   - `SITE_URL` and `BETTER_AUTH_URL` = `https://anantastree.vercel.app` (whatever address Vercel gives; no slash at the end)
   - `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_ENDPOINT`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
   - Email, either **Gmail** (no domain needed: `EMAIL_TRANSPORT=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER`, `SMTP_PASS` = Google app password without spaces, `EMAIL_FROM=Ananta Stree <her@gmail.com>`) or **Resend** once there's a domain.
   - Deploy. Tables and the menu's sub-topics are created automatically. **No demo content is ever added.**
5. **Create her admin account** from a terminal in this folder (bash):
   ```bash
   export DATABASE_URL="<her Neon string>"
   npm run db:migrate
   npm run owner:create -- --email her@gmail.com
   ```
   She can reset the password later with `--reset`.
6. **Scheduled emails**: in GitHub → Settings → Secrets → Actions, add `SITE_URL` and `CRON_SECRET`.
7. **Retire the GitHub Pages copy** once the new site is live: in the old repository, go to *Settings → Pages* and set *Source* to *None* (or delete the `gh-pages` branch).

Backups: `npm run backup` / `npm run restore` (see `scripts/ops`).

---

## 4. Where things are

| To change… | File |
|---|---|
| Colors, fonts, buttons, article styling | `src/app/(site)/site.css` |
| Menu (sections and sub-items) | `src/components/ananta/Navbar.tsx` and `src/lib/categories.ts` |
| Home page hero / sections | `src/components/ananta/HeroSection.tsx`, `AreasSection.tsx`, `FeaturedArticles.tsx`, `CommunitySection.tsx` |
| About and Philosophy text | `src/components/ananta/AboutContent.tsx`, `PhilosophyContent.tsx` |
| Article page layout | `src/components/ananta/ArticleView.tsx` |
| Footer | `src/components/ananta/Footer.tsx` |
| Privacy / Terms text | `src/app/(site)/privacy/page.tsx`, `src/app/(site)/terms/page.tsx` |

The menu's sub-topic addresses (`nutrition`, `recipes`, `food-wellness`, `yoga`, `pcos`, `wellness`, `self-love`, `self-care`, `growth`) are fixed. Their display names can be changed under **Topics** in the dashboard.

---

## 5. Importing posts from WordPress

`scripts/import-wordpress.ts` brings posts and pages from a WordPress export (`Tools → Export → Export all`) into the site: text and formatting, photos (copied into the site's own image storage), galleries, original publication dates, sections and topics. Old WordPress links (e.g. `/the-art-of-self-love/`) redirect to the new article pages.

1. Edit `scripts/wordpress-map.json` to choose each item's section, topics, and whether it's published or a draft (or skipped).
2. Point the terminal at the **live** site (same values as in Vercel) and do a dry run first:
   ```bash
   source ~/my-secrets/ananta-import.sh      # export DATABASE_URL=… and the S3_* values
   npm run import:wordpress -- path/to/export.xml --dry-run
   npm run import:wordpress -- path/to/export.xml
   ```
Running it again skips anything already imported. Keep the WordPress site until you've checked every photo arrived.
