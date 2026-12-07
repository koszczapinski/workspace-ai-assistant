import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as schema from '../src/lib/schema';
import { renderSchemaDoc } from '../src/lib/schema-doc';

/**
 * `npm run db:docs` writes docs/schema.md; `--check` writes nothing and fails when the file differs
 * from the schema. An optional path argument replaces docs/schema.md. Needs no database.
 */
const args = process.argv.slice(2);
const check = args.includes('--check');
const file = args.find(arg => !arg.startsWith('--')) ?? 'docs/schema.md';
const generated = renderSchemaDoc(schema);

if (!check) {
  writeFileSync(file, generated);
} else if (!existsSync(file) || readFileSync(file, 'utf8') !== generated) {
  console.error(`${file} is out of date with src/lib/schema.ts. Run npm run db:docs and commit the result.`);
  process.exitCode = 1;
}
