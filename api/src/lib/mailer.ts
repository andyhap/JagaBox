const RESEND_URL = 'https://api.resend.com/emails'
const SENDER = 'SmartSafe <no-reply@malp.web.id>'
const SEND_TIMEOUT_MS = 10_000

export type RecoveryEmail = { to: string; code: string }
export type RecoveryMailer = (message: RecoveryEmail) => Promise<void>

/** Carries only the status, so a log line can never include the address or code. */
export class MailDeliveryError extends Error {
  constructor(readonly status: number) {
    super(`Resend responded with status ${status}.`)
    this.name = 'MailDeliveryError'
  }
}

export function createResendMailer(apiKey: string, send: typeof fetch = fetch): RecoveryMailer {
  return async ({ to, code }) => {
    const response = await send(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: SENDER,
        to: [to],
        subject: 'Your SmartSafe verification code',
        text: [
          `Your SmartSafe verification code is ${code}.`,
          'It expires in 10 minutes. Never share this code with anyone.',
          'If you did not ask to reset your password, you can ignore this email.',
        ].join('\n\n'),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    })
    if (!response.ok) throw new MailDeliveryError(response.status)
  }
}
