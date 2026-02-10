import { injectCommentsIntoSchema } from '../utils/pullDatabaseComments'

describe('injectCommentsIntoSchema', () => {
  it('should inject table and column comments', () => {
    const schema = `
model User {
  id    Int    @id
  email String @unique
}
`
    const comments = {
      tables: {
        User: 'A user in the system',
      },
      columns: {
        User: {
          id: 'The primary identifier',
          email: 'The user email address',
        },
      },
      enums: {},
    }

    const updatedSchema = injectCommentsIntoSchema(schema, comments)
    expect(updatedSchema).toMatchInlineSnapshot(`
"
/// A user in the system
model User {
  /// The primary identifier
  id    Int    @id
  /// The user email address
  email String @unique
}
"
`)
  })

  it('should inject enum comments', () => {
    const schema = `
enum Role {
  USER
  ADMIN
}
`
    const comments = {
      tables: {},
      columns: {},
      enums: {
        Role: 'The user role',
      },
    }

    const updatedSchema = injectCommentsIntoSchema(schema, comments)
    expect(updatedSchema).toMatchInlineSnapshot(`
"
/// The user role
enum Role {
  USER
  ADMIN
}
"
`)
  })

  it('should handle multiline comments', () => {
    const schema = `
model User {
  id Int @id
}
`
    const comments = {
      tables: {
        User: 'Line 1\nLine 2',
      },
      columns: {
        User: {
          id: 'Column Line 1\nColumn Line 2',
        },
      },
      enums: {},
    }

    const updatedSchema = injectCommentsIntoSchema(schema, comments)
    expect(updatedSchema).toMatchInlineSnapshot(`
"
/// Line 1
/// Line 2
model User {
  /// Column Line 1
  /// Column Line 2
  id Int @id
}
"
`)
  })
})
