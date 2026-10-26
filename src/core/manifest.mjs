import fs from 'node:fs';
import {
  ARTICLES_DIR,
  ID_PREFIX,
  SCHEMA_VERSION,
  SHA256_HEX_RE,
} from './constants.mjs';
import { invalidManifest } from '../utils/errors.mjs';
import { isValidSha256 } from '../utils/hash.mjs';
import { parseJson } from '../utils/json.mjs';
import { normalizeRelativePath, resolveFromRoot } from '../utils/paths.mjs';

const REQUIRED_ENTRY_FIELDS = ['id', 'originalFilename', 'path', 'sha256', 'title', 'source'];

/** Build a deterministically sorted manifest object. */
export function buildManifest(generatedAt, articles, { sortLocale = 'zh-Hans-CN', sourceRoot = '.' } = {}) {
  const sorted = [...articles].sort((a, b) =>
    a.originalFilename.localeCompare(b.originalFilename, sortLocale),
  );
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    sourceRoot,
    articlesDir: ARTICLES_DIR,
    count: sorted.length,
    articles: sorted,
  };
}

/** Verify manifest structure, required fields, hashes and uniqueness. */
export function validateManifest(manifest, { articlesDir = ARTICLES_DIR } = {}) {
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw invalidManifest('Manifest must be a JSON object');
  }
  if (manifest.schemaVersion !== SCHEMA_VERSION) {
    throw invalidManifest(`Unsupported manifest schemaVersion: ${String(manifest.schemaVersion)}`);
  }
  if (!Array.isArray(manifest.articles)) {
    throw invalidManifest('Manifest "articles" must be an array');
  }

  const seenIds = new Set();
  const seenNames = new Set();
  const seenPaths = new Set();
  for (const [index, entry] of manifest.articles.entries()) {
    const prefix = `Manifest article #${index}`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw invalidManifest(`${prefix} is not an object`);
    }
    for (const key of REQUIRED_ENTRY_FIELDS) {
      if (typeof entry[key] !== 'string' || !entry[key]) {
        throw invalidManifest(`${prefix} missing string field "${key}"`);
      }
    }
    if (!isValidSha256(entry.sha256)) {
      throw invalidManifest(`${prefix} has an invalid sha256`);
    }
    if (entry.size !== undefined) {
      if (!Number.isInteger(entry.size) || entry.size < 0) {
        throw invalidManifest(`${prefix} has an invalid size`);
      }
    }
    if (entry.category !== undefined && entry.category !== null && typeof entry.category !== 'string') {
      throw invalidManifest(`${prefix} has an invalid category`);
    }
    let relativePath;
    try {
      relativePath = normalizeRelativePath(entry.path, `${prefix}.path`);
    } catch (error) {
      throw invalidManifest(`${prefix} has an invalid path: ${error.message}`);
    }
    if (articlesDir && !relativePath.startsWith(`${normalizeRelativePath(articlesDir)}/`)) {
      throw invalidManifest(`${prefix} path is outside articlesDir: ${relativePath}`);
    }
    if (seenIds.has(entry.id)) {
      throw invalidManifest(`Manifest contains duplicate id: ${entry.id}`);
    }
    if (seenNames.has(entry.originalFilename)) {
      throw invalidManifest(`Manifest contains duplicate originalFilename: ${entry.originalFilename}`);
    }
    if (seenPaths.has(relativePath)) {
      throw invalidManifest(`Manifest contains duplicate path: ${relativePath}`);
    }
    seenIds.add(entry.id);
    seenNames.add(entry.originalFilename);
    seenPaths.add(relativePath);
  }
  if (manifest.count !== manifest.articles.length) {
    throw invalidManifest(
      `Manifest count (${manifest.count}) does not match articles length (${manifest.articles.length})`,
    );
  }
  return manifest;
}

export function deserializeManifest(text, options = {}) {
  return validateManifest(parseJson(text, 'Manifest'), options);
}

export function serializeManifest(manifest, options = {}) {
  validateManifest(manifest, options);
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function readManifest(manifestPath, { fsImpl = fs, ...options } = {}) {
  return deserializeManifest(fsImpl.readFileSync(manifestPath, 'utf8'), options);
}

export function writeManifest(manifestPath, manifest, { fsImpl = fs, ...options } = {}) {
  fsImpl.writeFileSync(manifestPath, serializeManifest(manifest, options), 'utf8');
  return manifestPath;
}

/** List root-level legacy Markdown articles sorted deterministically. */
export function listRootArticles(rootDir, fsImpl = fs, sortLocale = 'zh-Hans-CN') {
  return fsImpl
    .readdirSync(rootDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, sortLocale));
}

/** List stored article IDs in a directory. */
export function listArticleFiles(articlesDir, fsImpl = fs) {
  return fsImpl
    .readdirSync(articlesDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort();
}

/** Resolve manifest-relative paths safely against the project root. */
export function resolveArticlePath(root, entry, config) {
  const articlesDir = config?.articlesDir ?? ARTICLES_DIR;
  return resolveFromRoot(root, entry.path, 'article.path');
}

export { SHA256_HEX_RE };
