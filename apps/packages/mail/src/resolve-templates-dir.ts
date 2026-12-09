import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Resolves Handlebars templates whether running from src or dist. */
export function resolveMailTemplatesDir(): string {
  const candidates = [
    join(__dirname, 'templates'),
    join(__dirname, '..', 'src', 'templates'),
    join(process.cwd(), 'node_modules', '@repo', 'mail', 'dist', 'templates'),
  ];

  for (const dir of candidates) {
    if (existsSync(join(dir, 'magic-link.hbs'))) {
      return dir;
    }
  }

  throw new Error('Mail templates directory not found');
}
