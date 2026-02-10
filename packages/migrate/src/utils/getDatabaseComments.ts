import type * as DMMF from '@prisma/dmmf'

export function getDatabaseComments(dmmf: DMMF.Document, provider: string | undefined): string[] {
  if (provider !== 'postgresql' && provider !== 'postgres' && provider !== 'cockroachdb') {
    return []
  }

  const statements: string[] = []

  for (const model of dmmf.datamodel.models) {
    const tableName = model.dbName ?? model.name
    const schemaName = model.schema
    const quotedTableName = schemaName ? `"${schemaName}"."${tableName}"` : `"${tableName}"`

    if (model.documentation) {
      statements.push(escapePostgresComment('TABLE', quotedTableName, model.documentation))
    }

    for (const field of model.fields) {
      if (field.documentation) {
        const columnName = field.dbName ?? field.name
        statements.push(escapePostgresComment('COLUMN', `${quotedTableName}."${columnName}"`, field.documentation))
      }
    }
  }

  for (const enumType of dmmf.datamodel.enums) {
    if (enumType.documentation) {
      const enumName = enumType.dbName ?? enumType.name
      // TODO: enums can also have @@schema
      statements.push(escapePostgresComment('TYPE', `"${enumName}"`, enumType.documentation))
    }
  }

  return statements
}

function escapePostgresComment(type: 'TABLE' | 'COLUMN' | 'TYPE', name: string, comment: string): string {
  const escapedComment = comment.replace(/'/g, "''")
  return `COMMENT ON ${type} ${name} IS '${escapedComment}';`
}
