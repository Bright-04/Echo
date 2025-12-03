-- Add current user as OWNER of existing server
INSERT INTO server_members ("id", "userId", "serverId", "role", "joinedAt")
VALUES (
  (SELECT substr(md5(random()::text), 1, 25)),
  'cmipt7l8r0000ec5aeyselzr3',
  'cmippyaxc00a7choynuly4blo',
  'OWNER',
  NOW()
);

-- Verify
SELECT * FROM server_members WHERE "userId" = 'cmipt7l8r0000ec5aeyselzr3';
