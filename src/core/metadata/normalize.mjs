import fs from 'node:fs';
import { CONFLICT_CODES, ALLOWED_STATUSES, createMetadata, validateMetadata, validateSlug, validateYear } from './schema.mjs';
import { parseFrontmatter, stringifyFrontmatter, writeFrontmatter } from './frontmatter.mjs';
import { buildArticleMetadata, extractTitle, inferFromFilename, makeSlug, stableSlugFromHash } from './parse.mjs';
import { invalidManifest, invalidMetadata } from '../../utils/errors.mjs';
import { formatJson } from '../../utils/json.mjs';
import { ensureDir, resolveFromRoot, toPosix } from '../../utils/paths.mjs';

export const NORMALIZE_REPORT_VERSION = 1;
export const DEFAULT_REPORT_FILE = 'content/metadata-report.json';

/** Build front-matter metadata plus conflict diagnostics for one corpus entry. */
export function normalizeEntry({
  content,
  entry,
  columns = [],
  titleMarker = '✅',
  existingSlugs = new Set(),
  existingPaths = new Set(),
  allowWrite = false,
}) {
  const filename = entry.originalFilename ?? entry.path.split('/').pop();
  const parsed = parseFrontmatter(content);
  const inferred = inferFromFilename(filename, { marker: titleMarker });
  const legacy = buildArticleMetadata({
    content: parsed.body,
    filename,
    marker: titleMarker,
    manifestEntry: entry,
  });
  const issues = [];

  const recordIssue = (code, message, extra = {}) => {
    issues.push({ code, message, path: entry.path, id: entry.id, originalFilename: filename, ...extra });
  };

  if (!parsed.hasFrontmatter) {
    recordIssue(
      CONFLICT_CODES.MISSING_FRONTMATTER,
      'Article has no front-matter; legacy metadata will be inferred',
    );
  }
  for (const error of parsed.errors) {
    recordIssue(CONFLICT_CODES.INVALID_FRONTMATTER, error);
  }

  const rawFields = parsed.fields;
  const yearRaw = rawFields.year ?? entry.year ?? inferred.year;
  let year = null;
  if (yearRaw !== undefined && yearRaw !== null && yearRaw !== '') {
    const yearResult = validateYear(yearRaw);
    if (yearResult.valid) {
      year = yearResult.value;
    } else {
      recordIssue(CONFLICT_CODES.INVALID_YEAR, yearResult.reason, { value: yearResult.value });
    }
  } else if (inferred.yearConflict) {
    recordIssue(CONFLICT_CODES.INVALID_YEAR, 'Unable to infer a valid year from filename', {
      value: filename,
    });
  }

  const columnRaw = rawFields.column ?? entry.column ?? inferred.column;
  let column = columnRaw || null;
  if (column && columns.length > 0 && !columns.includes(column)) {
    recordIssue(CONFLICT_CODES.ILLEGAL_CHARACTERS, `Column "${column}" is not in the known column list`, {
      field: 'column',
      value: column,
    });
  }

  const title = (rawFields.title ?? entry.title ?? legacy.title ?? inferred.titleFromFilename).trim();
  if (!title) {
    recordIssue(CONFLICT_CODES.EMPTY_TITLE, 'Unable to determine a non-empty title');
  }
  const topic = rawFields.topic ?? inferred.topic ?? title;
  const source = rawFields.source ?? entry.source ?? inferred.source;
  const status = rawFields.status ?? ALLOWED_STATUSES[1];
  if (!ALLOWED_STATUSES.includes(status)) {
    recordIssue(CONFLICT_CODES.INVALID_STATUS, `Invalid status "${status}"`, { value: status });
  }

  let slug = (rawFields.slug ?? inferred.slug ?? '').trim();
  if (!slug) {
    slug = title ? makeSlug(title, year) : stableSlugFromHash(entry.sha256 ?? entry.id ?? filename);
  }
  const slugResult = validateSlug(slug);
  if (!slugResult.valid) {
    recordIssue(CONFLICT_CODES.ILLEGAL_CHARACTERS, slugResult.reason, { field: 'slug', value: slug });
    slug = stableSlugFromHash(entry.sha256 ?? entry.id ?? filename);
  }
  if (existingSlugs.has(slug)) {
    recordIssue(CONFLICT_CODES.DUPLICATE_SLUG, `Duplicate slug "${slug}"`, { slug });
    slug = `${slug}-${String(entry.id ?? entry.sha256 ?? 'x').slice(-6)}`;
  }
  existingSlugs.add(slug);

  for (const illegal of inferred.illegalCharacters) {
    recordIssue(CONFLICT_CODES.ILLEGAL_CHARACTERS, 'Filename contains illegal characters', {
      field: 'originalFilename',
      value: illegal,
    });
  }

  const targetPath = toPosix(`${slug}.md`);
  let writePath = null;
  if (existingPaths.has(targetPath)) {
    recordIssue(CONFLICT_CODES.PROTECTED_PATH, `Target path already exists and was not overwritten: ${targetPath}`, {
      path: targetPath,
    });
  } else if (allowWrite) {
    writePath = targetPath;
    existingPaths.add(targetPath);
  }

  const metadata = createMetadata({
    title,
    year,
    column,
    topic,
    source,
    slug,
    status: ALLOWED_STATUSES.includes(status) ? status : ALLOWED_STATUSES[0],
  });

  return {
    id: entry.id ?? null,
    path: entry.path,
    originalFilename: filename,
    inferred: {
      year: inferred.year,
      column: inferred.column,
      topic: inferred.topic,
      source: inferred.source,
      slug: inferred.slug,
    },
    metadata,
    issues,
    targetPath,
    writePath,
    updatedContent: writeFrontmatter(content, metadata),
    changed: !parsed.hasFrontmatter || parsed.errors.length > 0 || !slugResult.valid,
  };
}
