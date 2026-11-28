-- The site's menu sections and their sub-topics. These are part of the site's structure
-- (they appear in the navigation), not demo content, so every deployment gets them.
INSERT INTO "topics" ("slug", "name", "description", "category", "position") VALUES
  ('nutrition', 'Nutrition', '', 'nourish', 1),
  ('recipes', 'Recipes', '', 'nourish', 2),
  ('food-wellness', 'Food & Wellness', '', 'nourish', 3),
  ('yoga', 'Yoga', '', 'soothe', 1),
  ('pcos', 'PCOS Management', '', 'soothe', 2),
  ('wellness', 'Wellness Practices', '', 'soothe', 3),
  ('self-love', 'Self-Love', '', 'love', 1),
  ('self-care', 'Self-Care', '', 'love', 2),
  ('growth', 'Personal Growth', '', 'love', 3)
ON CONFLICT ("slug") DO NOTHING;
