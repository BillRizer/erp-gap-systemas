/**
 * Estrutura de dados para o tema personalizado do usuário
 * Todas as cores são armazenadas em formato HSL (sem hsl() wrapper)
 * Exemplo: "215 90% 45%" ao invés de "hsl(215, 90%, 45%)"
 */

export interface ThemeData {
  // Cores principais
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  accent: string;
  accentForeground: string;

  // Cores de estado
  destructive: string;
  destructiveForeground: string;
  warning: string;
  warningForeground: string;
  success: string;
  successForeground: string;

  // Cores de status
  statusPre: string;
  statusPreForeground: string;
  statusContemplacao: string;
  statusContemplacaoForeground: string;
  statusPos: string;
  statusPosForeground: string;

  // Cores de base
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  input: string;
  ring: string;
}

/**
 * Tema padrão da aplicação (fallback)
 * Baseado nos valores do :root em index.css
 */
export function getDefaultTheme(): ThemeData {
  return {
    primary: "215 90% 45%",
    primaryForeground: "0 0% 100%",
    secondary: "155 70% 50%",
    secondaryForeground: "0 0% 100%",
    accent: "185 85% 50%",
    accentForeground: "0 0% 100%",
    destructive: "0 85% 60%",
    destructiveForeground: "0 0% 100%",
    warning: "38 92% 50%",
    warningForeground: "0 0% 100%",
    success: "155 70% 50%",
    successForeground: "0 0% 100%",
    statusPre: "330 100% 60%",
    statusPreForeground: "0 0% 100%",
    statusContemplacao: "240 8% 75%",
    statusContemplacaoForeground: "220 15% 20%",
    statusPos: "210 100% 50%",
    statusPosForeground: "0 0% 100%",
    background: "210 40% 98%",
    foreground: "220 15% 20%",
    card: "0 0% 100%",
    cardForeground: "220 15% 20%",
    muted: "210 30% 94%",
    mutedForeground: "220 10% 45%",
    border: "220 15% 88%",
    input: "220 15% 88%",
    ring: "215 90% 45%",
  };
}

/**
 * Valida se um objeto é um ThemeData válido
 */
export function isValidTheme(data: unknown): data is ThemeData {
  if (!data || typeof data !== 'object') return false;
  
  const theme = data as Partial<ThemeData>;
  const defaultTheme = getDefaultTheme();
  
  // Verifica se todas as chaves obrigatórias existem
  return Object.keys(defaultTheme).every(key => {
    const themeKey = key as keyof ThemeData;
    return theme[themeKey] !== undefined && typeof theme[themeKey] === 'string';
  });
}

/**
 * Mescla um tema parcial com o tema padrão
 */
export function mergeTheme(partialTheme: Partial<ThemeData>): ThemeData {
  const defaultTheme = getDefaultTheme();
  return { ...defaultTheme, ...partialTheme };
}





