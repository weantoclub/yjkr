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
