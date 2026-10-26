import fs from 'node:fs';
import { generateIndex, buildIndex, validateIndex } from './index.mjs';
import { loadCorpus, loadLegacyArticles, loadArticle, saveCorpus } from './loader.mjs';
import { buildManifest, readManifest, writeManifest } from './manifest.mjs';
import { buildArticleMetadata } from './metadata.mjs';
import { loadConfig, resolvePaths } from './config.mjs';
import { hashBuffer, hashFile, makeStableId } from '../utils/hash.mjs';
import { ensureDir, relativeToRoot, safeJoin } from '../utils/paths.mjs';

/** Public facade for the modular toolchain core. */
export function createToolchain({ root = '.', configPath = null, fsImpl = fs } = {}) {
  const config = loadConfig({ root, configPath, fsImpl });
  const paths = resolvePaths(config, root);

  return {
    config,
    paths,
    loadConfig: () => loadConfig({ root, configPath, fsImpl }),
    loadArticle: (relativePath) => loadArticle(paths.root, relativePath, { fsImpl }),
    loadCorpus: (options = {}) => loadCorpus({ root: paths.root, config, fsImpl, ...options }),
    loadLegacyArticles: (options = {}) =>
      loadLegacyArticles(paths.root, config, { fsImpl, ...options }),
    saveCorpus: (payload) => saveCorpus({ root: paths.root, config, fsImpl, ...payload }),
    readManifest: () =>
      readManifest(paths.manifestFile, { fsImpl, articlesDir: config.articlesDir }),
    writeManifest: (manifest) =>
      writeManifest(paths.manifestFile, manifest, { fsImpl, articlesDir: config.articlesDir }),
    buildManifest: (generatedAt, articles) =>
      buildManifest(generatedAt, articles, { sortLocale: config.build.sortLocale }),
    buildIndex: (manifest, options) => buildIndex(manifest, config, options),
    validateIndex,
    generateIndex: (manifest, options) =>
      generateIndex({ manifest, config, root: paths.root, fsImpl, ...options }),
    metadata: (args) => buildArticleMetadata({ marker: config.build.titleMarker, ...args }),
    hashBuffer,
    hashFile: (filePath) => hashFile(filePath, fsImpl),
    makeStableId: (sha256, usedIds) =>
      makeStableId(sha256, usedIds, {
        idPrefix: config.build.idPrefix,
        idHexLength: config.build.idHexLength,
      }),
    ensureDir: (relativeDir) => ensureDir(safeJoin(paths.root, relativeDir)),
    relativeToRoot: (target) => relativeToRoot(paths.root, target),
  };
}

export function buildArticleIndex({ root = '.', configPath = null, fsImpl = fs, generatedAt } = {}) {
  const toolchain = createToolchain({ root, configPath, fsImpl });
  const { manifest } = toolchain.loadCorpus();
  return toolchain.generateIndex(manifest, { generatedAt });
}

export function verifyCorpus({ root = '.', configPath = null, fsImpl = fs } = {}) {
  const toolchain = createToolchain({ root, configPath, fsImpl });
  return toolchain.loadCorpus();
}

export function importLegacyCorpus({ root = '.', configPath = null, fsImpl = fs, now = new Date() } = {}) {
  const toolchain = createToolchain({ root, configPath, fsImpl });
  const { manifest, payloads } = toolchain.loadLegacyArticles({ now });
  toolchain.saveCorpus({ manifest, payloads });
  return manifest;
}
