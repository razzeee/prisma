import { Client } from 'pg'

export interface DatabaseComments {
  tables: Record<string, string> // tableName -> comment
  columns: Record<string, Record<string, string>> // tableName -> columnName -> comment
  enums: Record<string, string> // enumName -> comment
}

export async function pullDatabaseComments(connectionString: string, schemas: string[] = ['public']): Promise<DatabaseComments> {
  const client = new Client({
    connectionString,
  })

  try {
    await client.connect()

    const comments: DatabaseComments = {
      tables: {},
      columns: {},
      enums: {},
    }

    // Pull Table Comments
    const tableRes = await client.query(`
      SELECT
        n.nspname AS table_schema,
        c.relname AS table_name,
        obj_description(c.oid) AS table_comment
      FROM
        pg_class c
      JOIN
        pg_namespace n ON n.oid = c.relnamespace
      WHERE
        n.nspname = ANY($1)
        AND c.relkind IN ('r', 'v', 'm');
    `, [schemas])

    for (const row of tableRes.rows) {
      if (row.table_comment) {
        const fullName = schemas.length > 1 ? `${row.table_schema}.${row.table_name}` : row.table_name
        comments.tables[fullName] = row.table_comment
      }
    }

    // Pull Column Comments
    const columnRes = await client.query(`
      SELECT
        cols.table_schema,
        cols.table_name,
        cols.column_name,
        pg_catalog.col_description(c.oid, cols.ordinal_position::int) AS column_comment
      FROM
        information_schema.columns cols
      JOIN
        pg_class c ON c.relname = cols.table_name
      JOIN
        pg_namespace n ON n.oid = c.relnamespace AND n.nspname = cols.table_schema
      WHERE
        cols.table_schema = ANY($1);
    `, [schemas])

    for (const row of columnRes.rows) {
      if (row.column_comment) {
        const tableFullName = schemas.length > 1 ? `${row.table_schema}.${row.table_name}` : row.table_name
        if (!comments.columns[tableFullName]) {
          comments.columns[tableFullName] = {}
        }
        comments.columns[tableFullName][row.column_name] = row.column_comment
      }
    }

    // Pull Enum Comments
    const enumRes = await client.query(`
      SELECT
        n.nspname AS enum_schema,
        t.typname AS enum_name,
        obj_description(t.oid) AS enum_comment
      FROM
        pg_type t
      JOIN
        pg_namespace n ON n.oid = t.relnamespace
      WHERE
        n.nspname = ANY($1)
        AND t.typtype = 'e';
    `, [schemas])

    for (const row of enumRes.rows) {
      if (row.enum_comment) {
        const fullName = schemas.length > 1 ? `${row.enum_schema}.${row.enum_name}` : row.enum_name
        comments.enums[fullName] = row.enum_comment
      }
    }

    return comments
  } finally {
    await client.end()
  }
}

export function injectCommentsIntoSchema(schema: string, comments: DatabaseComments): string {
  const lines = schema.split('\n')
  const result: string[] = []
  let currentModel: string | null = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmedLine = line.trim()

    // Match model or view
    const modelMatch = trimmedLine.match(/^(model|view)\s+(\w+)\s*{/)
    if (modelMatch) {
      currentModel = modelMatch[2]
      const comment = comments.tables[currentModel]
      if (comment) {
        result.push(`/// ${comment.replace(/\n/g, '\n/// ')}`)
      }
    }

    // Match enum
    const enumMatch = trimmedLine.match(/^enum\s+(\w+)\s*{/)
    if (enumMatch) {
      const enumName = enumMatch[1]
      const comment = comments.enums[enumName]
      if (comment) {
        result.push(`/// ${comment.replace(/\n/g, '\n/// ')}`)
      }
    }

    // Match field inside model
    if (currentModel && trimmedLine && !trimmedLine.startsWith('@@') && !trimmedLine.startsWith('//') && !trimmedLine.startsWith('///') && !trimmedLine.includes('{') && !trimmedLine.includes('}')) {
      const fieldMatch = trimmedLine.match(/^(\w+)\s+/)
      if (fieldMatch) {
        const fieldName = fieldMatch[1]
        const comment = comments.columns[currentModel]?.[fieldName]
        if (comment) {
          result.push(`  /// ${comment.replace(/\n/g, '\n  /// ')}`)
        }
      }
    }

    result.push(line)

    if (trimmedLine.endsWith('}')) {
      currentModel = null
    }
  }

  return result.join('\n')
}
