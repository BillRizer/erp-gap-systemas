import { describe, expect, it } from 'vitest';
import { isValidCnpj, isValidCpf, isValidCpfCnpj } from './doc-validators';
import { addMonths, splitInstallments } from './finance';

describe('documentos', () => {
  it('CPF', () => {
    expect(isValidCpf('529.982.247-25')).toBe(true);
    expect(isValidCpf('52998224726')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
  });
  it('CNPJ', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true);
    expect(isValidCnpj('11222333000180')).toBe(false);
    expect(isValidCnpj('00000000000000')).toBe(false);
  });
  it('CPF ou CNPJ', () => {
    expect(isValidCpfCnpj('52998224725')).toBe(true);
    expect(isValidCpfCnpj('123')).toBe(false);
  });
});

describe('financeiro', () => {
  it('parcelas somam o total e a diferença vai na última', () => {
    const p = splitInstallments(100, 3);
    expect(p).toHaveLength(3);
    expect(Math.round(p.reduce((a, b) => a + b, 0) * 100) / 100).toBe(100);
    expect(splitInstallments(10, 1)).toEqual([10]);
  });
  it('addMonths respeita fim de mês', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
  });
});
