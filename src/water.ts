// Água do dia: copos, meta e lembrete periódico (em silêncio à noite).

import { dayKey } from "./todo";

export interface WaterDay {
  date: string;
  ml: number;
}

/** Registro de hoje: o salvo, se for de hoje, ou um novo zerado. */
export function todayWater(saved: WaterDay | undefined, now: Date): WaterDay {
  const today = dayKey(now);
  return saved && saved.date === today ? saved : { date: today, ml: 0 };
}

export function addCup(saved: WaterDay | undefined, cupMl: number, now: Date): WaterDay {
  const w = todayWater(saved, now);
  return { ...w, ml: w.ml + cupMl };
}

export function waterProgress(ml: number, goalMl: number): number {
  return goalMl > 0 ? Math.min(1, ml / goalMl) : 0;
}

/** Das 22h às 8h nada de lembretes. */
export function isQuietHour(now: Date): boolean {
  const h = now.getHours();
  return h >= 22 || h < 8;
}

/**
 * Lembrar de beber água? Só de dia, com o lembrete ligado (intervalo > 0), meta ainda não
 * batida e depois de \`intervalMin\` desde o último copo ou lembrete (\`lastAt\`, em ms).
 */
export function shouldRemindWater(
  lastAt: number,
  now: Date,
  intervalMin: number,
  ml: number,
  goalMl: number,
): boolean {
  if (intervalMin <= 0 || ml >= goalMl || isQuietHour(now)) return false;
  return now.getTime() - lastAt >= intervalMin * 60_000;
}

/** Desfaz um copo (por exemplo, um toque sem querer), sem ficar abaixo de zero. */
export function removeCup(saved: WaterDay | undefined, cupMl: number, now: Date): WaterDay {
  const w = todayWater(saved, now);
  return { ...w, ml: Math.max(0, w.ml - cupMl) };
}

const LITERS = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

/** 1250 → "1,25 L" */
export function formatLiters(ml: number): string {
  return `${LITERS.format(ml / 1000)} L`;
}
