import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { emailError, nameError } from '../lib/accounts'
import { validationError } from '../lib/errors'
import { sessionGuard } from '../lib/session-guard'
import { createMember, deactivateMember, listAccounts } from '../services/accounts'

type Account = Awaited<ReturnType<typeof listAccounts>>[number]

function accountView({ id, name, email, role, mustChangePassword, tempPasswordExpiresAt, createdAt }: Account) {
  return {
    id,
    name,
    email,
    role,
    must_change_password: mustChangePassword,
    temp_password_expires_at: tempPasswordExpiresAt?.toISOString() ?? null,
    created_at: createdAt.toISOString(),
  }
}

export function accountRoutes(db: PrismaClient) {
  return new Elysia({ prefix: '/api/v1/accounts' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get('/', async () => ({ accounts: (await listAccounts(db)).map(accountView) }), { session: 'master' })
    .post(
      '/',
      async ({ auth, body, set }) => {
        const fields: Record<string, string> = {}
        const nameProblem = nameError(body.name)
        const emailProblem = emailError(body.email)
        if (nameProblem) fields.name = nameProblem
        if (emailProblem) fields.email = emailProblem
        if (Object.keys(fields).length > 0) throw validationError(fields)

        const { account, temporaryPassword } = await createMember(db, auth.session.user.id, body)
        set.status = 201
        return { account: accountView(account), temporary_password: temporaryPassword }
      },
      { session: 'master', body: t.Object({ name: t.String(), email: t.String() }) },
    )
    .delete(
      '/:accountId',
      async ({ auth, params, set }) => {
        await deactivateMember(db, auth.session.user.id, params.accountId)
        set.status = 204
      },
      { session: 'master', params: t.Object({ accountId: t.String({ format: 'uuid' }) }) },
    )
}
