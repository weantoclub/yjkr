import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { ID_HEX_LENGTH, ID_PREFIX } from '../core/constants.mjs';

export const SHA256_HEX_RE = /^[0-9a-f]{64}$/;

/** Compute the SHA-256 digest of raw bytes (no normalization). */
export function hashBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
    throw new TypeError('hashBuffer expects a Buffer or Uint8Array');
  }
  return createHash('sha256').update(buffer).digest('hex');
}

export function hashFile(filePath, fsImpl = fs) {
  return hashBuffer(fsImpl.readFileSync(filePath));
}

export function isValidSha256(value) {
  return typeof value === 'string' && SHA256_HEX_RE.test(value);
}

/**
 * Derive a deterministic, content-addressed stable ID.
 * Uses longer hex prefixes automatically if a collision is detected.
 */
export function makeStableId(sha256, usedIds = new Set(), options = {}) {
  const prefix = options.idPrefix ?? ID_PREFIX;
  const minLength = options.idHexLength ?? ID_HEX_LENGTH;
  if (!isValidSha256(sha256)) {
    throw new Error(`Invalid SHA-256 digest: ${String(sha256)}`);
  }
  if (!Number.isInteger(minLength) || minLength < 4 || minLength > sha256.length) {
    throw new Error(`Invalid idHexLength: ${String(minLength)}`);
  }
  for (let length = minLength; length <= sha256.length; length += 2) {
    const candidate = `${prefix}${sha256.slice(0, length + 1)}`;
    if (!usedIds.has(candidate)) return candidate;
  }
  throw new Error(`Unable to allocate a collision-free ID for ${sha256}`);
}
