import fs from 'node:fs';
import {
  ALLOWED_INDEX_FIELDS,
  CONFIG_VERSION,
  DEFAULT_CONFIG_FILE,
  DEFAULT_SORT_LOCALE,
  ID_HEX_LENGTH,
  ID_PREFIX,
  SCHEMA_VERSION,
  CHECKMARK,
} from './constants.mjs';
import { invalidConfig, invalidPath } from '../utils/errors.mjs';
import { normalizeRelativePath, resolveFromRoot } from '../utils/paths.mjs';
import { readJsonFile } from '../utils/json.mjs';

export const DEFAULT_CONFIG = {
  version: CONFIG_VERSION,
  root: '.',
  contentDir: 'content',
  articlesDir: 'content/articles',
  manifestFile: 'content/manifest.json',
  outputDir: 'dist',
  indexFile: 'dist/index.json',
  build: {
    schemaVersion: SCHEMA_VERSION,
    idPrefix: ID_PREFIX,
    idHexLength: ID_HEX_LENGTH,
    titleMarker: CHECKMARK,
    sortLocale: DEFAULT_SORT_LOCALE,
    prettyJson: true,
    includeCategories: true,
    indexFields: ['id', 'title', 'source', 'category', 'path', 'sha256', 'size'],
  },
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function requireString(value, key) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw invalidConfig(`Config "${key}" must be a non-empty string`);
  }
  return value;
}

function requireRelativePath(value, key) {
  try {
    return normalizeRelativePath(requireString(value, key), key);
  } catch (error) {
    throw invalidConfig(`Config "${key}" is invalid: ${error.message}`);
  }
}

/**
 * Validate and normalize a toolchain config object.
 * All path fields are normalized to POSIX relative paths and checked for escapes.
 */
