import { pino, type Logger, type LoggerOptions } from 'pino';
import type { Config } from '../config.js';
import { addressOf } from '../http/client-ip.js';
import { ipGroup } from '../http/ip-group.js';

export type { Logger };

type LoggedRequest = {
  method: string;
  url: string;
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
};

type LoggedNetwork = { ipSalt: string; trustCloudflare: boolean };

export function requestSerializer({ ipSalt, trustCloudflare }: LoggedNetwork) {
  return (request: LoggedRequest) => {
    const address = addressOf(request.headers ?? {}, request.ip, trustCloudflare);
    return {
      method: request.method,
      url: request.url,
      network: address ? ipGroup(address, ipSalt).slice(0, 12) : null,
    };
  };
}

export function buildLoggerOptions(
  config: Pick<Config, 'env' | 'logLevel'>,
  network?: LoggedNetwork,
): LoggerOptions {
  const serializers = network === undefined ? {} : { serializers: { req: requestSerializer(network) } };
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
