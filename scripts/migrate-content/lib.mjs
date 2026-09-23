import { createHash } from 'node:crypto';
import path from 'node:path';

export const SCHEMA_VERSION = 1;
export const ID_PREFIX = 'art-';
export const ID_HEX_LENGTH = 12;
export const MANIFEST_FILENAME = 'manifest.json';
export const ARTICLES_DIR = 'content/articles';

const CHECKMARK = '✅';

/**
 * Compute the SHA-256 digest of a file's raw bytes (no normalization).
 */
export function hashBuffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function hashFile(filePath, fs) {
  return hashBuffer(fs.readFileSync(filePath));
}

/**
 * Parse a legacy root-level article filename into its logical parts.
 *
 * Expected shape: `{[category：]title-source.md
 * The leading `{` and the trailing `-source` are structural markers of the
 * baseline corpus; the optional `category：` prefix is present on most files.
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
  if (dashIndex === stem.length - 1 && sourceRequired) {
    throw new Error(`Empty source tag in filename: ${base}`);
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
 * Extract the human-readable title from the first line of an article.
 * Legacy articles start with `<title>✅ ...`; fall back to the filename title.
 */
export function extractTitle(content, fallbackTitle) {
  const firstLine = String(content)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstLine) return fallbackTitle;

  if (firstLine.startsWith(CHECKMARK)) return fallbackTitle;
  const beforeMarker = firstLine.split(CHECKMARK)[0];
  const title = beforeMarker.replace(/\s+/g, ' ').trim();
  return title || fallbackTitle;
}

/**
 * Derive a deterministic, content-addressed stable ID.
 * Uses more hex characters automatically if a prefix collision is detected.
 */
export function makeStableId(sha256, usedIds = new Set()) {
  if (!/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error(`Invalid SHA-256 digest: ${String(sha256)}`);
  }
  for (let length = ID_HEX_LENGTH; length <= sha256.length; length += 4) {
    const candidate = `${ID_PREFIX}${sha256.slice(0, length)}`;
    if (!usedIds.has(candidate)) return candidate;
  }
  throw new Error(`Unable to allocate a collision-free ID for ${sha256}`);
}

export function buildManifest(generatedAt, articles) {
  const sorted = [...articles].sort((a, b) =>
    a.originalFilename.localeCompare(b.originalFilename, 'zh-Hans-CN'),
  );
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    sourceRoot: '.',
    articlesDir: ARTICLES_DIR,
    count: sorted.length,
    articles: sorted,
  };
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('Manifest must be a JSON object');
  }
  if (manifest.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Unsupported manifest schemaVersion: ${String(manifest.schemaVersion)}`);
  }
  if (!Array.isArray(manifest.articles)) {
    throw new Error('Manifest "articles" must be an array');
  }
  const seenIds = new Set();
  const seenNames = new Set();
  for (const [index, entry] of manifest.articles.entries()) {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`Manifest article #${index} is not an object`);
    }
    const required = ['id', 'originalFilename', 'path', 'sha256', 'title', 'source'];
    for (const key of required) {
      if (typeof entry[key] !== 'string' || !entry[key]) {
        throw new Error(`Manifest article #${index} missing string field "${key}"`);
      }
    }
    if (!/^[0-9a-f]{64}$/.test(entry.sha256)) {
      throw new Error(`Manifest article #${index} has an invalid sha256`);
    }
    if (seenIds.has(entry.id)) {
      throw new Error(`Manifest contains duplicate id: ${entry.id}`);
    }
    if (seenNames.has(entry.originalFilename)) {
      throw new Error(`Manifest contains duplicate originalFilename: ${entry.originalFilename}`);
    }
    seenIds.add(entry.id);
    seenNames.add(entry.originalFilename);
  }
  if (manifest.count !== manifest.articles.length) {
    throw new Error(
      `Manifest count (${manifest.count}) does not match articles length (${manifest.articles.length})`,
    );
  }
  return manifest;
}

export function deserializeManifest(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`Manifest is not valid JSON: ${error.message}`);
  }
  return validateManifest(parsed);
}

export function serializeManifest(manifest) {
  validateManifest(manifest);
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function listRootArticles(rootDir, fs) {
  return fs
    .readdirSync(rootDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}
