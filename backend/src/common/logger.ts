import { pino, type Logger, type LoggerOptions } from 'pino'
import type { Config } from './config.js'

export type { Logger }

export function buildLoggerOptions(config: Pick<Config, 'env' | 'logLevel'>): LoggerOptions {
  if (config.env === 'development') {
    return {
      level: config.logLevel,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    }
  }
  return { level: config.logLevel }
}

export function createLogger(config: Pick<Config, 'env' | 'logLevel'>, name: string): Logger {
  return pino({ ...buildLoggerOptions(config), name })
}
