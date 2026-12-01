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

/** Campos da mídia vindos do Rust (`MediaSessionInfo`). */
export interface MediaLike {
  title: string;
  artist: string;
  is_playing: boolean;
  has_media: boolean;
  thumbnail_base64?: string | null;
  art_key?: string | null;
  position_ms?: number;
  duration_ms?: number;
}

/**
 * Junta a resposta nova com a anterior. O Rust só reenvia a capa quando a faixa muda,
 * então a capa anterior é mantida se a faixa (`art_key`) for a mesma. Se nada mudou,
 * devolve o objeto anterior, para o React não redesenhar.
 */
export function mergeMedia<T extends MediaLike>(prev: T, next: T): T {
  const merged =
    next.art_key && next.art_key === prev.art_key && next.thumbnail_base64 == null
      ? { ...next, thumbnail_base64: prev.thumbnail_base64 }
      : next;
  return keepIfEqual(prev, merged);
}

/** Devolve `prev` se `next` tem exatamente os mesmos campos e valores (comparação rasa). */
export function keepIfEqual<T extends object>(prev: T, next: T): T {
  const keys = Object.keys(next) as (keyof T)[];
  const same = keys.length === Object.keys(prev).length && keys.every((k) => next[k] === prev[k]);
  return same ? prev : next;
}

/** Intervalo de consulta da mídia: 1 s tocando (o progresso anda), mais espaçado parado. */
export function pollInterval(isPlaying: boolean): number {
  return isPlaying ? 1000 : 2500;
}
