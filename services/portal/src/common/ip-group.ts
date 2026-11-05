import { createHash } from 'node:crypto';
import { isIPv4, isIPv6 } from 'node:net';

const IPV6_GROUP_HEXTETS = 4;
const MAPPED_V4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i;

function expandIpv6(ip: string): string[] {
  const [head = '', tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = ip.includes('::') && tail ? tail.split(':') : [];
  const missing = 8 - left.length - right.length;
  const middle = ip.includes('::') ? Array.from({ length: missing }, () => '0') : [];
  return [...left, ...middle, ...right].map((part) => part.padStart(4, '0'));
}

export function ipNetwork(ip: string): string {
  const mapped = MAPPED_V4.exec(ip);
  if (mapped?.[1]) return mapped[1];
  if (isIPv4(ip)) return ip;
  if (isIPv6(ip)) return `${expandIpv6(ip).slice(0, IPV6_GROUP_HEXTETS).join(':')}::/64`;
  return 'unknown';
}

export function ipGroup(ip: string, salt: string): string {
  return createHash('sha256')
    .update(`${salt}|${ipNetwork(ip)}`)
    .digest('hex')
    .slice(0, 32);
}
