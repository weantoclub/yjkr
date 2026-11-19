import { invalidConfig } from '../../utils/errors.mjs';

const INVALID_FILENAME_CHARS_RE = /[\\/:*?"<>|\x00-\x1f]/g;
const TRAILING_DOTS_SPACES_RE = /[. ]+$/;

/**
 * Convert a title into a portable ASCII/Unicode kebab-case slug.
 * Chinese characters are preserved (they are valid URL path characters and
 * can be percent-encoded downstream via the "percent" policy).
 */
export function slugifyTitle(title, { maxLength = 80, fallback = 'untitled' } = {}) {
  const base = String(title ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[✅✔✓]/gu, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  const safe = base || fallback;
  return safe.length > maxLength ? safe.slice(0, maxLength).replace(/-+$/, '') || fallback : safe;
}

/**
 * Encode a title segment according to the configured Chinese-title URL policy:
 * - "percent": Chinese/special characters are percent-encoded (RFC 3986 path segment)
 * - "literal": Unicode characters remain readable in the URL
 * - "slug": ASCII/Unicode kebab-case slug without punctuation
 */
export function encodeTitleSegment(title, policy = 'percent') {
  const text = String(title ?? '').trim().replace(/\s+/g, ' ');
  if (policy === 'literal') {
    const safe = text.replace(INVALID_FILENAME_CHARS_RE, '-').replace(TRAILING_DOTS_SPACES_RE, '');
    return safe || 'untitled';
  }
  if (policy === 'slug') {
    return slugifyTitle(text);
  }
  if (policy === 'percent') {
    const clean = text.replace(INVALID_FILENAME_CHARS_RE, '-').replace(TRAILING_DOTS_SPACES_RE, '');
    return encodeURIComponent(clean || 'untitled');
  }
  throw invalidConfig(`Unsupported urlEncoding policy: ${String(policy)}`);
}

/** Decode a percent-encoded URL path segment, tolerating malformed sequences. */
export function decodeUrlSegment(segment) {
  try {
    return decodeURIComponent(String(segment));
  } catch {
    return String(segment);
  }
}

/** Build the canonical relative URL for an article page (docs/generated/articles/<title>.html). */
export function buildArticleUrl(entry, options = {}) {
  const policy = options.urlEncoding ?? 'percent';
  const title = String(entry?.displayTitle ?? entry?.title ?? '').trim() || entry?.id || 'untitled';
  const segment = encodeTitleSegment(title, policy);
  const suffix = entry?.titleSuffix ? `-${encodeTitleSegment(entry.titleSuffix, 'slug')}` : '';
  const idSuffix = options.includeId !== false ? `-${entry?.id ?? 'unknown'}` : '';
  return `articles/${segment}${suffix}${idSuffix}.html`;
}

/** Convert a generated relative URL into a readable literal display path. */
export function prettyUrl(url) {
  return String(url ?? '')
    .split('/')
    .map((part) => (part.endsWith('.html') ? `${decodeUrlSegment(part.slice(0, -5))}.html` : decodeUrlSegment(part)))
    .join('/');
}

/** Resolve a relative URL target against a page location inside generatedDir. */
export function resolveGeneratedUrl(fromPage, target) {
  const clean = decodeUrlSegment(String(target).split(/[?#]/)[0]);
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean)) return null;
  const baseParts = String(fromPage ?? '').replace(/\\/g, '/').split('/');
  baseParts.pop();
  const parts = clean.startsWith('/') ? [] : baseParts;
  for (const part of clean.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}
