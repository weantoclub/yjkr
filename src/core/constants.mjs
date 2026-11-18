/** Shared constants for the content toolchain. */
export const SCHEMA_VERSION = 1;
export const INDEX_SCHEMA_VERSION = 1;
export const NAVIGATION_SCHEMA_VERSION = 1;
export const BUILD_STATE_SCHEMA_VERSION = 1;
export const CONFIG_VERSION = 1;
export const ID_PREFIX = 'art-';
export const ID_HEX_LENGTH = 12;
export const MANIFEST_FILENAME = 'manifest.json';
export const ARTICLES_DIR = 'content/articles';
export const DEFAULT_CONFIG_FILE = 'config/toolchain.json';
export const CHECKMARK = '✅';
export const DEFAULT_SORT_LOCALE = 'zh-Hans-CN';
export const DEFAULT_GENERATED_DIR = 'docs/generated';
export const DEFAULT_NAVIGATION_FILE = 'docs/generated/navigation.json';
export const DEFAULT_CATEGORY_INDEX_FILE = 'docs/generated/categories/index.json';
export const DEFAULT_BUILD_STATE_FILE = 'docs/generated/.build-state.json';

export const ARTICLE_ID_RE = /^art-[0-9a-f]{12,}$/;
export const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

export const ALLOWED_INDEX_FIELDS = [
  'id',
  'title',
  'source',
  'category',
  'path',
  'sha256',
  'size',
  'originalFilename',
];

/** Hard limits guarding reads against empty/oversized/corrupt inputs. */
export const LIMITS = Object.freeze({
  MAX_FILE_BYTES: 8 * 1024 * 1024,
  MAX_CONFIG_BYTES: 256 * 1024,
  MAX_MANIFEST_BYTES: 16 * 1024 * 1024,
  MAX_ARTICLE_BYTES: 4 * 1024 * 1024,
  MAX_REPORT_BYTES: 64 * 1024 * 1024,
  MAX_ARTICLES: 100000,
});

/** Stable machine-readable error codes used by ToolchainError and structured logs. */
export const ERROR_CODES = Object.freeze({
  TOOLCHAIN_ERROR: 'TOOLCHAIN_ERROR',
  INVALID_ARGS: 'INVALID_ARGS',
  INVALID_CONFIG: 'INVALID_CONFIG',
  INVALID_MANIFEST: 'INVALID_MANIFEST',
  INVALID_PATH: 'INVALID_PATH',
  INVALID_METADATA: 'INVALID_METADATA',
  EMPTY_FILE: 'EMPTY_FILE',
  INVALID_ENCODING: 'INVALID_ENCODING',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  MISSING_MANIFEST_ENTRY: 'MISSING_MANIFEST_ENTRY',
  DUPLICATE_SLUG: 'DUPLICATE_SLUG',
  BROKEN_LINK: 'BROKEN_LINK',
  BROKEN_ANCHOR: 'BROKEN_ANCHOR',
  INVALID_LINK: 'INVALID_LINK',
  IO_ERROR: 'IO_ERROR',
});

/** Process exit codes grouped by failure class. */
export const EXIT_CODES = Object.freeze({
  OK: 0,
  UNKNOWN: 1,
  USAGE: 2,
  CONFIG: 3,
  PATH: 4,
  MANIFEST: 5,
  METADATA: 6,
  CONTENT: 7,
  NOT_FOUND: 8,
  DUPLICATE: 9,
  IO: 10,
});

/** Map each domain error code to its CLI exit code. */
export const ERROR_EXIT_CODES = Object.freeze({
  [ERROR_CODES.INVALID_ARGS]: EXIT_CODES.USAGE,
  [ERROR_CODES.INVALID_CONFIG]: EXIT_CODES.CONFIG,
  [ERROR_CODES.INVALID_MANIFEST]: EXIT_CODES.MANIFEST,
  [ERROR_CODES.INVALID_PATH]: EXIT_CODES.PATH,
  [ERROR_CODES.INVALID_METADATA]: EXIT_CODES.METADATA,
  [ERROR_CODES.EMPTY_FILE]: EXIT_CODES.CONTENT,
  [ERROR_CODES.INVALID_ENCODING]: EXIT_CODES.CONTENT,
  [ERROR_CODES.FILE_TOO_LARGE]: EXIT_CODES.CONTENT,
  [ERROR_CODES.FILE_NOT_FOUND]: EXIT_CODES.NOT_FOUND,
  [ERROR_CODES.MISSING_MANIFEST_ENTRY]: EXIT_CODES.NOT_FOUND,
  [ERROR_CODES.DUPLICATE_SLUG]: EXIT_CODES.DUPLICATE,
  [ERROR_CODES.BROKEN_LINK]: EXIT_CODES.CONTENT,
  [ERROR_CODES.BROKEN_ANCHOR]: EXIT_CODES.CONTENT,
  [ERROR_CODES.INVALID_LINK]: EXIT_CODES.CONTENT,
  [ERROR_CODES.IO_ERROR]: EXIT_CODES.IO,
  [ERROR_CODES.TOOLCHAIN_ERROR]: EXIT_CODES.UNKNOWN,
});
