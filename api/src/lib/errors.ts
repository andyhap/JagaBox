export type ErrorBody = {
  error: {
    code: string
    message: string
    fields?: Record<string, string>
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function validationError(fields: Record<string, string>): ApiError {
  return new ApiError(422, 'validation_failed', 'Check the submitted values.', fields)
}

type ValidationIssue = { path?: string; message?: string }

// Only the path and rule are kept: Elysia's default output echoes the submitted
// value, which could be a password.
function validationFields(error: unknown): Record<string, string> {
  const issues = (error as { all?: ValidationIssue[] }).all ?? []
  const fields: Record<string, string> = {}
  for (const { path, message } of issues) {
    const field = path?.replace(/^\//, '') || 'body'
    fields[field] ??= message ?? 'Invalid value.'
  }
  return fields
}

export function toErrorResponse(code: string | number, error: unknown): { status: number; body: ErrorBody } {
  if (error instanceof ApiError) {
    const { status, code: errorCode, message, fields } = error
    return { status, body: { error: { code: errorCode, message, ...(fields && { fields }) } } }
  }

  switch (code) {
    case 'VALIDATION':
      return {
        status: 422,
        body: {
          error: {
            code: 'validation_failed',
            message: 'Check the submitted values.',
            fields: validationFields(error),
          },
        },
      }
    case 'PARSE':
      return { status: 400, body: { error: { code: 'invalid_body', message: 'The request body is not valid.' } } }
    case 'NOT_FOUND':
      return { status: 404, body: { error: { code: 'not_found', message: 'The resource was not found.' } } }
    default:
      // The error name is enough to start: messages can carry query values.
      console.error(`Unhandled API error: ${error instanceof Error ? error.name : typeof error}`)
      return { status: 500, body: { error: { code: 'internal_error', message: 'Something went wrong.' } } }
  }
}
