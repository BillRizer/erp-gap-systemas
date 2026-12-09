/** Metadados que descrevem um recurso do ERP. A API valida e o front renderiza a partir disto. */
export type FieldType =
  | 'text' | 'textarea' | 'email' | 'phone' | 'cep' | 'color' | 'cpfcnpj' | 'cnpj' | 'cpf'
  | 'number' | 'integer' | 'money' | 'percent'
  | 'date' | 'datetime' | 'bool'
  | 'select' | 'multiselect' | 'ref' | 'items' | 'json';

export interface Option { value: string; label: string }

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: Option[];
  /** recurso referenciado (type=ref) */
  ref?: string;
  /** sub-campos de cada linha (type=items) */
  itemFields?: Field[];
  default?: unknown;
  section?: string;
  /** colunas na grade do formulário (1-4) */
  span?: 1 | 2 | 3 | 4;
  help?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  /** valor único por empresa */
  unique?: boolean;
  /** calculado pelo servidor (não editável) */
  readOnly?: boolean;
  /** só aparece na listagem/detalhe, nunca no formulário */
  hidden?: boolean;
  /** filtro avançado na listagem */
  filter?: boolean;
}

export interface ResourceAction {
  key: string;
  label: string;
  /** confirmação no front */
  confirm?: string;
  /** exige permissão de escrita (default true) */
  write?: boolean;
  /** só aparece quando data[statusKey] está nessa lista */
  when?: { field: string; in: string[] };
  danger?: boolean;
  /** campos pedidos ao usuário antes de executar */
  inputs?: Field[];
  /** pré-preenche um campo `items` do diálogo a partir de um `items` do registro */
  prefill?: Record<string, { from: string; pick: string[] }>;
}

export interface Resource {
  key: string;
  title: string;
  singular: string;
  /** feature (módulo) que libera o recurso */
  module: string;
  fields: Field[];
  /** colunas da listagem (keys) */
  columns: string[];
  /** campos pesquisáveis por texto */
  search: string[];
  /** campo exibido quando referenciado por outro recurso */
  label: string | string[];
  defaultSort?: string;
  /** campo de status para badges */
  status?: string;
  actions?: ResourceAction[];
  /** formulário "tabelado" simples (diálogo) em vez de página */
  simple?: boolean;
  /** somente leitura via API genérica (gerado por regras/worker) */
  readOnly?: boolean;
  /** rótulo do código sequencial */
  noCode?: boolean;
  /** um único registro por empresa (configurações) */
  singleton?: boolean;
  /** lista alimentada por outra fonte (ex.: auditoria) */
  source?: 'audit';
}

export interface ModuleDef { slug: string; name: string; description: string; icon: string }

export interface MenuItem { label: string; resource?: string; href?: string; newOf?: string; query?: string }
export interface MenuGroup { id: string; label: string; icon: string; module: string; items: MenuItem[] }
