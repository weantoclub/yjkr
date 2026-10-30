/** Unified metadata schema, front-matter parsing and normalization exports. */
export {
  ALLOWED_STATUSES,
  CONFLICT_CODES,
  DEFAULT_STATUS,
  FRONTMATTER_DELIMITER,
  ILLEGAL_SLUG_CHARS_RE,
  MAX_YEAR,
  METADATA_FIELDS,
  METADATA_SCHEMA_VERSION,
  MIN_YEAR,
  SLUG_RE,
  createMetadata,
  validateMetadata,
  validateSlug,
  validateYear,
} from './schema.mjs';
export {
  parseFrontmatter,
  readMetadata,
  stringifyFrontmatter,
  writeFrontmatter,
} from './frontmatter.mjs';
export {
  buildArticleMetadata,
  extractTitle,
  inferFromFilename,
  makeSlug,
  parseArticleFilename,
  stableSlugFromHash,
} from './parse.mjs';
export {
  DEFAULT_REPORT_FILE,
  NORMALIZE_REPORT_VERSION,
  annotateManifest,
  normalizeCorpus,
  normalizeEntry,
} from './normalize.mjs';
