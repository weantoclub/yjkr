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
  DEFAULT_GENERATED_DIR,
  DEFAULT_NAVIGATION_FILE,
  DEFAULT_CATEGORY_INDEX_FILE,
  DEFAULT_BUILD_STATE_FILE,
  LIMITS,
} from './constants.mjs';
import { invalidConfig, invalidPath, ioError } from '../utils/errors.mjs';
import { normalizeRelativePath, resolveFromRoot } from '../utils/paths.mjs';
import { readJsonFile } from '../utils/json.mjs';
import { assertSafePath, readValidatedFile } from './validation/index.mjs';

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
    navigation: {
      enabled: true,
      generatedDir: DEFAULT_GENERATED_DIR,
      navigationFile: DEFAULT_NAVIGATION_FILE,
      categoryIndexFile: DEFAULT_CATEGORY_INDEX_FILE,
      stateFile: DEFAULT_BUILD_STATE_FILE,
      incremental: true,
      urlEncoding: 'percent',
      duplicateTitle: 'suffix',
      brokenLink: 'report',
      brokenAnchor: 'report',
      maxLinkIssues: 1000,
    },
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

/** Config "root" may point at the project root itself ("."). */
function requireRootPath(value, key) {
  const text = requireString(value, key);
  if (text === '.' || text === './') return '.';
  return requireRelativePath(text, key);
}

/**
 * Validate and normalize a toolchain config object.
 * All path fields are normalized to POSIX relative paths and checked for escapes.
 */
export function validateConfig(input) {
  if (!isPlainObject(input)) {
    throw invalidConfig('Config must be a JSON object');
  }
  if (input.version !== CONFIG_VERSION) {
    throw invalidConfig(`Unsupported config version: ${String(input.version)}`);
  }
  const config = {
    version: CONFIG_VERSION,
    root: requireRelativePath(input.root ?? '.', 'root'),
    contentDir: requireRelativePath(input.contentDir, 'contentDir'),
    articlesDir: requireRelativePath(input.articlesDir, 'articlesDir'),
    manifestFile: requireRelativePath(input.manifestFile, 'manifestFile'),
    outputDir: requireRelativePath(input.outputDir, 'outputDir'),
    indexFile: requireRelativePath(input.indexFile, 'indexFile'),
    build: validateBuildOptions(input.build),
  };
  if (!config.articlesDir.startsWith(`${config.contentDir}/`)) {
    throw invalidConfig('Config "articlesDir" must be inside "contentDir"');
  }
  if (!config.manifestFile.startsWith(`${config.contentDir}/`)) {
    throw invalidConfig('Config "manifestFile" must be inside "contentDir"');
  }
  if (!config.indexFile.startsWith(`${config.outputDir}/`)) {
    throw invalidConfig('Config "indexFile" must be inside "outputDir"');
  }
  return config;
}

function validateBuildOptions(input) {
  if (!isPlainObject(input)) {
    throw invalidConfig('Config "build" must be an object');
  }
  if (input.schemaVersion !== SCHEMA_VERSION) {
    throw invalidConfig(`Unsupported build.schemaVersion: ${String(input.schemaVersion)}`);
  }
  const idPrefix = requireString(input.idPrefix, 'build.idPrefix');
  if (!/^[a-z][a-z0-9-]*$/.test(idPrefix)) {
    throw invalidConfig('Config "build.idPrefix" must be lowercase alphanumeric with hyphens');
  }
  const idHexLength = input.idHexLength;
  if (!Number.isInteger(idHexLength) || idHexLength < 4 || idHexLength > 64) {
    throw invalidConfig('Config "build.idHexLength" must be an integer between 4 and 64');
  }
  const limits = validateLimits(input.build.limits);
  const titleMarker = requireString(input.titleMarker, 'build.titleMarker');
  const sortLocale = requireString(input.sortLocale, 'build.sortLocale');
  if (typeof input.prettyJson !== 'boolean') {
    throw invalidConfig('Config "build.prettyJson" must be a boolean');
  }
  if (typeof input.includeCategories !== 'boolean') {
    throw invalidConfig('Config "build.includeCategories" must be a boolean');
  }
  if (!Array.isArray(input.indexFields) || input.indexFields.length === 0) {
    throw invalidConfig('Config "build.indexFields" must be a non-empty array');
  }
  const seen = new Set();
  for (const field of input.indexFields) {
    if (!ALLOWED_INDEX_FIELDS.includes(field)) {
      throw invalidConfig(`Unsupported index field: ${String(field)}`);
    }
    if (seen.has(field)) {
      throw invalidConfig(`Duplicate index field: ${field}`);
    }
    seen.add(field);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    idPrefix,
    idHexLength,
    titleMarker,
    sortLocale,
    prettyJson: input.prettyJson,
    includeCategories: input.includeCategories,
    indexFields: [...input.indexFields],
    limits,
    navigation: validateNavigationOptions(input.navigation),
  };
}

export const NAVIGATION_POLICIES = Object.freeze({
  urlEncoding: ['percent', 'literal', 'slug'],
  duplicateTitle: ['suffix', 'error', 'first'],
  brokenLink: ['report', 'error', 'ignore'],
  brokenAnchor: ['report', 'error', 'ignore'],
});

function validateNavigationOptions(input) {
  if (input === undefined) return { ...DEFAULT_CONFIG.build.navigation };
  if (!isPlainObject(input)) {
    throw invalidConfig('Config "build.navigation" must be an object');
  }
  const defaults = DEFAULT_CONFIG.build.navigation;
  const nav = {
    enabled: input.enabled ?? defaults.enabled,
    generatedDir: requireRelativePath(input.generatedDir ?? defaults.generatedDir, 'build.navigation.generatedDir'),
    navigationFile: requireRelativePath(input.navigationFile ?? defaults.navigationFile, 'build.navigation.navigationFile'),
    categoryIndexFile: requireRelativePath(input.categoryIndexFile ?? defaults.categoryIndexFile, 'build.navigation.categoryIndexFile'),
    stateFile: requireRelativePath(input.stateFile ?? defaults.stateFile, 'build.navigation.stateFile'),
    incremental: input.incremental ?? defaults.incremental,
    urlEncoding: input.urlEncoding ?? defaults.urlEncoding,
    duplicateTitle: input.duplicateTitle ?? defaults.duplicateTitle,
    brokenLink: input.brokenLink ?? defaults.brokenLink,
    brokenAnchor: input.brokenAnchor ?? defaults.brokenAnchor,
    maxLinkIssues: input.maxLinkIssues ?? defaults.maxLinkIssues,
  };
  if (typeof nav.enabled !== 'boolean' || typeof nav.incremental !== 'boolean') {
    throw invalidConfig('Config "build.navigation.enabled" and "incremental" must be booleans');
  }
  for (const [key, allowed] of Object.entries(NAVIGATION_POLICIES)) {
    if (!allowed.includes(nav[key])) {
      throw invalidConfig(
        `Config "build.navigation.${key}" must be one of: ${allowed.join(', ')}`,
      );
    }
  }
  if (!Number.isInteger(nav.maxLinkIssues) || nav.maxLinkIssues < 1 || nav.maxLinkIssues > 100000) {
    throw invalidConfig('Config "build.navigation.maxLinkIssues" must be an integer between 1 and 100000');
  }
  for (const field of ['navigationFile', 'categoryIndexFile', 'stateFile']) {
    if (!nav[field].startsWith(`${nav.generatedDir}/`)) {
      throw invalidConfig(`Config "build.navigation.${field}" must be inside "build.navigation.generatedDir"`);
    }
  }
  return nav;
}

function validateLimits(input) {
  if (input === undefined) return { ...LIMITS };
  if (!isPlainObject(input)) {
    throw invalidConfig('Config "build.limits" must be an object');
  }
  const limits = { ...LIMITS };
  for (const [key, value] of Object.entries(input)) {
    if (!(key in LIMITS)) {
      throw invalidConfig(`Unsupported limit: build.limits.${key}`);
    }
    if (!Number.isInteger(value) || value <= 0) {
      throw invalidConfig(`Config "build.limits.${key}" must be a positive integer`);
    }
    limits[key] = value;
  }
  return limits;
}

/**
 * Load config/toolchain.json relative to the project root.
 * When an explicit configPath is supplied it must exist; otherwise defaults are used
 * if the default file is absent (useful for minimal temporary test roots).
 */
export function loadConfig({ root = '.', configPath = null, fsImpl = fs } = {}) {
  const { absolute: absoluteConfig, normalized: relativeConfigPath } = assertSafePath(
    root,
    configPath ?? DEFAULT_CONFIG_FILE,
    'configPath',
  );
  const explicit = configPath !== null;
  if (!fsImpl.existsSync(absoluteConfig)) {
    if (explicit) {
      throw invalidConfig(`Missing config file: ${relativeConfigPath}`);
    }
    return validateConfig(DEFAULT_CONFIG);
  }
  const raw = readJsonFile(absoluteConfig, fsImpl, `Config (${relativeConfigPath})`, {
    maxBytes: LIMITS.MAX_CONFIG_BYTES,
  });
  return validateConfig(raw);
}

/** Resolve all configured paths against the absolute project root. */
export function resolvePaths(config, root = '.') {
  const validated = isPlainObject(config) && config.build ? config : validateConfig(config);
  const rootDir = typeof root === 'string' && root !== '.' ? root : validated.root;
  try {
    return {
      root: rootDir,
      configFile: resolveFromRoot(rootDir, DEFAULT_CONFIG_FILE, 'configFile'),
      contentDir: resolveFromRoot(rootDir, validated.contentDir, 'contentDir'),
      articlesDir: resolveFromRoot(rootDir, validated.articlesDir, 'articlesDir'),
      manifestFile: resolveFromRoot(rootDir, validated.manifestFile, 'manifestFile'),
      outputDir: resolveFromRoot(rootDir, validated.outputDir, 'outputDir'),
      indexFile: resolveFromRoot(rootDir, validated.indexFile, 'indexFile'),
      generatedDir: resolveFromRoot(rootDir, validated.build.navigation.generatedDir, 'generatedDir'),
      navigationFile: resolveFromRoot(rootDir, validated.build.navigation.navigationFile, 'navigationFile'),
      categoryIndexFile: resolveFromRoot(rootDir, validated.build.navigation.categoryIndexFile, 'categoryIndexFile'),
      stateFile: resolveFromRoot(rootDir, validated.build.navigation.stateFile, 'stateFile'),
    };
  } catch (error) {
    throw invalidPath(`Unable to resolve configured paths: ${error.message}`);
  }
}
