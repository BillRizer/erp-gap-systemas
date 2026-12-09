import type { Field, FieldType, Option, Resource } from '../erp.types';

type Extra = Partial<Omit<Field, 'key' | 'label' | 'type'>>;
const f = (type: FieldType) => (key: string, label: string, o: Extra = {}): Field => ({ key, label, type, ...o });

export const text = f('text');
export const area = f('textarea');
export const email = f('email');
export const phone = f('phone');
export const cep = f('cep');
export const cpf = f('cpf');
export const cnpj = f('cnpj');
export const cpfcnpj = f('cpfcnpj');
export const num = f('number');
export const int = f('integer');
export const money = f('money');
export const pct = f('percent');
export const date = f('date');
export const datetime = f('datetime');
export const bool = f('bool');
export const color = f('color');
export const multi = (key: string, label: string, options: Option[], o: Extra = {}): Field => ({ key, label, type: 'multiselect', options, ...o });
export const select = (key: string, label: string, options: (string | Option)[], o: Extra = {}): Field => ({
  key, label, type: 'select', options: options.map((x) => (typeof x === 'string' ? { value: x, label: x } : x)), ...o,
});
export const ref = (key: string, label: string, target: string, o: Extra = {}): Field => ({ key, label, type: 'ref', ref: target, ...o });
export const items = (key: string, label: string, itemFields: Field[], o: Extra = {}): Field => ({ key, label, type: 'items', itemFields, ...o });
export const active = (): Field => bool('ativo', 'Ativo', { default: true, section: 'Situação' });

export const opts = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

export const UF = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

/** Recurso "catálogo" simples: nome + ativo (+ extras). */
export function simple(key: string, title: string, singular: string, module: string, extra: Field[] = [], o: Partial<Resource> = {}): Resource {
  const fields = [text('nome', 'Nome', { required: true, span: 2 }), ...extra, active()];
  return {
    key, title, singular, module, fields, simple: true,
    columns: ['nome', ...extra.slice(0, 3).map((e) => e.key), 'ativo'],
    search: ['nome'], label: 'nome', defaultSort: 'nome:asc', ...o,
  };
}
