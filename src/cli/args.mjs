import path from 'node:path';

const KNOWN_COMMANDS = new Set(['build', 'verify', 'index', 'inspect', 'help']);

export function parseCliArgs(argv) {
  const options = {
    command: 'help',
    root: '.',
    config: null,
    pretty: null,
    quiet: false,
    help: false,
    positional: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--quiet' || arg === '-q') {
      options.quiet = true;
    } else if (arg === '--root' || arg === '--config' || arg === '--pretty') {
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
