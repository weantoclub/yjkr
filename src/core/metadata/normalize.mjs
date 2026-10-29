import fs from 'node:fs';
import { CONFLICT_CODES, ALLOWED_STATUSES, createMetadata, validateMetadata, validateSlug, validateYear } from './schema.mjs';
import { parseFrontmatter, stringifyFrontmatter, writeFrontmatter } from './frontmatter.mjs';
import { buildArticleMetadata, extractTitle, inferFromFilename, makeSlug, stableSlugFromHash } from './parse.mjs';
import { invalidManifest, invalidMetadata } from '../../utils/errors.mjs';
import { formatJson } from '../../utils/json.mjs';
import { ensureDir, resolveFromRoot, toPosix } from '../../utils/paths.mjs';

export const NORMALIZE_REPORT_VERSION = 1;
export const DEFAULT_REPORT_FILE = 'content/metadata-report.json';

/** Build front-matter metadata plus conflict diagnostics for one corpus entry. */
