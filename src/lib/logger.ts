/**
 * Centralized Logger for Production-Grade Diagnostics
 * In production, this can forward to Sentry, Datadog, or custom analytics.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogPayload {
  context?: string;
  data?: unknown;
  error?: Error | unknown;
}

const IS_DEV = import.meta.env.DEV;

export const logger = {
  debug(message: string, payload?: LogPayload) {
    if (IS_DEV) {
      console.debug(`[DEBUG] ${payload?.context ? `[${payload.context}] ` : ''}${message}`, payload?.data ?? '');
    }
  },

  info(message: string, payload?: LogPayload) {
    if (IS_DEV) {
      console.info(`[INFO] ${payload?.context ? `[${payload.context}] ` : ''}${message}`, payload?.data ?? '');
    }
  },

  warn(message: string, payload?: LogPayload) {
    console.warn(`[WARN] ${payload?.context ? `[${payload.context}] ` : ''}${message}`, payload?.data ?? '', payload?.error ?? '');
  },

  error(message: string, payload?: LogPayload) {
    console.error(`[ERROR] ${payload?.context ? `[${payload.context}] ` : ''}${message}`, payload?.error ?? '', payload?.data ?? '');
  },
};

