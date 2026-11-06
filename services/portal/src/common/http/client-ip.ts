import type { FastifyRequest } from 'fastify';

export function clientIp(request: FastifyRequest, trustCloudflare: boolean): string {
  const forwarded = request.headers['cf-connecting-ip'];
  if (trustCloudflare && typeof forwarded === 'string' && forwarded.length > 0) return forwarded.trim();
  return request.ip;
}
