import { toDiagnostic } from '../errors.mjs';

export const LOG_LEVELS = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
});

/** Sanitize values so structured logs always serialize cleanly to JSON. */
function sanitize(value, depth = 0) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) return { name: value.name, message: value.message, code: value.code ?? null };
  if (depth > 3) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value).slice(0, 50)) {
      out[key] = sanitize(item, depth + 1);
    }
    return out;
  }
  return String(value);
}

/**
 * Create a structured JSON-lines logger.
 * Human-facing success messages go through `io.log`; diagnostics use `io.error`.
 */
export function createLogger({
  level = 'info',
  io = console,
  structured = false,
  now = () => new Date().toISOString(),
} = {}) {
  const threshold = LOG_LEVELS[level] ?? LOG_LEVELS.info;
  const write = (record) => {
    const line = JSON.stringify(record);
    if (record.level === 'error') io.error(line);
    else io.log(line);
  };

  function emit(event, levelName = 'info', message, fields = {}) {
    if ((LOG_LEVELS[levelName] ?? LOG_LEVELS.info) < threshold) return null;
    const record = {
      timestamp: now(),
      level: levelName,
      event,
      message,
      ...sanitize(fields),
    };
    if (structured) write(record);
    else if (levelName === 'error') {
      const suffix = record.code ? `[${record.code}] ` : '';
      const hint = record.hint ? `\nHint: ${record.hint}` : '';
      io.error(`${suffix}${message}${hint}`);
    }
    return record;
  }

  return {
    level,
    structured,
    debug: (event, message, fields) => emit(event, 'debug', message, fields),
    info: (event, message, fields) => emit(event, 'info', message, fields),
    warn: (event, message, fields) => emit(event, 'warn', message, fields),
    error: (event, message, fields) => emit(event, 'error', message, fields),
    logError(error, event = 'command_failed') {
      const diagnostic = toDiagnostic(error);
      return emit(event, 'error', diagnostic.message, {
        code: diagnostic.code,
        hint: diagnostic.hint,
        details: diagnostic.details,
        exitCode: diagnostic.exitCode,
      });
    },
  };
}

/** Format a diagnostic for human-readable CLI output. */
export function formatDiagnostic(error) {
  const diagnostic = toDiagnostic(error);
  const lines = [`${diagnostic.code}: ${diagnostic.message}`];
  if (diagnostic.hint) lines.push(`Hint: ${diagnostic.hint}`);
  if (diagnostic.details && typeof diagnostic.details === 'object') {
    const issues = diagnostic.details.issues;
    if (Array.isArray(issues) && issues.length > 0) {
      lines.push(...issues.map((issue) => `  - ${issue}`));
    }
  }
  return lines.join('\n');
}
