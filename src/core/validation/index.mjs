import fs from 'node:fs';
import { LIMITS } from '../constants.mjs';
import {
  duplicateSlug,
  emptyFile,
  fileNotFound,
  fileTooLarge,
  missingManifestEntry,
  invalidEncoding,
  invalidManifest,
  invalidPath,
  ToolchainError,
  ioError,
} from '../../utils/errors.mjs';
import { normalizeRelativePath, resolveFromRoot, toPosix } from '../../utils/paths.mjs';

const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

/** Check that a relative path stays inside root before any filesystem access. */
export function assertSafePath(root, relativePath, label = 'path') {
  const normalized = normalizeRelativePath(relativePath, label);
  const absolute = resolveFromRoot(root, normalized, label);
  return { normalized, absolute };
}

/** Verify a relative article path lies directly under the configured articles directory. */
export function assertArticlePath(relativePath, articlesDir, label = 'entry.path') {
  const normalized = normalizeRelativePath(relativePath, label);
  const dir = normalizeRelativePath(articlesDir, 'articlesDir').replace(/\/$/, '');
  if (!normalized.startsWith(`${dir}/`) || normalized.slice(dir.length + 1).includes('/')) {
    throw invalidPath(`${label} must be a direct child of ${dir}: ${normalized}`, {
      path: normalized,
      articlesDir: dir,
    });
  }
  return normalized;
}

/** Reject zero-byte files before parsing. */
