const NativeRequest = globalThis.Request;

function acceptsSignal(signal: AbortSignal): boolean {
  try {
    new NativeRequest('http://localhost/', { signal });
    return true;
  } catch {
    return false;
  }
}

function compatibleInit(init: RequestInit | undefined): RequestInit | undefined {
  if (!init?.signal || acceptsSignal(init.signal)) return init;
  const { signal: _signal, ...rest } = init;
  return rest;
}

class SignalTolerantRequest extends NativeRequest {
  static override [Symbol.hasInstance](value: unknown): boolean {
    return value instanceof NativeRequest;
  }

  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(typeof input === 'string' ? new URL(input, globalThis.location.href) : input, compatibleInit(init));
  }
}

globalThis.Request = SignalTolerantRequest;
