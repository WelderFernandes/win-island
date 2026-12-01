// Pomodoro: ciclos de foco e pausa. Estado puro e serializável; o tempo vem de fora (`now`).

export type PomodoroMode = "focus" | "break";

export interface PomodoroDurations {
  focusMin: number;
  breakMin: number;
}

export interface PomodoroState {
  mode: PomodoroMode;
  running: boolean;
  /** Rodando: instante (ms) em que o ciclo termina. */
  endsAt: number | null;
  /** Parado: tempo que falta (ms). */
  leftMs: number;
  /** Foco concluído hoje (ms) e o dia a que se refere ("AAAA-MM-DD"). */
  focusMsToday: number;
  focusDay: string;
}

const durationMs = (mode: PomodoroMode, d: PomodoroDurations) =>
  (mode === "focus" ? d.focusMin : d.breakMin) * 60_000;

export function initialPomodoro(d: PomodoroDurations): PomodoroState {
  return { mode: "focus", running: false, endsAt: null, leftMs: durationMs("focus", d), focusMsToday: 0, focusDay: "" };
}

export function remainingMs(p: PomodoroState, now: number): number {
  return p.running && p.endsAt !== null ? Math.max(0, p.endsAt - now) : p.leftMs;
}

export function startPomodoro(p: PomodoroState, now: number): PomodoroState {
  return p.running ? p : { ...p, running: true, endsAt: now + p.leftMs };
}

export function pausePomodoro(p: PomodoroState, now: number): PomodoroState {
  return p.running ? { ...p, running: false, endsAt: null, leftMs: remainingMs(p, now) } : p;
}

export function resetPomodoro(p: PomodoroState, d: PomodoroDurations): PomodoroState {
  return { ...p, running: false, endsAt: null, leftMs: durationMs(p.mode, d) };
}

/**
 * Avança o relógio. Quando o ciclo acaba, devolve qual terminou e já prepara o próximo,
 * parado (o usuário decide quando começar). O foco concluído soma no total do dia.
 */
export function tickPomodoro(
  p: PomodoroState,
  now: number,
  d: PomodoroDurations,
  today = "",
): { state: PomodoroState; finished: PomodoroMode | null } {
  const base = p.focusDay === today ? p : { ...p, focusMsToday: 0, focusDay: today };
  if (!base.running || remainingMs(base, now) > 0) return { state: base, finished: null };
  const finished = base.mode;
  const next: PomodoroMode = finished === "focus" ? "break" : "focus";
  return {
    finished,
    state: {
      ...base,
      mode: next,
      running: false,
      endsAt: null,
      leftMs: durationMs(next, d),
      focusMsToday: base.focusMsToday + (finished === "focus" ? durationMs("focus", d) : 0),
    },
  };
}

/** "24:59" */
export function formatTimer(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "25 min" ou "1 h 05 min" */
export function formatFocus(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}
