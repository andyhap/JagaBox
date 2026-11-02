import { emailError } from './loginForm'

export const CODE_LENGTH = 6

export type CodeRequestErrors = Partial<Record<'name' | 'email', string>>
export type VerificationErrors = Partial<Record<'email' | 'code', string>>

// Name and email go to the request-code operation; the code is verified separately.
export function validateCodeRequest({ name, email }: { name: string; email: string }): CodeRequestErrors {
  const errors: CodeRequestErrors = {}
  if (!name.trim()) errors.name = 'Enter your full name.'
  const emailMessage = emailError(email)
  if (emailMessage) errors.email = emailMessage
  return errors
}

export function codeError(code: string): string | undefined {
  if (!code) return 'Enter the 6-digit code from your email.'
  if (code.length !== CODE_LENGTH) return 'The verification code has 6 digits.'
}

// The API finds the code through the email, so verifying needs both.
export function validateVerification({ email, code }: { email: string; code: string }): VerificationErrors {
  const errors: VerificationErrors = {}
  const emailMessage = emailError(email)
  if (emailMessage) errors.email = emailMessage
  const codeMessage = codeError(code)
  if (codeMessage) errors.code = codeMessage
  return errors
}

// Keeps only digits (pasted codes often carry spaces or dashes) and caps the length.
export function sanitizeCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, CODE_LENGTH)
}
