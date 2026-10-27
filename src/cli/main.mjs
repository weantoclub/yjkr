#!/usr/bin/env node
/**
 * Unified CLI entry point for the content toolchain.
 *
 * Usage:
 *   node src/cli/main.mjs <build|verify|index|inspect|help> [options]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCliArgs, printUsage } from './args.mjs';
import { runCommand } from './commands.mjs';
import { isToolchainError } from '../utils/errors.mjs';

export function main(argv = process.argv.slice(2), io = console) {
  try {
    const options = parseCliArgs(argv);
    if (options.help || options.command === 'help') {
      printUsage(io);
      return 0;
    }
    return runCommand(options, io);
  } catch (error) {
    const tag = isToolchainError(error) ? error.code : 'ERROR';
    io.error(`${tag}: ${error.message}`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
