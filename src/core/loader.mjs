import fs from 'node:fs';
import { invalidManifest, invalidPath } from '../utils/errors.mjs';
import { hashBuffer, hashFile } from '../utils/hash.mjs';
import { ensureDir, normalizeRelativePath, resolveFromRoot, toPosix } from '../utils/paths.mjs';
import {
  buildManifest,
  listArticleFiles,
  listRootArticles,
  readManifest,
  writeManifest,
} from './manifest.mjs';
import { extractTitle, parseArticleFilename } from './metadata.mjs';

export function loadArticle(root, relativePath, { fsImpl = fs } = {}) {
  const absolute = resolveFromRoot(root, relativePath, 'articlePath');
  const buffer = fsImpl.readFileSync(absolute);
  return {
    path: normalizeRelativePath(relativePath, 'articlePath'),
    buffer,
    content: buffer.toString('utf8'),
    sha256: hashBuffer(buffer),
    size: buffer.length,
  };
}

/** Load manifest + all article bodies, validating integrity of each file. */
export function loadCorpus({
  root = '.',
  config,
  fsImpl = fs,
  verifyHashes = true,
} = {}) {
  const manifestPath = resolveFromRoot(root, config.manifestFile, 'manifestFile');
  const manifest = readManifest(manifestPath, {
    fsImpl,
    articlesDir: config.articlesDir,
  });
  const errors = [];
  const articles = [];

  for (const entry of manifest.articles) {
    const absolute = resolveFromRoot(root, entry.path, 'entry.path');
    if (!fsImpl.existsSync(absolute)) {
      errors.push(`Missing article: ${entry.path}`);
      continue;
    }
    const buffer = fsImpl.readFileSync(absolute);
    const sha256 = hashBuffer(buffer);
    if (verifyHashes && sha256 !== entry.sha256) {
      errors.push(`Hash mismatch for ${entry.path}: expected ${entry.sha256}, got ${sha256}`);
    }
    if (typeof entry.size === 'number' && entry.size !== buffer.length) {
      errors.push(`Size mismatch for ${entry.path}: expected ${entry.size}, got ${buffer.length}`);
    }
    articles.push({
      entry,
      content: buffer.toString('utf8'),
      sha256,
      size: buffer.length,
    });
  }

  const stored = listArticleFiles(resolveFromRoot(root, config.articlesDir, 'articlesDir'), fsImpl);
  const indexed = new Set(manifest.articles.map((entry) => entry.path.split('/').pop()));
  for (const filename of stored) {
    if (!indexed.has(filename)) {
      errors.push(`Unindexed article file: ${toPosix(config.articlesDir)}/${filename}`);
    }
  }

  if (errors.length > 0) {
    throw invalidManifest(`Corpus verification failed (${errors.length} issue(s)):\n- ${errors.join('\n- ')}`, {
      issues: errors,
    });
  }
  return { manifest, articles, manifestPath };
}
