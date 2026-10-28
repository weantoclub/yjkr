import {
  FRONTMATTER_DELIMITER,
  METADATA_FIELDS,
  METADATA_SCHEMA_VERSION,
  createMetadata,
  validateMetadata,
} from './schema.mjs';
import { invalidMetadata } from '../../utils/errors.mjs';

/** Split a Markdown document into front-matter fields and body text. */
