/** A migration that drifts from the schema can lose an index or a column without any error. */
import { execSync } from 'child_process';

it('gives the database exactly what the Prisma schema describes', () => {
  const diff = execSync(
    `npx prisma migrate diff --from-url "${process.env.DATABASE_URL}" --to-schema-datamodel prisma/schema.prisma`,
    { encoding: 'utf8' },
  );
  expect(diff).toContain('No difference detected.');
}, 30_000);
