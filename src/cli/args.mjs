import path from 'node:path';

const KNOWN_COMMANDS = new Set(['build', 'verify', 'index', 'inspect', 'normalize', 'help']);

export function parseCliArgs(argv) {
  const options = {
    command: 'help',
    root: '.',
    config: null,
    pretty: null,
    quiet: false,
    help: false,
    write: false,
    report: null,
    positional: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--quiet' || arg === '-q') {
      options.quiet = true;
    } else if (arg === '--write') {
      options.write = true;
    } else if (arg === '--report' || arg === '--root' || arg === '--config' || arg === '--pretty') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`${arg} requires a value`);
      }
      if (arg === '--root') {
        options.root = path.resolve(value);
      } else if (arg === '--config') {
        options.config = value;
      } else {
        if (value !== 'true' && value !== 'false') {
          throw new Error('--pretty expects "true" or "false"');
        }
        options.pretty = value === 'true';
      }
      i += 1;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (KNOWN_COMMANDS.has(arg)) {
      options.command = arg;
    } else {
      options.positional.push(arg);
    }
  }
  return options;
}

export function printUsage(io = console) {
  io.log(`yjkr content toolchain

Usage:
  node src/cli/main.mjs <command> [options]

Commands:
  build     Verify the corpus and generate the index (default)
  verify    Validate config, manifest and article integrity
  index     Generate the index from an already verified manifest
  inspect   Show manifest summary or details for one article ID
  help      Show this help

Options:
  --root <dir>        Project root directory (default: current directory)
  --config <file>     Config file relative to root (default: config/toolchain.json)
  --pretty <bool>     Override pretty JSON output for generated files
  --quiet, -q         Suppress success output
  --help, -h          Show this help
`);
}
