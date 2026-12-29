-- A channel with a long history. If the API ever returns all of it again, the
-- load test goes over its limit.
INSERT INTO "Message" (id, "channelId", "authorId", content, "createdAt")
SELECT
  'load-' || n,
  (SELECT id FROM "Channel" WHERE name = 'general' ORDER BY "createdAt" LIMIT 1),
  (SELECT id FROM "User" WHERE username = 'bob'),
  'history ' || n,
  timestamp '2020-01-01' + n * interval '1 minute'
FROM generate_series(1, 20000) AS n
ON CONFLICT (id) DO NOTHING;
ANALYZE "Message";
