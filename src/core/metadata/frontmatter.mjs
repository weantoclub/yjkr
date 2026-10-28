import {
  FRONTMATTER_DELIMITER,
  METADATA_FIELDS,
  METADATA_SCHEMA_VERSION,
  createMetadata,
  validateMetadata,
} from './schema.mjs';
import { invalidMetadata } from '../../utils/errors.mjs';

/** Split a Markdown document into front-matter fields and body text. */
export function parseFrontmatter(content) {
  const text = String(content ?? '').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== FRONTMATTER_DELIMITER) {
    return { hasFrontmatter: false, fields: {}, body: text, errors: [] };
  }
  const closeIndex = lines.findIndex((line, index) => index > 0 && line.trim() === FRONTMATTER_DELIMITER);
  if (closeIndex === -1) {
    return {
      hasFrontmatter: true,
      fields: {},
      body: text,
      errors: ['Unterminated front-matter block (missing closing "---")'],
    };
  }
  const fields = {};
  const errors = [];
  for (const [index, line] of lines.slice(1, closeIndex).entries()) {
    if (line.trim() === '') continue;
    const match = line.match(/^([a-zA-Z][a-zA-Z0-9_]*)\s*:\s*(.*)$/);
    if (!match) {
      errors.push(`Malformed front-matter line ${index + 2}: ${line.trim()}`);
      continue;
    }
    const [, key, rawValue] = match;
    if (!METADATA_FIELDS.includes(key) && key !== 'schemaVersion') {
      errors.push(`Unknown front-matter field "${key}"`);
      continue;
    }
    const value = unquote(rawValue.trim());
    if (key in fields) {
      errors.push(`Duplicate front-matter field "${key}"`);
      continue;
    }
    fields[key] = value;
  }
  const body = lines.slice(closeIndex + 1).join('\n').replace(/^\n/, '');
  return { hasFrontmatter: true, fields, body, errors };
}

function unquote(value) {
  if (value.length >= 2 && ((value[0] === '"' && value.at(-1) === '"') || (value[0] === "'" && value.at(-1) === "'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function quoteValue(value) {
  const text = String(value);
  if (text === '' || /[:#\n\r]|^[\s]|[\s]$/.test(text) || /^[\[\]{}&*!|>'"%@`]/.test(text)) {
    return JSON.stringify(text);
  }
  return text;
}

/** Build a valid front-matter block from a metadata object. */
export function stringifyFrontmatter(metadata) {
  const validated = validateMetadata(metadata);
  const lines = [FRONTMATTER_DELIMITER, `schemaVersion: ${METADATA_SCHEMA_VERSION}`];
  for (const key of METADATA_FIELDS) {
    const value = validated[key];
    if (value === null || value === undefined || value === '') {
      lines.push(`${key}:`);
    } else {
      lines.push(`${key}: ${quoteValue(value)}`);
    }
  }
  lines.push(FRONTMATTER_DELIMITER);
  return `${lines.join('\n')}\n`;
}

/** Replace or prepend front-matter while preserving the article body verbatim. */
export function writeFrontmatter(content, metadata) {
  const { body } = parseFrontmatter(content);
  return `${stringifyFrontmatter(metadata)}\n${body.replace(/^\n+/, '')}`;
}

/** Extract a normalized metadata object from a document, if front-matter is valid. */
export function readMetadata(content) {
  const parsed = parseFrontmatter(content);
  if (!parsed.hasFrontmatter) {
    throw invalidMetadata('Article has no front-matter', { errors: parsed.errors });
  }
  if (parsed.errors.length > 0) {
    throw invalidMetadata('Article has invalid front-matter', { errors: parsed.errors });
  }
  const metadata = createMetadata(parsed.fields);
  if (parsed.fields.year !== undefined && parsed.fields.year !== '') {
    metadata.year = Number(parsed.fields.year);
  }
  validateMetadata(metadata);
  return { metadata, body: parsed.body };
}
