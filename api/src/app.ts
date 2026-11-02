import { Elysia } from 'elysia'
import { toErrorResponse } from './lib/errors'

const MAX_REQUEST_BODY_BYTES = 1024 * 1024

export function createApp() {
  return new Elysia({ serve: { maxRequestBodySize: MAX_REQUEST_BODY_BYTES } })
    .onError({ as: 'global' }, ({ code, error, set }) => {
      const { status, body } = toErrorResponse(code, error)
      set.status = status
      return body
    })
    .get('/', () => ({
      name: 'SmartSafe API',
      status: 'ok',
      message: 'API is running',
    }))
    .get('/health', () => ({
      status: 'ok',
      service: 'jagabox-api',
    }))
}
