import fs from 'node:fs';
import { generateIndex, buildIndex, validateIndex } from './index.mjs';
import { loadCorpus, loadLegacyArticles, loadArticle, saveCorpus } from './loader.mjs';
import { buildManifest, readManifest, writeManifest } from './manifest.mjs';
import { buildArticleMetadata } from './metadata.mjs';
import { loadConfig, resolvePaths } from './config.mjs';
import { hashBuffer, hashFile, makeStableId } from '../utils/hash.mjs';
import { ensureDir, relativeToRoot, safeJoin } from '../utils/paths.mjs';

/** Public facade for the modular toolchain core. */
