import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Handlebars from 'handlebars';
import {
  EmailTemplateName,
  type EmailTemplatePayloadMap,
} from '@repo/shared';

export class TemplateRenderer {
  private readonly cache = new Map<EmailTemplateName, Handlebars.TemplateDelegate>();

  constructor(private readonly templatesDir: string) {}

  render<T extends EmailTemplateName>(
    template: T,
    payload: EmailTemplatePayloadMap[T],
  ): string {
    const compiled = this.getCompiled(template);
    return compiled(payload);
  }

  private getCompiled(template: EmailTemplateName): Handlebars.TemplateDelegate {
    const cached = this.cache.get(template);
    if (cached) return cached;

    const filePath = join(this.templatesDir, `${template}.hbs`);
    const source = readFileSync(filePath, 'utf8');
    const compiled = Handlebars.compile(source);
    this.cache.set(template, compiled);
    return compiled;
  }
}
