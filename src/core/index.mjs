import fs from 'node:fs';
import { INDEX_SCHEMA_VERSION } from './constants.mjs';
import { invalidConfig } from '../utils/errors.mjs';
import { formatJson } from '../utils/json.mjs';
import { ensureDir, resolveFromRoot } from '../utils/paths.mjs';

/** Build the published index document from a validated manifest. */
export function buildIndex(manifest, config, { generatedAt = new Date().toISOString() } = {}) {
  const fields = config.build.indexFields;
  const articles = manifest.articles.map((entry) => {
    const record = {};
    for (const field of fields) {
      if (entry[field] !== undefined) record[field] = entry[field];
    }
    return record;
  });
  articles.sort((a, b) =>
    String(a.title ?? '').localeCompare(String(b.title ?? ''), config.build.sortLocale),
  );
  const categories = config.build.includeCategories
    ? [...new Set(manifest.articles.map((entry) => entry.category).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, config.build.sortLocale),
      )
    : undefined;

  const index = {
    schemaVersion: INDEX_SCHEMA_VERSION,
    generatedAt,
    sourceGeneratedAt: manifest.generatedAt,
    count: articles.length,
    articles,
  };
  if (categories !== undefined) index.categories = categories;
  return index;
}

/** Validate the shape of a generated index document. */
export function validateIndex(index) {
  if (!index || typeof index !== 'object' || Array.isArray(index)) {
    throw invalidConfig('Index must be a JSON object');
  }
  if (index.schemaVersion !== INDEX_SCHEMA_VERSION) {
    throw invalidConfig(`Unsupported index schemaVersion: ${String(index.schemaVersion)}`);
  }
  if (!Array.isArray(index.articles)) {
    throw invalidConfig('Index "articles" must be an array');
  }
  if (index.count !== index.articles.length) {
    throw invalidConfig(`Index count (${index.count}) does not match articles length`);
  }
  return index;
}

/** Write dist/index.json for a manifest, returning the generated index. */
export function generateIndex({
  manifest,
  config,
  root = '.',
  fsImpl = fs,
  generatedAt = new Date().toISOString(),
}) {
  const index = validateIndex(buildIndex(manifest, config, { generatedAt }));
  const outputPath = resolveFromRoot(root, config.indexFile, 'indexFile');
  ensureDir(resolveFromRoot(root, config.outputDir, 'outputDir'));
  fsImpl.writeFileSync(outputPath, formatJson(index, { pretty: config.build.prettyJson }), 'utf8');
  return { index, outputPath };
}
