import fs from 'node:fs';
import { LIMITS } from '../core/constants.mjs';
import { invalidManifest, invalidConfig, ioError } from './errors.mjs';
import { ensureDir } from './paths.mjs';
import { readValidatedFile } from '../core/validation/index.mjs';

/** Parse JSON text with a contextual error message and stable error code. */
export function parseJson(text, label = 'JSON', CodeError = ioError) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new CodeError(`${label} is not valid JSON: ${error.message}`);
  }
}

/** Serialize JSON deterministically with optional pretty printing. */
export function formatJson(value, { pretty = true } = {}) {
  return `${JSON.stringify(value, null, pretty ? 2 : 0)}\n`;
}

export function readJsonFile(filePath, fsImpl = fs, label = 'JSON', {
  maxBytes = LIMITS.MAX_FILE_BYTES,
} = {}) {
  const CodeError = label.toLowerCase().includes('manifest') ? invalidManifest : invalidConfig;
  const { content } = readValidatedFile(filePath, {
    fsImpl,
    label,
    maxBytes,
    requireUtf8: true,
  });
  return parseJson(content, label, CodeError);
}

export function writeJsonFile(filePath, value, { pretty = true, fsImpl = fs } = {}) {
  const dirPath = filePath.replace(/[/\\][^/\\]+$/, '');
  if (dirPath && dirPath !== filePath) ensureDir(dirPath);
  try {
    fsImpl.writeFileSync(filePath, formatJson(value, { pretty }), 'utf8');
  } catch (error) {
    throw ioError(`Cannot write JSON file: ${filePath} (${error.message})`, {
      filePath,
      code: error?.code,
    });
  }
  return filePath;
}
