/** Prints the score from `results/` as Markdown. Fails if a bug was missed or a result is absent. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECKS, RESULTS, bugs } from './bugs.mjs';

const problems = [];

function failedChecks(id) {
  return CHECKS.flatMap((check) => {
    const file = join(RESULTS, `${id}.${check.id}.json`);
    if (!existsSync(file)) {
      problems.push(`No result for ${id}, ${check.name}`);
      return [];
    }
    const { failed } = JSON.parse(readFileSync(file, 'utf8'));
    return failed.length > 0 ? [{ ...check, failed }] : [];
  });
}

// If a check fails without a bug, its failures say nothing about the bugs.
for (const check of failedChecks('baseline')) {
  problems.push(`${check.name} fails with no bug planted: ${check.failed.join(', ')}`);
}

const rows = bugs().map((bug) => ({ ...bug, caughtBy: failedChecks(bug.id) }));
const caught = rows.filter((row) => row.caughtBy.length > 0);
if (caught.length < rows.length) problems.push(`${rows.length - caught.length} bugs were missed`);

const cell = (text) => text.replaceAll('|', '\\|').replaceAll('<', '&lt;');
console.log(`## Caught ${caught.length} of ${rows.length} seeded bugs\n`);
console.log('| Bug | Caught by |\n| --- | --- |');
for (const { description, caughtBy } of rows) {
  const names = caughtBy.map((check) => check.name).join(', ');
  console.log(`| ${description} | ${names || '**Missed**'} |`);
}
console.log('\n<details><summary>Which tests failed</summary>\n');
for (const { description, caughtBy } of caught) {
  console.log(`- ${description}`);
  for (const { name, failed } of caughtBy) {
    const more = failed.length > 5 ? `, and ${failed.length - 5} more` : '';
    console.log(`  - ${name}: ${cell(failed.slice(0, 5).join('; '))}${more}`);
  }
}
console.log('\n</details>');
if (problems.length > 0) {
  console.log(`\n**Problems**\n\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exitCode = 1;
}
