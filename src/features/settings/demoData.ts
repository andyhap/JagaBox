// Sample accounts copied from the Settings / Profile design reference. They are
// not real users: profile and account data will come from the backend.

export type AccountRole = 'master' | 'member'

export type DemoAccount = {
  id: string
  fullName: string
  email: string
  role: AccountRole
  status: string
}

// Change `role` to 'member' to preview the read-only view until sign-in exists.
export const demoCurrentAccount: DemoAccount = {
  id: 'sample-master',
  fullName: 'Hikmal',
  email: 'hikmal@example.com',
  role: 'master',
  status: 'Signed in',
}

export const demoAccounts: DemoAccount[] = [
  demoCurrentAccount,
  {
    id: 'sample-member',
    fullName: 'SmartSafe Operator',
    email: 'operator@example.com',
    role: 'member',
    status: 'Member account',
  },
]
