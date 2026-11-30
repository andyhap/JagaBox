import { ApiError } from './errors'

/** For a route that uses `parse: 'json'`, which ignores the Content-Type header. */
export function assertJsonRequest(request: Request): void {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? ''
  if (!/^application\/json\s*(;|$)/.test(contentType)) {
    throw new ApiError(415, 'unsupported_media_type', 'Send the request as JSON.')
  }
}

/** The header is trusted only when configured, because a client can send any header it likes. */
export function clientIpOf(
  request: Request,
  socketAddress: string | undefined,
  trustedProxyIpHeader: string | undefined,
): string {
  return (trustedProxyIpHeader ? request.headers.get(trustedProxyIpHeader) : socketAddress) ?? 'unknown'
}

/**
 * Reads a JSON body of at most `maxBytes`, stopping as soon as the limit is passed, so a
 * large or chunked body is never read whole. Answers 415, 413, or 400 like the other routes.
 */
export async function readJsonBody(request: Request, maxBytes: number): Promise<unknown> {
  assertJsonRequest(request)
  const tooLarge = () => new ApiError(413, 'payload_too_large', 'The request body is too large.')

  const declared = Number(request.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) throw tooLarge()

  const chunks: Uint8Array[] = []
  let size = 0
  if (request.body) {
    const reader = request.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw tooLarge()
      }
      chunks.push(value)
    }
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new ApiError(400, 'invalid_body', 'The request body is not valid.')
  }
}
