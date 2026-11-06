import { ERROR_CODES, ERROR_EXIT_CODES, EXIT_CODES, LIMITS } from '../core/constants.mjs';

export { ERROR_CODES, EXIT_CODES };

/**
 * Domain error carrying a stable machine-readable code, structured details,
 * a remediation hint and a deterministic CLI exit code.
 */
export class ToolchainError extends Error {
  constructor(message, code = ERROR_CODES.TOOLCHAIN_ERROR, details = null, hint = null) {
    super(message);
    this.name = 'ToolchainError';
    this.code = code;
    if (details !== null) this.details = details;
    if (hint !== null) this.hint = hint;
    this.exitCode = ERROR_EXIT_CODES[code] ?? EXIT_CODES.UNKNOWN;
  }
}

export function invalidConfig(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_CONFIG,
    details,
    'Fix config/toolchain.json and re-run with --config <file> to validate.',
  );
}

export function invalidManifest(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_MANIFEST,
    details,
    'Run "node src/cli/main.mjs verify" for the full list of issues, then repair content/manifest.json or the article files.',
  );
}

export function invalidPath(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_PATH,
    details,
    'Use project-relative paths inside the configured root; remove ".." segments and absolute prefixes.',
  );
}

export function invalidMetadata(message, details = null) {
  return new ToolchainError(message, 'INVALID_METADATA', details);
}

export function isToolchainError(error) {
  return error instanceof ToolchainError;
}
