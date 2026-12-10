import path from 'node:path';
import { CHECKMARK } from './constants.mjs';

/**
 * Parse a legacy root-level article filename into its logical parts.
 * Expected shape: `{[category：]title-source.md
 */
export function parseArticleFilename(filename, { sourceRequired = true } = {}) {
  if (typeof filename !== 'string' || !filename.endsWith('.md')) {
    throw new Error(`Invalid article filename (expected .md): ${String(filename)}`);
  }
  const base = path.basename(filename);
  if (!base.startsWith('{')) {
    throw new Error(`Invalid article filename (expected leading "{"): ${base}`);
  }
  const stem = base.slice(1, -'.md'.length);
  const dashIndex = stem.lastIndexOf('-');
  if (dashIndex < 0) {
    if (sourceRequired) {
      throw new Error(`Cannot extract source tag from filename: ${base}`);
    }
    if (!stem.trim()) {
      throw new Error(`Empty title in filename: ${base}`);
    }
    return {
      originalFilename: base,
      category: null,
      titleFromFilename: stem,
      source: 'unknown',
    };
  }
  if (dashIndex === 0) {
    throw new Error(`Empty title in filename: ${base}`);
  }

  const head = stem.slice(0, dashIndex);
  const source = stem.slice(dashIndex + 1).trim();
  const colonIndex = head.indexOf('：');
  const category = colonIndex > 0 ? head.slice(0, colonIndex).trim() : null;
  const titleFromFilename = (colonIndex > 0 ? head.slice(colonIndex + 1) : head).trim();

  if (!source && sourceRequired) {
    throw new Error(`Empty source tag in filename: ${base}`);
  }
  if (!titleFromFilename) {
    throw new Error(`Empty title in filename: ${base}`);
  }
  return {
    originalFilename: base,
    category,
    titleFromFilename,
    source: source || 'unknown',
  };
}

/**
 * Extract the human-readable title from the first non-empty line of an article.
 * Legacy articles start with `<title>✅ ...`; fall back to the filename title.
 */
export function extractTitle(content, fallbackTitle, { marker = CHECKMARK } = {}) {
  const firstLine = String(content)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) return fallbackTitle;
  if (marker && firstLine.startsWith(marker)) return fallbackTitle;

  const beforeMarker = marker ? firstLine.split(marker)[0] : firstLine;
  const title = beforeMarker.replace(/\s+/g, ' ').trim();
  return title || fallbackTitle;
}

/** Derive metadata for a stored article using content plus optional manifest record. */
export function buildArticleMetadata({
  content,
  filename,
  marker = CHECKMARK,
  manifestEntry = null,
}) {
  const stem = path.basename(filename, '.md');
  const fallback = manifestEntry?.title || stem;
  const title = extractTitle(content, fallback, { marker });
  return {
    title,
    source: manifestEntry?.source ?? 'unknown',
    category: manifestEntry?.category ?? null,
    originalFilename: manifestEntry?.originalFilename ?? filename,
  };
}
