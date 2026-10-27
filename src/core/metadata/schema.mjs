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

/** Validate a complete metadata object; throws ToolchainError on bad shapes. */
export function validateMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw invalidMetadata('Metadata must be a plain object');
  }
  for (const key of Object.keys(metadata)) {
    if (!METADATA_FIELDS.includes(key) && key !== 'schemaVersion') {
      throw invalidMetadata(`Unsupported metadata field: ${key}`);
    }
  }
  for (const key of ['title', 'column', 'topic', 'source', 'slug', 'status']) {
    if (metadata[key] !== undefined && metadata[key] !== null && typeof metadata[key] !== 'string') {
      throw invalidMetadata(`Metadata "${key}" must be a string`);
    }
  }
  if (metadata.title !== undefined && !metadata.title?.trim()) {
    throw invalidMetadata('Metadata "title" must not be empty');
  }
  if (metadata.year !== undefined && metadata.year !== null) {
    const result = validateYear(metadata.year);
    if (!result.valid) throw invalidMetadata(result.reason, { year: result.value });
  }
  if (metadata.slug !== undefined && metadata.slug !== null) {
    const result = validateSlug(metadata.slug);
    if (!result.valid) throw invalidMetadata(result.reason, { slug: result.value });
  }
  if (metadata.status !== undefined && !ALLOWED_STATUSES.includes(metadata.status)) {
    throw invalidMetadata(
      `Invalid status "${String(metadata.status)}" (allowed: ${ALLOWED_STATUSES.join(', ')})`,
    );
  }
  return metadata;
}

/** Create a normalized metadata object with all schema fields present. */
export function createMetadata(overrides = {}) {
  return {
    schemaVersion: METADATA_SCHEMA_VERSION,
    title: overrides.title ?? '',
    year: overrides.year ?? null,
    column: overrides.column ?? null,
    topic: overrides.topic ?? null,
    source: overrides.source ?? null,
    slug: overrides.slug ?? '',
    status: overrides.status ?? DEFAULT_STATUS,
  };
}
