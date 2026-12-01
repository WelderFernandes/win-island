// Regras do player expandido: tempo da faixa e barra de progresso.

import { clamp } from "./notch";

/** ms → "m:ss" (ou "h:mm:ss" a partir de 1 hora). */
export function formatTime(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Fração (0..1) da faixa já tocada. */
export function progressFraction(positionMs: number, durationMs: number): number {
  return durationMs > 0 ? clamp(positionMs / durationMs) : 0;
}

/** Posição (ms) correspondente a um clique em `x` numa barra de largura `width`. */
export function seekPosition(x: number, width: number, durationMs: number): number | null {
  if (width <= 0 || durationMs <= 0) return null;
  return Math.round(clamp(x / width) * durationMs);
}

export type VolumeIcon = "muted" | "low" | "high";

/** Ícone do volume: mudo (silenciado ou 0), baixo (até 50%) ou alto. */
export function volumeIcon(level: number, muted: boolean): VolumeIcon {
  if (muted || level <= 0) return "muted";
  return level <= 0.5 ? "low" : "high";
}
