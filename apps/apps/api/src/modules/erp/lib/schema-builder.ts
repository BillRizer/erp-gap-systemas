import { z, type ZodTypeAny } from 'zod';
import type { Field, Resource } from '../erp.types';
import { isValidCnpj, isValidCpf, isValidCpfCnpj } from './doc-validators';

const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v);

function base(f: Field): ZodTypeAny {
  const msg = (m: string) => ({ message: `${f.label}: ${m}` });
  switch (f.type) {
    case 'text': case 'textarea': case 'phone': case 'color': {
      let s = z.string().trim();
      s = s.max(f.maxLength ?? (f.type === 'textarea' ? 5000 : 300));
      return s;
    }
    case 'email': return z.string().trim().toLowerCase().email(msg('e-mail inválido'));
    case 'cep': return z.string().trim().refine((v) => /^\d{5}-?\d{3}$/.test(v), msg('CEP inválido'));
    case 'cpf': return z.string().trim().refine(isValidCpf, msg('CPF inválido'));
    case 'cnpj': return z.string().trim().refine(isValidCnpj, msg('CNPJ inválido'));
    case 'cpfcnpj': return z.string().trim().refine(isValidCpfCnpj, msg('CPF/CNPJ inválido'));
    case 'number': case 'money': case 'percent': case 'integer': {
      let n = z.coerce.number().refine(Number.isFinite, msg('número inválido'));
      if (f.type === 'integer') n = n.int(msg('deve ser inteiro'));
      const min = f.min ?? (f.type === 'money' || f.type === 'percent' ? 0 : undefined);
      if (min !== undefined) n = n.min(min, msg(`mínimo ${min}`));
      const max = f.max ?? (f.type === 'percent' ? 100 : undefined);
      if (max !== undefined) n = n.max(max, msg(`máximo ${max}`));
      return n;
    }
    case 'date': return z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), msg('data inválida'));
    case 'datetime': return z.string().refine((v) => !Number.isNaN(Date.parse(v)), msg('data/hora inválida'));
    case 'bool': return z.coerce.boolean();
    case 'select': {
      const vals = (f.options ?? []).map((o) => o.value);
      return z.string().refine((v) => vals.includes(v), msg('opção inválida'));
    }
    case 'multiselect': {
      const vals = (f.options ?? []).map((o) => o.value);
      return z.array(z.string().refine((v) => vals.length === 0 || vals.includes(v), msg('opção inválida')));
    }
    case 'ref': return z.string().uuid(msg('referência inválida'));
    case 'items': return z.array(buildObject(f.itemFields ?? [], true)).max(500);
    case 'json': return z.unknown();
  }
}

function fieldSchema(f: Field, partial: boolean): ZodTypeAny {
  if (f.type === 'bool') return z.preprocess((v) => (v === 'false' ? false : v), base(f)).default((f.default as boolean) ?? false);
  const s = base(f);
  if (f.required && !partial) return z.preprocess(emptyToUndef, s);
  const opt = z.preprocess(emptyToUndef, s.optional());
  return f.default !== undefined ? z.preprocess(emptyToUndef, s.default(f.default as never)) : opt;
}

export function buildObject(fields: Field[], isItem = false, partial = false) {
  const shape: Record<string, ZodTypeAny> = {};
  for (const f of fields) {
    if (f.readOnly && !isItem) continue;
    shape[f.key] = fieldSchema(f, partial);
  }
  // campos desconhecidos são descartados (nada de dados arbitrários)
  return z.object(shape);
}

export function buildResourceSchema(res: Resource, partial = false) {
  return buildObject(res.fields, false, partial);
}

/** Percorre os campos `ref` (inclusive dentro de items) e devolve ids por recurso. */
export function collectRefs(res: Resource, data: Record<string, unknown>): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const add = (r: string, id: unknown) => {
    if (typeof id !== 'string') return;
    if (!out.has(r)) out.set(r, new Set());
    out.get(r)!.add(id);
  };
  for (const f of res.fields) {
    if (f.type === 'ref' && f.ref) add(f.ref, data[f.key]);
    if (f.type === 'items' && Array.isArray(data[f.key])) {
      for (const row of data[f.key] as Record<string, unknown>[]) {
        for (const sf of f.itemFields ?? []) if (sf.type === 'ref' && sf.ref) add(sf.ref, row[sf.key]);
      }
    }
  }
  return out;
}
