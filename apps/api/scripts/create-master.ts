// One-time server command that creates the first Master account:
//   bun run master:create --name "Full Name" --email you@example.com
// The password is read from the terminal, never from an argument, so it stays out
// of shell history. Piped input is accepted with one line each for password and confirmation.
import { parseArgs } from 'node:util'
import { createPrismaClient } from '../src/lib/db'
import { readEnv } from '../src/lib/env'
import { createMaster, MasterBootstrapError } from '../src/services/master-bootstrap'

function readHiddenLine(label: string): Promise<string> {
  const { stdin, stdout } = process
  stdout.write(label)
  stdin.setRawMode(true)
  stdin.resume()
  stdin.setEncoding('utf8')

  return new Promise((resolve, reject) => {
    let value = ''

    const finish = (settle: () => void) => {
      stdin.off('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      stdout.write('\n')
      settle()
    }

    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === '\u0003') return finish(() => reject(new MasterBootstrapError('Cancelled.')))
        if (character === '\r' || character === '\n') return finish(() => resolve(value))
        if (character === '\u007f' || character === '\b') value = value.slice(0, -1)
        else value += character
      }
    }

    stdin.on('data', onData)
  })
}

async function readPasswords(): Promise<[string, string]> {
  if (process.stdin.isTTY) {
    const password = await readHiddenLine('Password: ')
    return [password, await readHiddenLine('Confirm password: ')]
  }
  const [password = '', confirmation = ''] = (await Bun.stdin.text()).split(/\r?\n/)
  return [password, confirmation]
}

async function main() {
  const { values } = parseArgs({
    options: { name: { type: 'string' }, email: { type: 'string' } },
  })
  if (!values.name || !values.email) {
    throw new MasterBootstrapError('Usage: bun run master:create --name "Full Name" --email you@example.com')
  }

  const db = createPrismaClient(readEnv().databaseUrl)
  try {
    const [password, confirmation] = await readPasswords()
    if (password !== confirmation) throw new MasterBootstrapError('The passwords do not match.')

    await createMaster(db, { name: values.name, email: values.email, password })
    console.log('Master account created.')
  } finally {
    await db.$disconnect()
  }
}

try {
  await main()
} catch (error) {
  console.error(error instanceof MasterBootstrapError ? error.message : 'Could not create the Master account.')
  process.exitCode = 1
}
