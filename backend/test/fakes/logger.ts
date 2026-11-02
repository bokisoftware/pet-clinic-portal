import type { WarnLogger } from '../../src/common/logger.js';

export type Warning = { fields: unknown; message: string | undefined };

export function recordingLogger(): WarnLogger & { warnings: Warning[] } {
  const warnings: Warning[] = [];
  return {
    warnings,
    warn: (fields: unknown, message?: string) => {
      warnings.push({ fields, message });
    },
  };
}
