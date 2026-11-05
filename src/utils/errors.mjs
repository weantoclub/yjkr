import { ERROR_CODES, ERROR_EXIT_CODES, EXIT_CODES, LIMITS } from '../core/constants.mjs';

export { ERROR_CODES, EXIT_CODES };

/**
 * Domain error carrying a stable machine-readable code and optional details.
 * CLI catches these to produce concise diagnostics and non-zero exit codes.
 */
export class ToolchainError extends Error {
  constructor(message, code = 'TOOLCHAIN_ERROR', details = null) {
    super(message);
    this.name = 'ToolchainError';
    this.code = code;
    if (details !== null) this.details = details;
  }
}

export function invalidConfig(message, details = null) {
  return new ToolchainError(message, 'INVALID_CONFIG', details);
}

export function invalidManifest(message, details = null) {
  return new ToolchainError(message, 'INVALID_MANIFEST', details);
}

export function invalidPath(message, details = null) {
  return new ToolchainError(message, 'INVALID_PATH', details);
}

export function invalidMetadata(message, details = null) {
  return new ToolchainError(message, 'INVALID_METADATA', details);
}

export function isToolchainError(error) {
  return error instanceof ToolchainError;
}
