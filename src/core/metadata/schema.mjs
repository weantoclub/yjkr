import { invalidMetadata } from '../../utils/errors.mjs';

/** Canonical front-matter field names supported by the metadata schema. */
export const METADATA_FIELDS = Object.freeze([
  'title',
  'year',
  'column',
  'topic',
  'source',
  'slug',
  'status',
]);

export const METADATA_SCHEMA_VERSION = 1;
export const FRONTMATTER_DELIMITER = '---';
export const DEFAULT_STATUS = 'draft';
export const ALLOWED_STATUSES = Object.freeze(['draft', 'normalized', 'published', 'archived']);

/** Minimum and maximum plausible publication years (inclusive). */
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;

/** Characters rejected in slug components and title-derived file names. */
export const ILLEGAL_SLUG_CHARS_RE = /[\\/:*?"<>|\x00-\x1f]/;
