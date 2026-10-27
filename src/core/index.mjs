import fs from 'node:fs';
import { INDEX_SCHEMA_VERSION } from './constants.mjs';
import { invalidConfig } from '../utils/errors.mjs';
import { formatJson } from '../utils/json.mjs';
import { ensureDir, resolveFromRoot } from '../utils/paths.mjs';

/** Build the published index document from a validated manifest. */
