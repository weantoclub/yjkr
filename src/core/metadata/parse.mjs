import { CHECKMARK } from '../constants.mjs';
import { ILLEGAL_SLUG_CHARS_RE, validateYear } from './schema.mjs';

/**
 * Parse a legacy root-level article filename into its logical parts.
 * Expected shape: `{[year][column：]title-source.md` (category may omit the colon).
 */
export function parseArticleFilename(filename, { sourceRequired = true } = {}) {
  if (typeof filename !== 'string' || !filename.endsWith('.md')) {
    throw new Error(`Invalid article filename (expected .md): ${String(filename)}`);
  }
  const base = filename.split(/[\\/]/).pop();
  if (!base.startsWith('{')) {
    throw new Error(`Invalid article filename (expected leading "{"): ${base}`);
  }
  const stem = base.slice(1, -'.md'.length);
  const dashIndex = stem.lastIndexOf('-');
  if (dashIndex <= 0) {
    if (sourceRequired) {
      throw new Error(`Cannot extract source tag from filename: ${base}`);
    }
    return {
      originalFilename: base,
      category: null,
      titleFromFilename: stem,
      source: 'unknown',
    };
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

/** Extract the human-readable title from the first non-empty line of an article. */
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

/** Derive legacy metadata for a stored article using content plus optional manifest record. */
export function buildArticleMetadata({
  content,
  filename,
  marker = CHECKMARK,
  manifestEntry = null,
}) {
  const stem = String(filename).split(/[\\/]/).pop().replace(/\.md$/, '');
  const fallback = manifestEntry?.title || stem;
  const title = extractTitle(content, fallback, { marker });
  return {
    title,
    source: manifestEntry?.source ?? 'unknown',
    category: manifestEntry?.category ?? null,
    originalFilename: manifestEntry?.originalFilename ?? filename,
  };
}

/**
 * Infer year, column, topic, source and slug from a mixed legacy filename.
 * Supported shapes include `{2026栏目：标题-来源.md`, `{2026栏目标题-来源.md`,
 * `{栏目：标题-来源.md` and `{标题-来源.md`.
 */
export function inferFromFilename(filename, { marker = CHECKMARK } = {}) {
  const parsed = parseArticleFilename(filename, { sourceRequired: false });
  const stem = parsed.originalFilename.slice(1, -'.md'.length);
  const head = stem.slice(0, stem.lastIndexOf('-') > 0 ? stem.lastIndexOf('-') : stem.length);

  let remaining = head;
  let year = null;
  let yearConflict = false;
  const yearMatch = remaining.match(/^(?:(\d{4})|(\d{2,3}))\s*/);
  if (yearMatch) {
    const candidate = validateYear(yearMatch[1] ?? yearMatch[2].padStart(4, '0'));
    if (candidate.valid) {
      year = candidate.value;
      remaining = remaining.slice(yearMatch[0].length);
    } else {
      yearConflict = true;
    }
  }

  let column = parsed.category;
  let topic = parsed.titleFromFilename;
  if (!column) {
    // A column prefix without a colon is a leading editorial label followed by a title.
    // Anchor on known label suffixes so the rest of the title stays intact.
    const labelMatch = remaining.match(
      /^([一-龥]{0,8}?(?:版|站|页|榜|手册|指南|攻略|速查|速览|大全|专区|资讯|推荐|优选|前沿|热点|视角|焦点|风向|白皮书|清单|宝典|图鉴|专栏|文库|汇编|读本))/,
    );
    if (labelMatch && labelMatch[1].length >= 2 && labelMatch[1].length < remaining.length - 2) {
      column = labelMatch[1];
      topic = remaining.slice(labelMatch[1].length);
    } else {
      topic = remaining;
    }
  } else {
    topic = remaining.slice(column.length).replace(/^：\s*/, '').trim() || parsed.titleFromFilename;
  }

  if (!topic) topic = stem;
  const illegalCharacters = ILLEGAL_SLUG_CHARS_RE.test(stem) ? [stem] : [];
  return {
    originalFilename: parsed.originalFilename,
    year,
    yearConflict,
    column: column || null,
    topic,
    titleFromFilename: parsed.titleFromFilename,
    source: parsed.source && parsed.source !== 'unknown' ? parsed.source : null,
    slug: makeSlug(topic || parsed.titleFromFilename, year),
    illegalCharacters,
  };
}

/** Convert arbitrary text into a deterministic lowercase kebab-case slug. */
export function makeSlug(text, year = null, { asciiFallback = 'article' } = {}) {
  const normalized = String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  const safe = normalized || asciiFallback;
  return year ? `${year}-${safe}` : safe;
}

/** Compute a hash-based fallback slug when a title carries no usable characters. */
export function stableSlugFromHash(sha256, { prefix = 'art' } = {}) {
  return `${prefix}-${String(sha256).slice(0, 12)}`;
}
