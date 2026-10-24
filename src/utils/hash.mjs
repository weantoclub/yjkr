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
