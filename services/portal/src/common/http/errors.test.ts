import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import {
  createErrorHandler,
  DemoSessionEndedError,
  errorMessage,
  ajvFieldErrors,
  NotFoundError,
  UnauthorizedError,
  UpstreamError,
  type ServerErrorContext,
} from './errors.js';

describe('errors', () => {
  it('reads a message from anything thrown', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('plain')).toBe('plain');
    expect(errorMessage(42)).toBe('42');
  });

  it('turns Ajv errors into dotted field paths', () => {
    expect(
      ajvFieldErrors([
        {
          keyword: 'type',
          instancePath: '/preferences/timeZone',
          schemaPath: '',
          message: 'must be string',
          params: {},
        },
        {
          keyword: 'required',
          instancePath: '',
          schemaPath: '',
          message: 'must have required property',
          params: { missingProperty: 'email' },
        },
        { keyword: 'x', instancePath: '/a', schemaPath: '', params: {} },
      ]),
    ).toEqual([
      { path: 'preferences.timeZone', message: 'must be string' },
      { path: 'email', message: 'must have required property' },
      { path: 'a', message: 'Not a valid value' },
    ]);
  });

  it('answers an ended demo session with 401 and one message everywhere', () => {
    const error = new DemoSessionEndedError();
    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error.status).toBe(401);
    expect(error.message).toBe('Your demo session has ended. Start a new one.');
  });
});

describe('createErrorHandler', () => {
  it('reports server errors with the route and status, never client errors', async () => {
    const reported: { error: unknown; context: ServerErrorContext }[] = [];
    const app = Fastify({ logger: false });
    app.setErrorHandler(createErrorHandler((error, context) => reported.push({ error, context })));
    app.get('/crash/:id', async () => {
      throw new Error('boom');
    });
    app.get('/upstream', async () => {
      throw new UpstreamError();
    });
    app.get('/missing', async () => {
      throw new NotFoundError();
    });
    await app.ready();
    expect((await app.inject({ method: 'GET', url: '/missing' })).statusCode).toBe(404);
    expect(reported).toEqual([]);
    expect((await app.inject({ method: 'GET', url: '/crash/42?token=secret' })).statusCode).toBe(500);
    expect((await app.inject({ method: 'GET', url: '/upstream' })).statusCode).toBe(502);
    expect(
      reported.map((entry) => [errorMessage(entry.error), entry.context.route, entry.context.status]),
    ).toEqual([
      ['boom', '/crash/:id', 500],
      ['This is not available right now. Try again in a minute.', '/upstream', 502],
    ]);
    expect(reported[0]?.context.method).toBe('GET');
    await app.close();
  });
});
