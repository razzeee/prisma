import { getDMMF } from '@prisma/internals'
import { getDatabaseComments } from '../utils/getDatabaseComments'

describe('getDatabaseComments', () => {
  it('should generate comments for postgresql', async () => {
    const datamodel = `
      datasource db {
        provider = "postgresql"
      }

      /// Model comment
      model User {
        /// Field comment
        id    Int     @id @default(autoincrement())
        /// Another field comment
        email String  @unique
        name  String?
      }

      /// Enum comment
      enum Role {
        USER
        ADMIN
      }
    `
    const dmmf = await getDMMF({ datamodel })
    const comments = getDatabaseComments(dmmf, 'postgresql')

    expect(comments).toEqual([
      'COMMENT ON TABLE "User" IS \'Model comment\';',
      'COMMENT ON COLUMN "User"."id" IS \'Field comment\';',
      'COMMENT ON COLUMN "User"."email" IS \'Another field comment\';',
      'COMMENT ON TYPE "Role" IS \'Enum comment\';',
    ])
  })

  it('should handle dbName and schema', async () => {
    const datamodel = `
      datasource db {
        provider = "postgresql"
        schemas  = ["auth"]
      }

      generator client {
        provider        = "prisma-client-js"
        previewFeatures = ["multiSchema"]
      }

      /// Model comment
      model User {
        id    Int     @id
        /// Field comment
        email String  @map("user_email")

        @@map("users")
        @@schema("auth")
      }
    `
    const dmmf = await getDMMF({ datamodel })
    const comments = getDatabaseComments(dmmf, 'postgresql')

    expect(comments).toEqual([
      'COMMENT ON TABLE "auth"."users" IS \'Model comment\';',
      'COMMENT ON COLUMN "auth"."users"."user_email" IS \'Field comment\';',
    ])
  })

  it('should return empty array for unsupported provider', async () => {
    const datamodel = `
      datasource db {
        provider = "sqlite"
      }

      /// Model comment
      model User {
        id Int @id
      }
    `
    const dmmf = await getDMMF({ datamodel })
    const comments = getDatabaseComments(dmmf, 'sqlite')

    expect(comments).toEqual([])
  })

  it('should handle multiline comments', async () => {
    const datamodel = `
      datasource db {
        provider = "postgresql"
      }

      /// Model comment
      /// Line 2
      model User {
        id Int @id
      }
    `
    const dmmf = await getDMMF({ datamodel })
    const comments = getDatabaseComments(dmmf, 'postgresql')

    expect(comments).toEqual([
      'COMMENT ON TABLE "User" IS \'Model comment\nLine 2\';',
    ])
  })
})
