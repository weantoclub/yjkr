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
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Stable keys used in conflict reports. */
export const CONFLICT_CODES = Object.freeze({
  DUPLICATE_SLUG: 'duplicate_slug',
  INVALID_YEAR: 'invalid_year',
  ILLEGAL_CHARACTERS: 'illegal_characters',
  EMPTY_TITLE: 'empty_title',
  MISSING_FRONTMATTER: 'missing_frontmatter',
  INVALID_FRONTMATTER: 'invalid_frontmatter',
  INVALID_STATUS: 'invalid_status',
  PROTECTED_PATH: 'protected_path',
});

/** Validate a single publication year; returns null when absent. */
export function validateYear(value, { minYear = MIN_YEAR, maxYear = MAX_YEAR } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const text = typeof value === 'number' ? String(value) : String(value).trim();
  if (!/^\d{4}$/.test(text)) {
    return { valid: false, value: text, reason: 'year must be a four-digit number' };
  }
  const year = Number(text);
  if (year < minYear || year > maxYear) {
    return {
      valid: false,
      value: text,
      reason: `year ${year} is outside the supported range ${minYear}-${maxYear}`,
    };
  }
  return { valid: true, value: year };
}

/** Validate a slug against the portable lowercase kebab-case rule. */
export function validateSlug(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return { valid: false, value: String(value ?? ''), reason: 'slug must be a non-empty string' };
  }
  const slug = value.trim();
  if (ILLEGAL_SLUG_CHARS_RE.test(slug)) {
    return { valid: false, value: slug, reason: 'slug contains illegal characters' };
  }
  if (!SLUG_RE.test(slug)) {
    return {
      valid: false,
      value: slug,
      reason: 'slug must be lowercase kebab-case letters and digits',
    };
  }
  return { valid: true, value: slug };
}
