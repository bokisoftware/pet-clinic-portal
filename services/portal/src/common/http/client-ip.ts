import type { FastifyRequest } from 'fastify';

type Headers = Record<string, string | string[] | undefined>;

export function addressOf(
  headers: Headers,
  ip: string | undefined,
  trustCloudflare: boolean,
): string | undefined {
  const forwarded = headers['cf-connecting-ip'];
  if (trustCloudflare && typeof forwarded === 'string' && forwarded.length > 0) return forwarded.trim();
  return ip;
}

export function clientIp(request: FastifyRequest, trustCloudflare: boolean): string {
  return addressOf(request.headers, request.ip, trustCloudflare) ?? request.ip;
}
