import { describe, expect, it } from 'vitest'
import { DemoSessionEndedError, errorMessage, normalizeDetails, UnauthorizedError } from './errors.js'

describe('errors', () => {
  it('reads a message from anything thrown', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom')
    expect(errorMessage('plain')).toBe('plain')
    expect(errorMessage(42)).toBe('42')
  })

  it('turns Ajv errors into dotted field paths and keeps field errors as they are', () => {
    expect(
      normalizeDetails([
        { instancePath: '/preferences/timeZone', message: 'must be string', params: {} },
        { instancePath: '', message: 'must have required property', params: { missingProperty: 'email' } },
        { path: 'file', message: 'Empty file' },
        'ignored',
      ]),
    ).toEqual([
      { path: 'preferences.timeZone', message: 'must be string' },
      { path: 'email', message: 'must have required property' },
      { path: 'file', message: 'Empty file' },
    ])
    expect(normalizeDetails([])).toBeUndefined()
    expect(normalizeDetails('nope')).toBeUndefined()
  })

  it('answers an ended demo session with 401 and one message everywhere', () => {
    const error = new DemoSessionEndedError()
    expect(error).toBeInstanceOf(UnauthorizedError)
    expect(error.status).toBe(401)
    expect(error.message).toBe('Your demo session has ended. Start a new one.')
  })
})
