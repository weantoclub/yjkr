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

function logSuccess(options, io, message) {
  if (!options.quiet) io.log(message);
}

export function runCommand(options, io = console) {
  if (options.help || options.command === 'help') {
    return 0;
  }
  const toolchain = makeToolchain(options);
  const { config, paths } = toolchain;

  switch (options.command) {
    case 'verify': {
      const { manifest } = toolchain.loadCorpus();
      logSuccess(options, io, `OK: ${manifest.count} articles verified (${paths.manifestFile})`);
      return 0;
    }
    case 'index':
    case 'build': {
      const { manifest } = toolchain.loadCorpus();
      const { index, outputPath } = toolchain.generateIndex(manifest);
      logSuccess(
        options,
        io,
        `OK: indexed ${index.count} articles -> ${outputPath} (${config.outputDir})`,
      );
      return 0;
    }
    case 'inspect': {
      const { manifest } = toolchain.loadCorpus();
      const target = options.positional[0];
      if (target) {
        const entry = manifest.articles.find(
          (item) => item.id === target || item.path === target || item.originalFilename === target,
        );
        if (!entry) {
          throw new Error(`Article not found in manifest: ${target}`);
        }
        io.log(formatJson(entry, { pretty: true }).trimEnd());
        return 0;
      }
      const summary = {
        config: config.version,
        manifest: paths.manifestFile,
        articlesDir: paths.articlesDir,
        outputDir: paths.outputDir,
        count: manifest.count,
        generatedAt: manifest.generatedAt,
        sources: [...new Set(manifest.articles.map((a) => a.source))].length,
        categories: [...new Set(manifest.articles.map((a) => a.category).filter(Boolean))].length,
      };
      io.log(formatJson(summary, { pretty: true }).trimEnd());
      return 0;
    }
    default:
      throw new Error(`Unsupported command: ${options.command}`);
  }
}
