import { constants } from 'node:fs'
import { access, mkdir, open, readdir, readFile, rename, rm, rmdir, stat, statfs, unlink } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { ApiError } from './errors'

// Alarm photos on the server's disk (ticket JB-005). The directory is private: never under a
// path the reverse proxy serves, and included in the backup. A file's name is made by the
// server from the row id, never taken from the board.

/** `<yyyy>/<mm>/<uuid>.jpg`, the same rule as evidence_photos_storage_key_check. */
export const STORAGE_KEY_PATTERN = /^\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Uploads are refused below this much free space, so photos never fill the disk the
// database also lives on.
export const MIN_FREE_BYTES = 1024 * 1024 * 1024

const INCOMING = '.incoming'
const DIR_MODE = 0o700
const FILE_MODE = 0o600

const isMissing = (error: unknown) => (error as { code?: unknown } | null)?.code === 'ENOENT'

// No path in the message: it would tell a caller where the server keeps its files.
const storageUnavailable = () => new ApiError(503, 'storage_unavailable', 'The photo cannot be stored right now.')

export type EvidenceStoreOptions = { minFreeBytes?: number }

export class EvidenceStore {
  readonly dir: string
  private readonly minFreeBytes: number

  constructor(dir: string, { minFreeBytes = MIN_FREE_BYTES }: EvidenceStoreOptions = {}) {
    this.dir = resolve(dir)
    this.minFreeBytes = minFreeBytes
  }

  /**
   * Creates the directory if needed, checks that the API can write to it, and removes files
   * left half-written by a crash. The API calls this once at startup.
   */
  static async open(dir: string, options?: EvidenceStoreOptions): Promise<EvidenceStore> {
    const store = new EvidenceStore(dir, options)
    await mkdir(join(store.dir, INCOMING), { recursive: true, mode: DIR_MODE })
    if (!(await stat(store.dir)).isDirectory()) throw new Error('EVIDENCE_DIR is not a directory.')
    try {
      await access(store.dir, constants.R_OK | constants.W_OK | constants.X_OK)
    } catch {
      throw new Error('EVIDENCE_DIR is not writable by the API.')
    }
    for (const name of await readdir(join(store.dir, INCOMING))) {
      if (name.endsWith('.part')) await rm(join(store.dir, INCOMING, name), { force: true })
    }
    return store
  }

  /** The key of a new photo, from its row id and the server's receive time (UTC). */
  keyFor(id: string, receivedAt: Date): string {
    if (!UUID_PATTERN.test(id)) throw new Error('Evidence id must be a lowercase UUID.')
    const year = String(receivedAt.getUTCFullYear()).padStart(4, '0')
    const month = String(receivedAt.getUTCMonth() + 1).padStart(2, '0')
    return `${year}/${month}/${id}.jpg`
  }

  /** The absolute path of a key. Refuses anything that is not a key or leaves the directory. */
  pathOf(key: string): string {
    if (!STORAGE_KEY_PATTERN.test(key)) throw new Error('Not an evidence storage key.')
    const path = resolve(this.dir, key)
    if (!path.startsWith(this.dir + sep)) throw new Error('Not an evidence storage key.')
    return path
  }

  /** 503 when the disk has less free space than the floor, or cannot be read. */
  async assertSpace(): Promise<void> {
    let free: number
    try {
      const stats = await statfs(this.dir)
      free = Number(stats.bavail) * Number(stats.bsize)
    } catch {
      throw storageUnavailable()
    }
    if (!(free >= this.minFreeBytes)) throw storageUnavailable()
  }

  /**
   * Writes the file, then runs `commit` (the database transaction). The file is removed again
   * when `commit` throws or returns false (a duplicate), so a file on disk always has a row.
   */
  async put(key: string, bytes: Uint8Array, commit: () => Promise<boolean>): Promise<boolean> {
    const path = this.pathOf(key)
    const id = key.slice(-40, -4)
    const partial = join(this.dir, INCOMING, `${id}.part`)

    try {
      await mkdir(join(this.dir, INCOMING), { recursive: true, mode: DIR_MODE })
      await mkdir(resolve(path, '..'), { recursive: true, mode: DIR_MODE })
      const file = await open(partial, 'wx', FILE_MODE)
      try {
        await file.writeFile(bytes)
        await file.sync()
      } finally {
        await file.close()
      }
      await rename(partial, path)
    } catch {
      await rm(partial, { force: true })
      throw storageUnavailable()
    }

    let stored = false
    try {
      stored = await commit()
    } finally {
      if (!stored) await this.remove(key)
    }
    return stored
  }

  /** The photo's bytes, or undefined when the file is gone. */
  async read(key: string): Promise<Uint8Array | undefined> {
    try {
      return await readFile(this.pathOf(key))
    } catch (error) {
      if (isMissing(error)) return undefined
      throw error
    }
  }

  /** Removes the file. A file that is already gone is not an error. */
  async remove(key: string): Promise<void> {
    try {
      await unlink(this.pathOf(key))
    } catch (error) {
      if (!isMissing(error)) throw error
    }
  }

  /**
   * Removes month folders that end before `cutoff` by more than a month, with any file left in
   * them (a file whose row is gone). Returns how many folders were removed.
   */
  async removeMonthsBefore(cutoff: Date): Promise<number> {
    const lastKept = cutoff.getUTCFullYear() * 12 + cutoff.getUTCMonth() - 1
    let removed = 0
    for (const year of await this.list(this.dir)) {
      if (!/^\d{4}$/.test(year)) continue
      const yearDir = join(this.dir, year)
      for (const month of await this.list(yearDir)) {
        if (!/^\d{2}$/.test(month)) continue
        if (Number(year) * 12 + Number(month) - 1 >= lastKept) continue
        await rm(join(yearDir, month), { recursive: true, force: true })
        removed += 1
      }
      // Only an empty year folder goes.
      await rmdir(yearDir).catch(() => undefined)
    }
    return removed
  }

  private async list(dir: string): Promise<string[]> {
    try {
      return await readdir(dir)
    } catch (error) {
      if (isMissing(error)) return []
      throw error
    }
  }
}
