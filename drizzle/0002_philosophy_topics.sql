-- Philosophy section sub-topics (menu: Philosophy → Womanhood & Society, Mind & Body, Science & Belief).
INSERT INTO "topics" ("slug", "name", "description", "category", "position") VALUES
  ('womanhood-society', 'Womanhood & Society', '', 'philosophy', 1),
  ('mind-body', 'Mind & Body', '', 'philosophy', 2),
  ('science-belief', 'Science & Belief', '', 'philosophy', 3)
ON CONFLICT ("slug") DO UPDATE SET "category" = 'philosophy';
