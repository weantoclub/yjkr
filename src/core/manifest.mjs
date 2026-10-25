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
