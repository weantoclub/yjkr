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
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_METADATA,
    details,
    'Check the "---" front-matter block fields (title, year, slug, status) and retry.',
  );
}

export function invalidArgs(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_ARGS,
    details,
    'Run "node src/cli/main.mjs help" to see supported commands and options.',
  );
}

export function fileNotFound(filePath, label = 'file') {
  return new ToolchainError(
    `${label} not found: ${filePath}`,
    ERROR_CODES.FILE_NOT_FOUND,
    { filePath, label },
    `Create ${filePath} or pass --root <dir> pointing to the directory that contains it.`,
  );
}

export function emptyFile(filePath, label = 'file') {
  return new ToolchainError(
    `${label} is empty: ${filePath}`,
    ERROR_CODES.EMPTY_FILE,
    { filePath, label },
    `Remove ${filePath} or populate it with valid content before running the toolchain.`,
  );
}

export function invalidEncoding(filePath, label = 'file', details = {}) {
  return new ToolchainError(
    `${label} is not valid UTF-8: ${filePath}${details.byteOffset !== undefined ? ` (byte offset ${details.byteOffset})` : ''}`,
    ERROR_CODES.INVALID_ENCODING,
    { filePath, label, ...details },
    `Re-encode ${filePath} as UTF-8 (without UTF-16 BOM) and retry.`,
  );
}

export function fileTooLarge(filePath, size, maxBytes = LIMITS.MAX_FILE_BYTES, label = 'file') {
  return new ToolchainError(
    `${label} exceeds the ${maxBytes}-byte limit (${size} bytes): ${filePath}`,
    ERROR_CODES.FILE_TOO_LARGE,
    { filePath, label, size, maxBytes },
    `Split ${filePath} into smaller files or raise the limit in config/toolchain.json (build.maxFileBytes).`,
  );
}

export function missingManifestEntry(entryPath, details = {}) {
  return new ToolchainError(
    `Manifest references a missing article: ${entryPath}`,
    ERROR_CODES.MISSING_MANIFEST_ENTRY,
    { entryPath, ...details },
    `Restore ${entryPath} or remove its entry from content/manifest.json, then run "node src/cli/main.mjs verify".`,
  );
}

export function duplicateSlug(slug, paths = []) {
  return new ToolchainError(
    `Duplicate slug "${slug}"${paths.length ? ` across: ${paths.join(', ')}` : ''}`,
    ERROR_CODES.DUPLICATE_SLUG,
    { slug, paths },
    'Give each article a unique "slug:" front-matter field or run normalize to generate collision-free slugs.',
  );
}

export function brokenLink(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.BROKEN_LINK,
    details,
    'Fix or remove the internal link, or set build.navigation.brokenLink to "report"/"ignore".',
  );
}

export function brokenAnchor(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.BROKEN_ANCHOR,
    details,
    'Add the target heading or fix the #anchor, or set build.navigation.brokenAnchor to "report"/"ignore".',
  );
}

export function invalidLink(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.INVALID_LINK,
    details,
    'Use a project-relative Markdown link without escaping the root, or set build.navigation.brokenLink to "ignore".',
  );
}

export function ioError(message, details = null) {
  return new ToolchainError(
    message,
    ERROR_CODES.IO_ERROR,
    details,
    'Check file permissions and available disk space, then retry the command.',
  );
}

export function isToolchainError(error) {
  return error instanceof ToolchainError;
}

/** Attach a custom hint to any error while retaining its code and exit code. */
export function withHint(error, hint) {
  if (isToolchainError(error)) {
    return new ToolchainError(error.message, error.code, error.details, hint);
  }
  return new ToolchainError(error.message, ERROR_CODES.TOOLCHAIN_ERROR, null, hint);
}

/** Convert any thrown value into a structured diagnostic record. */
export function toDiagnostic(error) {
  if (isToolchainError(error)) {
    return {
      code: error.code,
      message: error.message,
      hint: error.hint,
      details: error.details,
      exitCode: error.exitCode,
    };
  }
  return {
    code: ERROR_CODES.TOOLCHAIN_ERROR,
    message: error instanceof Error ? error.message : String(error),
    hint: 'Check the input files and configuration; re-run with --verbose for a stack trace.',
    details: null,
    exitCode: EXIT_CODES.UNKNOWN,
  };
}
