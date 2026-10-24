/** Shared constants for the content toolchain. */
export const SCHEMA_VERSION = 1;
export const INDEX_SCHEMA_VERSION = 1;
export const CONFIG_VERSION = 1;
export const ID_PREFIX = 'art-';
export const ID_HEX_LENGTH = 12;
export const MANIFEST_FILENAME = 'manifest.json';
export const ARTICLES_DIR = 'content/articles';
export const DEFAULT_CONFIG_FILE = 'config/toolchain.json';
export const CHECKMARK = '✅';
export const DEFAULT_SORT_LOCALE = 'zh-Hans-CN';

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
