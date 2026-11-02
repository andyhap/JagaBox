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
