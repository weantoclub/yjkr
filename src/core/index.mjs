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
