import fs from 'node:fs';
import { createToolchain } from '../core/pipeline.mjs';
import { formatJson } from '../utils/json.mjs';

function makeToolchain(options) {
  const base = createToolchain({
    root: options.root,
    configPath: options.config,
    fsImpl: fs,
  });
  if (options.pretty === null) return base;
  return {
    ...base,
    config: {
      ...base.config,
      build: { ...base.config.build, prettyJson: options.pretty },
    },
  };
}

