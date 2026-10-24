import fs from 'node:fs';
import path from 'node:path';
import { invalidPath } from './errors.mjs';

/** Convert any path to POSIX separators for portable manifest entries. */
export function toPosix(input) {
  return String(input).replace(/\\/g, '/');
}

/** Normalize a relative path to POSIX form, rejecting absolute paths and escapes. */
