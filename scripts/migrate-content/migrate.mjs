#!/usr/bin/env node
/**
 * Baseline content migration: root-level Markdown articles -> content/articles/
 * with a deterministic content/manifest.json index.
 *
 * Usage:
 *   node scripts/migrate-content/migrate.mjs [--root <dir>] [--check] [--rollback]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARTICLES_DIR,
  MANIFEST_FILENAME,
  buildManifest,
  deserializeManifest,
  extractTitle,
  hashBuffer,
  listRootArticles,
  makeStableId,
  parseArticleFilename,
  serializeManifest,
  validateManifest,
} from './lib.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');

export function parseArgs(argv) {
  const options = { root: DEFAULT_ROOT, check: false, rollback: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check' || arg === '--verify') {
      options.check = true;
    } else if (arg === '--rollback') {
      options.rollback = true;
    } else if (arg === '--root') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error('--root requires a directory argument');
      }
      options.root = path.resolve(value);
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (options.check && options.rollback) {
    throw new Error('--check and --rollback cannot be used together');
  }
  return options;
}

export function migrate({ root, now = new Date() }) {
  const rootFiles = listRootArticles(root, fs);
  if (rootFiles.length === 0) {
    throw new Error('No root-level Markdown articles found to migrate; nothing to do');
  }

  const articlesDir = path.join(root, ARTICLES_DIR);
  fs.mkdirSync(articlesDir, { recursive: true });

  const usedIds = new Set();
  const usedPaths = new Set();
  const entries = [];

  for (const originalFilename of rootFiles) {
    const parsed = parseArticleFilename(originalFilename);
    const sourcePath = path.join(root, originalFilename);
    const buffer = fs.readFileSync(sourcePath);
    const sha256 = hashBuffer(buffer);
    const id = makeStableId(sha256, usedIds);
    const relativePath = path.posix.join(ARTICLES_DIR, `${id}.md`);
    if (usedPaths.has(relativePath)) {
      throw new Error(`Destination path collision: ${relativePath}`);
    }
    usedIds.add(id);
    usedPaths.add(relativePath);

    const title = extractTitle(buffer.toString('utf8'), parsed.titleFromFilename);
    const destinationPath = path.join(root, relativePath);
    fs.writeFileSync(destinationPath, buffer);
    fs.unlinkSync(sourcePath);

    const entry = {
      id,
      originalFilename,
      path: relativePath,
      sha256,
      title,
      source: parsed.source,
      category: parsed.category,
      size: buffer.length,
    };
    entries.push(entry);
  }

  const manifest = buildManifest(now.toISOString(), entries);
  const manifestPath = path.join(root, 'content', MANIFEST_FILENAME);
  fs.writeFileSync(manifestPath, serializeManifest(manifest), 'utf8');
  return manifest;
}

/**
 * Verify that every manifest entry resolves to an intact file and that no
 * legacy root-level articles remain (unless an explicit override is given).
 */
export function verify({ root, allowRootArticles = false }) {
  const manifestPath = path.join(root, 'content', MANIFEST_FILENAME);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing manifest: ${manifestPath}`);
  }
  const manifest = deserializeManifest(fs.readFileSync(manifestPath, 'utf8'));
  const errors = [];
  const seenPaths = new Set();

  for (const entry of manifest.articles) {
    if (seenPaths.has(entry.path)) {
      errors.push(`Duplicate destination path: ${entry.path}`);
    }
    seenPaths.add(entry.path);

    const absolute = path.join(root, entry.path);
    if (!fs.existsSync(absolute)) {
      errors.push(`Missing migrated article: ${entry.path}`);
      continue;
    }
    const buffer = fs.readFileSync(absolute);
    const actualHash = hashBuffer(buffer);
    if (actualHash !== entry.sha256) {
      errors.push(`Hash mismatch for ${entry.path}: expected ${entry.sha256}, got ${actualHash}`);
    }
    if (typeof entry.size === 'number' && entry.size !== buffer.length) {
      errors.push(`Size mismatch for ${entry.path}`);
    }
    const original = path.join(root, entry.originalFilename);
    if (fs.existsSync(original)) {
      errors.push(`Original article still present at root: ${entry.originalFilename}`);
    }
  }

  const remaining = listRootArticles(root, fs);
  if (!allowRootArticles && remaining.length > 0) {
    errors.push(`Unmigrated root-level Markdown articles: ${remaining.length}`);
  }
  if (errors.length > 0) {
    throw new Error(`Verification failed (${errors.length} issue(s)):\n- ${errors.join('\n- ')}`);
  }
  return manifest;
}

/**
 * Reverse the migration: restore each article to its original root filename
 * after verifying its content hash, then remove the generated content tree.
 */
export function rollback({ root }) {
  const manifestPath = path.join(root, 'content', MANIFEST_FILENAME);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing manifest: ${manifestPath}`);
  }
  const manifest = deserializeManifest(fs.readFileSync(manifestPath, 'utf8'));
  const rootFiles = new Set(listRootArticles(root, fs));
  for (const entry of manifest.articles) {
    if (rootFiles.includes(entry.originalFilename)) {
      throw new Error(`Cannot rollback: root filename already exists: ${entry.originalFilename}`);
    }
  }
  for (const entry of manifest.articles) {
    const absolute = path.join(root, entry.path);
    const buffer = fs.readFileSync(absolute);
    if (hashBuffer(buffer) !== entry.sha256) {
      throw new Error(`Refusing rollback: ${entry.path} failed hash verification`);
    }
    fs.writeFileSync(path.join(root, entry.originalFilename), buffer);
    fs.unlinkSync(absolute);
  }
  fs.rmSync(path.join(root, 'content'), { recursive: true, force: true });
  return manifest.articles.length;
}

export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.check) {
    const manifest = verify(options);
    console.log(`OK: ${manifest.count} articles verified against content/manifest.json`);
    return 0;
  }
  if (options.rollback) {
    const count = rollback(options);
    console.log(`OK: restored ${count} articles to root and removed content/`);
    return 0;
  }
  const manifest = migrate(options);
  console.log(`OK: migrated ${manifest.count} articles into ${ARTICLES_DIR}/`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  }
}
