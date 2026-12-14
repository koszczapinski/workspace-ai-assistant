/**
 * Renders the committed database schema document (docs/schema.md) from the Drizzle schema module,
 * without a database. The output depends only on the schema: no timestamps, and tables and
 * constraints are sorted by name, so check mode can compare it byte for byte.
 */
import { is, SQL } from 'drizzle-orm';
import { getTableConfig, PgDialect, PgEnumColumn, PgTable, type IndexedColumn, type PgColumn } from 'drizzle-orm/pg-core';

import type { TableDomain } from './schema-domain';

type TableConfig = ReturnType<typeof getTableConfig>;

const dialect = new PgDialect();

const byName = <T>(name: (item: T) => string) => (a: T, b: T) => (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0);
const code = (value: string) => `\`${value}\``;
const codeList = (values: readonly string[]) => values.map(code).join(', ');
// Inlined, so that a changed interpolated value changes the document instead of hiding behind $1.
const renderSql = (value: SQL) => dialect.sqlToQuery(value.inlineParams()).sql;

function renderType(column: PgColumn): string {
  const values = is(column, PgEnumColumn) ? ` (${codeList(column.enum.enumValues)})` : '';
  return `${code(column.getSQLType())}${values}`;
}

function renderDefault(column: PgColumn): string {
  if (column.generatedIdentity) return `identity (${column.generatedIdentity.type === 'always' ? 'always' : 'by default'})`;
  if (column.generated) {
    const as: unknown = typeof column.generated.as === 'function' ? column.generated.as() : column.generated.as;
    return `generated: ${code(is(as, SQL) ? renderSql(as) : String(as))}`;
  }
  const value: unknown = column.default;
  if (value === undefined) return '';
  if (is(value, SQL)) return code(renderSql(value));
  if (typeof value === 'string') return code(`'${value.replaceAll("'", "''")}'`);
  return code(JSON.stringify(value));
}

function primaryKeyColumns(table: TableConfig): string[] {
  const composite = table.primaryKeys.flatMap(key => key.columns.map(column => column.name));
  return composite.length ? composite : table.columns.filter(column => column.primary).map(column => column.name);
}

/** Column sets the database keeps unique, other than the primary key. */
function uniqueSets(table: TableConfig): { name: string; columns: string[] }[] {
  return [
    ...table.columns.filter(column => column.isUnique).map(column => ({ name: column.uniqueName!, columns: [column.name] })),
    ...table.uniqueConstraints.map(unique => ({ name: unique.getName()!, columns: unique.columns.map(column => column.name) })),
  ].sort(byName(unique => unique.name));
}

function foreignKeys(table: TableConfig) {
  return table.foreignKeys
    .map(key => {
      const reference = key.reference();
      return {
        columns: reference.columns.map(column => column.name),
        foreignTable: getTableConfig(reference.foreignTable).name,
        foreignColumns: reference.foreignColumns.map(column => column.name),
        required: reference.columns.every(column => column.notNull),
        onDelete: key.onDelete ?? 'no action',
        onUpdate: key.onUpdate ?? 'no action',
      };
    })
    .sort(byName(key => key.columns.join()));
}

function indexes(table: TableConfig) {
  return table.indexes
    .map(({ config }) => ({
      name: config.name!,
      unique: config.unique,
      method: config.method ?? 'btree',
      columns: config.columns.map(column => (is(column, SQL) ? renderSql(column) : (column as IndexedColumn).name!)),
      // The columns with whatever differs from the Postgres defaults: operator class and ordering.
      terms: config.columns.map(column => {
        if (is(column, SQL)) return renderSql(column);
        const { name, indexConfig } = column as IndexedColumn;
        const descending = indexConfig.order === 'desc';
        // Drizzle fills in `nulls last` unasked, so only an explicit `nulls first` is meaningful.
        return [name, indexConfig.opClass, descending && 'desc', indexConfig.nulls === 'first' && 'nulls first']
          .filter(Boolean).join(' ');
      }),
      where: config.where ? renderSql(config.where) : undefined,
    }))
    .sort(byName(index => index.name));
}

/** Column sets that allow one row per value: the primary key, unique constraints and unique indexes without a filter. */
function uniqueColumnSets(table: TableConfig): string[][] {
  return [
    primaryKeyColumns(table),
    ...uniqueSets(table).map(set => set.columns),
    ...indexes(table).filter(index => index.unique && !index.where).map(index => index.columns),
  ].filter(columns => columns.length > 0);
}

function diagram(tables: TableConfig[]): string {
  const entities = tables.map(table => {
    const primary = primaryKeyColumns(table);
    const foreign = foreignKeys(table).flatMap(key => key.columns);
    const unique = uniqueColumnSets(table).filter(columns => columns.length === 1).flat();
    const columns = table.columns.map(column => {
      const keys = [
        primary.includes(column.name) && 'PK',
        foreign.includes(column.name) && 'FK',
        !primary.includes(column.name) && unique.includes(column.name) && 'UK',
      ].filter(Boolean).join(', ');
      // A Mermaid attribute type is one word, without commas.
      return `    ${column.getSQLType().replace(/[^\w()[\]]+/g, '_')} ${column.name}${keys ? ` ${keys}` : ''}`;
    });
    return `  ${table.name} {\n${columns.join('\n')}\n  }`;
  });

  const relationships = tables.flatMap(table => {
    const unique = uniqueColumnSets(table);
    return foreignKeys(table).map(key => {
      const oneToOne = unique.some(columns => columns.every(column => key.columns.includes(column)));
      const parent = key.required ? '||' : '|o';
      const child = oneToOne ? 'o|' : 'o{';
      return `  ${key.foreignTable} ${parent}--${child} ${table.name} : "${key.columns.join('_')}"`;
    });
  });

  return ['erDiagram', ...entities, ...relationships].join('\n');
}

function listBlock(title: string, items: string[]): string[] {
  return items.length ? [`**${title}**`, items.map(item => `- ${item}`).join('\n')] : [];
}

function tableSection(table: TableConfig, domain: TableDomain): string {
  const rows = table.columns.map(column => {
    const cells = [code(column.name), renderType(column), column.notNull ? 'no' : 'yes', renderDefault(column)];
    return `| ${cells.join(' | ')} |`.replace(/ {2}\|$/, ' |');
  });

  return [
    `## ${table.name}`,
    `Domain term: **${domain.term}**\n\n${domain.access}`,
    ['| Column | Type | Nullable | Default |', '| --- | --- | --- | --- |', ...rows].join('\n'),
    `Primary key: ${codeList(primaryKeyColumns(table))}`,
    ...listBlock('Foreign keys', foreignKeys(table).map(key =>
      `${codeList(key.columns)} → ${codeList(key.foreignColumns.map(column => `${key.foreignTable}.${column}`))}, on delete ${key.onDelete}${key.onUpdate === 'no action' ? '' : `, on update ${key.onUpdate}`}`)),
    ...listBlock('Unique constraints', uniqueSets(table).map(set => `${code(set.name)}: ${codeList(set.columns)}`)),
    ...listBlock('Indexes', indexes(table).map(index =>
      `${code(index.name)}${index.unique ? ' (unique)' : ''}: ${codeList(index.terms)}${index.method === 'btree' ? '' : ` using ${index.method}`}${index.where ? ` where ${code(index.where)}` : ''}`)),
    ...listBlock('CHECK constraints', table.checks
      .map(constraint => ({ name: constraint.name, sql: renderSql(constraint.value) }))
      .sort(byName(constraint => constraint.name))
      .map(constraint => `${code(constraint.name)}: ${code(constraint.sql)}`)),
  ].join('\n\n');
}

/**
 * @param schema the schema module; exports that are not tables are ignored.
 * @param domain the glossary term and access rule of each table, by table name.
 * @throws when a table has no entry in `domain`.
 */
export function renderSchemaDoc(schema: Record<string, unknown>, domain: Record<string, TableDomain>): string {
  const tables = Object.values(schema)
    .filter((value): value is PgTable => is(value, PgTable))
    .map(table => getTableConfig(table))
    .sort(byName(table => table.name));

  const unmapped = tables.filter(table => !domain[table.name]).map(table => table.name);
  if (unmapped.length) {
    throw new Error(`No domain mapping for table ${unmapped.map(code).join(', ')}. Add it to SCHEMA_DOMAIN in src/lib/schema-domain.ts.`);
  }

  return [
    '# Database schema',
    'Generated from `src/lib/schema.ts` by `npm run db:docs`. Do not edit it by hand.',
    `\`\`\`mermaid\n${diagram(tables)}\n\`\`\``,
    ...tables.map(table => tableSection(table, domain[table.name]!)),
  ].join('\n\n') + '\n';
}
