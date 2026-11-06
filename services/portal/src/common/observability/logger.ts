import { pino, type Logger, type LoggerOptions } from 'pino';
import type { Config } from '../config.js';
import { ipGroup } from '../http/ip-group.js';

export type { Logger };

type LoggedRequest = { method: string; url: string; ip?: string };

export function requestSerializer(ipSalt: string) {
  return (request: LoggedRequest) => ({
    method: request.method,
    url: request.url,
    network: request.ip ? ipGroup(request.ip, ipSalt).slice(0, 12) : null,
  });
}

export function buildLoggerOptions(config: Pick<Config, 'env' | 'logLevel'>, ipSalt?: string): LoggerOptions {
  const serializers = ipSalt === undefined ? {} : { serializers: { req: requestSerializer(ipSalt) } };
  if (config.env === 'development') {
    return {
      ...serializers,
      level: config.logLevel,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    };
  }
  return { ...serializers, level: config.logLevel };
}

export function createLogger(config: Pick<Config, 'env' | 'logLevel'>, name: string): Logger {
  return pino({ ...buildLoggerOptions(config), name });
}

export type WarnLogger = Pick<Logger, 'warn'>;

export const silentLogger: WarnLogger = { warn: () => undefined };
