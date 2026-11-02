import { describe, expect, spyOn, test } from 'bun:test'
import { t } from 'elysia'
import { createApp } from './app'
import { ApiError } from './lib/errors'
import type { ErrorBody } from './lib/errors'

const app = createApp()
  .post('/test/login', () => 'ok', {
    body: t.Object({ email: t.String(), password: t.String({ minLength: 12 }) }),
  })
  .get('/test/forbidden', () => {
    throw new ApiError(403, 'forbidden', 'You do not have access.')
  })
  .get('/test/crash', () => {
    throw new Error('connection to postgresql://user:secret@host failed')
  })

const post = (body: string) =>
  app.handle(
    new Request('http://localhost/test/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    }),
  )

const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

describe('smoke routes', () => {
  test('GET /health responds', async () => {
    const response = await app.handle(new Request('http://localhost/health'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', service: 'jagabox-api' })
  })
})

describe('error shape', () => {
  test('validation errors name the field without echoing the value', async () => {
    const response = await post(JSON.stringify({ email: 'you@example.com', password: 'hunter2' }))
    const text = await response.text()
    const { error } = JSON.parse(text) as ErrorBody

    expect(response.status).toBe(422)
    expect(error.code).toBe('validation_failed')
    expect(error.fields?.password).toBeString()
    expect(text).not.toContain('hunter2')
  })

  test('malformed JSON uses the same shape', async () => {
    const response = await post('{not json')
    expect(response.status).toBe(400)
    expect((await errorOf(response)).code).toBe('invalid_body')
  })

  test('unknown routes use the same shape', async () => {
    const response = await app.handle(new Request('http://localhost/nope'))
    expect(response.status).toBe(404)
    expect((await errorOf(response)).code).toBe('not_found')
  })

  test('ApiError keeps its status and code', async () => {
    const response = await app.handle(new Request('http://localhost/test/forbidden'))
    expect(response.status).toBe(403)
    expect(await errorOf(response)).toEqual({ code: 'forbidden', message: 'You do not have access.' })
  })

  test('unexpected errors hide their message from the response and the log', async () => {
    const log = spyOn(console, 'error').mockImplementation(() => {})
    const response = await app.handle(new Request('http://localhost/test/crash'))
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(text).not.toContain('secret')
    expect(log.mock.calls.flat().join(' ')).not.toContain('secret')
    log.mockRestore()
  })
})
