/**
 * Backward-compatible facade for the legacy migration script.
 * Implementation now lives in src/core/* and src/utils/*.
 */
import {
  ARTICLES_DIR,
  ID_HEX_LENGTH,
  ID_PREFIX,
  MANIFEST_FILENAME,
  SCHEMA_VERSION,
} from '../../src/core/constants.mjs';
import {
  buildManifest,
  deserializeManifest,
  listRootArticles,
  serializeManifest,
  validateManifest,
} from '../../src/core/manifest.mjs';
import { extractTitle, parseArticleFilename } from '../../src/core/metadata.mjs';
import { hashBuffer, hashFile, makeStableId } from '../../src/utils/hash.mjs';

export {
  ARTICLES_DIR,
  ID_HEX_LENGTH,
  ID_PREFIX,
  MANIFEST_FILENAME,
  SCHEMA_VERSION,
  buildManifest,
  deserializeManifest,
  extractTitle,
  hashBuffer,
  hashFile,
  listRootArticles,
  makeStableId,
  parseArticleFilename,
  serializeManifest,
  validateManifest,
};
