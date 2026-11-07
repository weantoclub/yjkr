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
export function assertNonEmpty(buffer, filePath, label = 'file') {
  if (!Buffer.isBuffer(buffer)) {
    throw ioError(`${label} could not be read as binary: ${filePath}`, { filePath });
  }
  if (buffer.length === 0) throw emptyFile(filePath, label);
  return buffer;
}

/** Reject files larger than maxBytes before decoding or hashing. */
export function assertSizeLimit(buffer, maxBytes, filePath, label = 'file') {
  if (!Number.isInteger(maxBytes) || maxBytes <= 0) {
    throw ioError(`Invalid size limit for ${label}: ${String(maxBytes)}`);
  }
  if (buffer.length > maxBytes) throw fileTooLarge(filePath, buffer.length, maxBytes, label);
  return buffer;
}

/**
 * Strictly decode a buffer as UTF-8, reporting the first invalid byte offset.
 * TextDecoder with fatal:true rejects overlong sequences, lone surrogates and
 * truncated multibyte characters that buffer.toString('utf8') would silently replace.
 */
export function assertUtf8(buffer, filePath, label = 'file') {
  try {
    return utf8Decoder.decode(buffer);
  } catch (error) {
    let byteOffset;
    for (let i = 0; i < buffer.length; i += 1) {
      const chunk = buffer.subarray(i, Math.min(buffer.length, i + 4));
      try {
        utf8Decoder.decode(chunk);
      } catch {
        byteOffset = i;
        break;
      }
    }
    throw invalidEncoding(filePath, label, {
      byteOffset,
      replacementCharacters: buffer.toString('utf8').includes('\uFFFD'),
    });
  }
}

/**
 * Unified guarded file read: path containment, existence, empty, size and UTF-8 checks.
 * Returns raw bytes plus the strictly decoded text when requireUtf8 is true.
 */
