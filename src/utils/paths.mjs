import fs from 'node:fs';
import path from 'node:path';
import { invalidPath } from './errors.mjs';

/** Convert any path to POSIX separators for portable manifest entries. */
export function toPosix(input) {
  return String(input).replace(/\\/g, '/');
}

/** Normalize a relative path to POSIX form, rejecting absolute paths and escapes. */
export function normalizeRelativePath(input, label = 'path') {
  if (typeof input !== 'string' || input.trim() === '') {
    throw invalidPath(`${label} must be a non-empty string`);
  }
  if (path.isAbsolute(input) || /^[a-zA-Z]:/.test(input)) {
    throw invalidPath(`${label} must be relative to the project root: ${input}`);
  }
  const normalized = toPosix(path.normalize(input)).replace(/^\.\//, '');
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../')) {
    throw invalidPath(`${label} escapes the project root: ${input}`);
  }
  return normalized;
}

/** Join a root directory with a relative path, ensuring the result stays inside root. */
export function safeJoin(root, relativePath, label = 'path') {
  const normalized = normalizeRelativePath(relativePath, label);
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, normalized);
  const rel = path.relative(resolvedRoot, resolved);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw invalidPath(`${label} escapes the project root: ${relativePath}`);
  }
  return resolved;
}

/** Check whether a relative path is contained in a relative directory. */
export function isInsideDir(relativePath, relativeDir) {
  const file = normalizeRelativePath(relativePath);
  const dir = normalizeRelativePath(relativeDir).replace(/\/$/, '');
  return file === dir || file.startsWith(`${dir}/`);
}

/** Resolve a project-relative config path against root. */
export function resolveFromRoot(root, relativePath, label = 'path') {
  return safeJoin(root, relativePath, label);
}

/** Ensure a directory exists, creating parents as needed. */
export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  return dirPath;
}

/** Return POSIX relative path of target from root, rejecting escapes. */
export function relativeToRoot(root, target) {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw invalidPath(`Path is outside the project root: ${target}`);
  }
  return toPosix(rel);
}
