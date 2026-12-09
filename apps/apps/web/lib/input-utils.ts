export function parseBRCurrency(value: string): number {
  if (!value || value.trim() === "" || value === ",") return 0;
  const cleaned = value.replace(/[^\d,]/g, "");
  const normalized = cleaned.replace(/\./g, "").replace(",", ".");
  const parsed = parseFloat(normalized);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatBRCurrency(
  value: number,
  includeDecimals: boolean = true,
): string {
  if (value === 0) return "";
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: includeDecimals ? 2 : 0,
    maximumFractionDigits: includeDecimals ? 2 : 0,
  });
}

export function parseInteger(value: string): number {
  if (!value || value.trim() === "") return 0;
  const cleaned = value.replace(/\D/g, "");
  const parsed = parseInt(cleaned, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatInteger(value: number): string {
  if (value === 0) return "";
  return value.toString();
}

export function removeMask(value: string): string {
  return value.replace(/\D/g, "");
}

export function applyMask(value: string, mask: string): string {
  const digits = removeMask(value);
  const maxLen = (mask.match(/#/g) || []).length;
  const limited = digits.slice(0, maxLen);
  let result = "";
  let d = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === "#") {
      if (d < limited.length) {
        result += limited[d++];
      } else {
        break;
      }
    } else {
      if (d >= limited.length) break;
      result += mask[i];
    }
  }
  return result;
}
