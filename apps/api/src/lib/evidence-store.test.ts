import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readEvidenceDir } from './env'
import { ApiError } from './errors'
import { EvidenceStore, STORAGE_KEY_PATTERN } from './evidence-store'

const dirs: string[] = []
const tempDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'jagabox-evidence-'))
  dirs.push(dir)
  return dir
}

afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

const ID = '3f2c1b0a-9e8d-4c7b-a6f5-e4d3c2b1a090'
const OTHER_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const RECEIVED = new Date('2026-12-01T03:04:05Z')
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])

/** Every file under the directory, as paths relative to it. */
const filesIn = async (dir: string) =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort()

describe('readEvidenceDir', () => {
  test('requires an absolute path', () => {
    expect(readEvidenceDir({ EVIDENCE_DIR: ' /var/lib/smartsafe/evidence/ ' })).toBe('/var/lib/smartsafe/evidence')
    expect(() => readEvidenceDir({})).toThrow('EVIDENCE_DIR is required')
    expect(() => readEvidenceDir({ EVIDENCE_DIR: '  ' })).toThrow('EVIDENCE_DIR is required')
    expect(() => readEvidenceDir({ EVIDENCE_DIR: '/absolute/path/to/private/evidence' })).toThrow('EVIDENCE_DIR is required')
    expect(() => readEvidenceDir({ EVIDENCE_DIR: 'evidence' })).toThrow('absolute')
    expect(() => readEvidenceDir({ EVIDENCE_DIR: './evidence' })).toThrow('absolute')
  })
})

describe('EvidenceStore', () => {
  test('open creates a private directory and removes half-written files', async () => {
    const dir = join(await tempDir(), 'evidence')
    await mkdir(join(dir, '.incoming'), { recursive: true })
    await writeFile(join(dir, '.incoming', `${ID}.part`), 'half')

    const store = await EvidenceStore.open(dir)
    expect(store.dir).toBe(dir)
    expect(await readdir(join(dir, '.incoming'))).toEqual([])

    const fresh = join(await tempDir(), 'new', 'evidence')
    await EvidenceStore.open(fresh)
    expect((await stat(fresh)).mode & 0o777).toBe(0o700)
  })

  test('open refuses a path that is a file', async () => {
    const file = join(await tempDir(), 'file')
    await writeFile(file, 'x')
    await expect(EvidenceStore.open(file)).rejects.toThrow()
  })

  test('the key is <yyyy>/<mm>/<id>.jpg in UTC, from a server-made id only', async () => {
    const store = new EvidenceStore(await tempDir())
    expect(store.keyFor(ID, RECEIVED)).toBe(`2026/12/${ID}.jpg`)
    expect(store.keyFor(ID, new Date('2026-12-31T23:30:00-01:00'))).toBe(`2027/01/${ID}.jpg`)
    expect(STORAGE_KEY_PATTERN.test(store.keyFor(ID, RECEIVED))).toBe(true)
    for (const id of ['../../etc/passwd', ID.toUpperCase(), `${ID}/x`, '']) {
      expect(() => store.keyFor(id, RECEIVED)).toThrow()
    }
  })

  test('refuses any path that is not a key inside the directory', async () => {
    const dir = await tempDir()
    const store = new EvidenceStore(dir)
    expect(store.pathOf(`2026/12/${ID}.jpg`)).toBe(join(dir, '2026', '12', `${ID}.jpg`))
    for (const key of [
      '../outside.jpg',
      `../2026/12/${ID}.jpg`,
      `/etc/2026/12/${ID}.jpg`,
      `2026/12/../../${ID}.jpg`,
      `2026/12/${ID}.png`,
      `2026/12/${ID}.jpg/`,
      `2026\\12\\${ID}.jpg`,
      '2026/12/------------------------------------.jpg/../../x',
    ]) {
      expect(() => store.pathOf(key)).toThrow('Not an evidence storage key.')
    }
    await expect(store.read('../secret.jpg')).rejects.toThrow()
    await expect(store.remove('../secret.jpg')).rejects.toThrow()
  })

  test('put stores the file with mode 0600 and leaves no partial file', async () => {
    const dir = await tempDir()
    const store = await EvidenceStore.open(dir)
    const key = store.keyFor(ID, RECEIVED)

    expect(await store.put(key, bytes, async () => true)).toBe(true)
    expect(await filesIn(dir)).toEqual([key])
    expect((await stat(store.pathOf(key))).mode & 0o777).toBe(0o600)
    expect((await stat(join(dir, '2026', '12'))).mode & 0o777).toBe(0o700)
    expect(new Uint8Array(await readFile(store.pathOf(key)))).toEqual(bytes)
    expect(await store.read(key)).toEqual(Buffer.from(bytes))
  })

  test('a duplicate leaves only the first file', async () => {
    const dir = await tempDir()
    const store = await EvidenceStore.open(dir)
    const first = store.keyFor(ID, RECEIVED)
    const second = store.keyFor(OTHER_ID, RECEIVED)

    expect(await store.put(first, bytes, async () => true)).toBe(true)
    expect(await store.put(second, bytes, async () => false)).toBe(false)
    expect(await filesIn(dir)).toEqual([first])
  })

  test('a failed transaction leaves no file and passes the error on', async () => {
    const dir = await tempDir()
    const store = await EvidenceStore.open(dir)
    const key = store.keyFor(ID, RECEIVED)

    const failure = new Error('transaction failed')
    await expect(
      store.put(key, bytes, async () => {
        expect(await filesIn(dir)).toEqual([key])
        throw failure
      }),
    ).rejects.toBe(failure)
    expect(await filesIn(dir)).toEqual([])
  })

  test('a write that cannot happen answers 503 without the path', async () => {
    const dir = await tempDir()
    const store = await EvidenceStore.open(dir)
    const key = store.keyFor(ID, RECEIVED)
    // A file where the year folder should be.
    await writeFile(join(dir, '2026'), 'x')

    let commits = 0
    const error = await store
      .put(key, bytes, async () => {
        commits += 1
        return true
      })
      .catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 503, code: 'storage_unavailable' })
    expect((error as Error).message).not.toContain(dir)
    expect(commits).toBe(0)
    expect(await readdir(join(dir, '.incoming'))).toEqual([])
  })

  test('assertSpace answers 503 below the free-space floor', async () => {
    const dir = await tempDir()
    await expect(new EvidenceStore(dir, { minFreeBytes: 1 }).assertSpace()).resolves.toBeUndefined()

    const error = await new EvidenceStore(dir, { minFreeBytes: Number.MAX_SAFE_INTEGER })
      .assertSpace()
      .catch((caught: unknown) => caught)
    expect(error).toMatchObject({ status: 503, code: 'storage_unavailable' })
    expect((error as Error).message).not.toContain(dir)
  })

  test('remove and read treat a missing file as gone', async () => {
    const store = await EvidenceStore.open(await tempDir())
    const key = store.keyFor(ID, RECEIVED)
    expect(await store.read(key)).toBeUndefined()
    await expect(store.remove(key)).resolves.toBeUndefined()
  })

  test('removeMonthsBefore removes month folders a month past the cutoff', async () => {
    const dir = await tempDir()
    const store = await EvidenceStore.open(dir)
    for (const [year, month] of [
      ['2026', '07'],
      ['2026', '08'],
      ['2026', '09'],
      ['2025', '12'],
    ] as const) {
      await mkdir(join(dir, year, month), { recursive: true })
      await writeFile(join(dir, year, month, `${ID}.jpg`), 'x')
    }

    // Cutoff in October: September is kept, August and older go.
    expect(await store.removeMonthsBefore(new Date('2026-10-15T00:00:00Z'))).toBe(3)
    expect(await filesIn(dir)).toEqual([`2026/09/${ID}.jpg`])
    expect(await readdir(dir)).not.toContain('2025')
  })
})
