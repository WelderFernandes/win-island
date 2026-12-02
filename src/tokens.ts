/**
 * Tokens de design do Berê (fonte: docs/bere-kit/MASTER_PROMPT.md, seção 3).
 * Único lugar em TypeScript com os valores. O mesmo conjunto está espelhado
 * como variáveis CSS `--bere-*` no bloco :root de src/App.css.
 */

export const palette = {
  obsidian: "#101116",
  graphite: "#191923",
  surface: "#252432",
  violet: "#9875F5",
  lavender: "#C5A9FF",
  gold: "#E5C58B",
} as const;

export const semantic = {
  success: "#55C99A",
  warning: "#E8B568",
  danger: "#EF7181",
  info: "#7DA9F7",
} as const;

export const text = {
  primary: "#F3F0FA",
  secondary: "#A8A3B5",
  muted: "#777384",
} as const;

export const glass = {
  base: "rgba(25, 25, 35, 0.78)",
  elevated: "rgba(35, 31, 49, 0.88)",
  border: "rgba(255, 255, 255, 0.14)",
  highlight: "rgba(255, 255, 255, 0.08)",
} as const;

/** Durações em milissegundos. */
export const durations = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

/** Nomes das variáveis CSS (sem o prefixo `--`) para cada token. */
export const tokenNames = {
  violet: "bere-violet",
  lavender: "bere-lavender",
  gold: "bere-gold",
  obsidian: "bere-obsidian",
  graphite: "bere-graphite",
  surface: "bere-surface",
  success: "bere-success",
  warning: "bere-warning",
  danger: "bere-danger",
  info: "bere-info",
  textPrimary: "bere-text-primary",
  textSecondary: "bere-text-secondary",
  textMuted: "bere-text-muted",
  glass: "bere-glass",
  glassElevated: "bere-glass-elevated",
  glassBorder: "bere-glass-border",
  glassHighlight: "bere-glass-highlight",
  durationFast: "bere-duration-fast",
  durationNormal: "bere-duration-normal",
  durationSlow: "bere-duration-slow",
} as const;
