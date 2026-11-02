export const MAX_NAME_LENGTH = 100
export const MAX_EMAIL_LENGTH = 254

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function normalizeName(name: string): string {
  return name.trim()
}

/** For recovery, where people retype their name: ignores case and spacing differences. */
export function namesMatch(first: string, second: string): boolean {
  const canonical = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
  return canonical(first) === canonical(second)
}

export function nameError(name: string): string | undefined {
  const normalized = normalizeName(name)
  if (!normalized) return 'Enter a full name.'
  if (normalized.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`
}

export function emailError(email: string): string | undefined {
  const normalized = normalizeEmail(email)
  if (!normalized) return 'Enter an email address.'
  if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalized)) return 'Enter a valid email address.'
}
