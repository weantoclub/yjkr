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
