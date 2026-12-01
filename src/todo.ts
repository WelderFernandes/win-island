// Tarefas do dia: horário opcional e lembrete no notch quando a hora chega.

export interface Todo {
  id: string;
  text: string;
  /** "HH:MM" ou null (sem lembrete). */
  time: string | null;
  done: boolean;
  /** Dia da tarefa, "AAAA-MM-DD" (hora local). */
  date: string;
  /** O lembrete já foi mostrado. */
  notified: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "9:05" ou "09:05" → "09:05"; inválido → null. */
export function parseTime(text: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
}

/** Adiciona uma tarefa para hoje. Um horário no fim do texto vira o lembrete ("Reunião 15:00"). */
export function addTodo(list: Todo[], input: string, now: Date): Todo[] {
  const raw = input.trim();
  const m = /^(.*\S)\s+(\d{1,2}:\d{2})$/.exec(raw);
  const time = m ? parseTime(m[2]) : null;
  const text = time && m ? m[1] : raw;
  if (!text) return list;
  const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return [...list, { id, text, time, done: false, date: dayKey(now), notified: false }];
}

export function toggleTodo(list: Todo[], id: string): Todo[] {
  return list.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}

export function removeTodo(list: Todo[], id: string): Todo[] {
  return list.filter((t) => t.id !== id);
}

/** Tarefas de hoje: com horário primeiro (por horário), depois as sem horário, na ordem criada. */
export function todayTodos(list: Todo[], now: Date): Todo[] {
  const today = dayKey(now);
  return list
    .filter((t) => t.date === today)
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      if (a.t.time && b.t.time) return a.t.time.localeCompare(b.t.time);
      if (a.t.time) return -1;
      if (b.t.time) return 1;
      return a.i - b.i;
    })
    .map(({ t }) => t);
}

/** Tarefas de hoje, não concluídas, cujo horário já chegou e que ainda não foram avisadas. */
export function dueTodos(list: Todo[], now: Date): Todo[] {
  const nowTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return todayTodos(list, now).filter((t) => !t.done && !t.notified && t.time !== null && t.time <= nowTime);
}

export function markNotified(list: Todo[], ids: string[]): Todo[] {
  const set = new Set(ids);
  return list.map((t) => (set.has(t.id) ? { ...t, notified: true } : t));
}

/** Remove tarefas concluídas de dias anteriores, para a lista não crescer para sempre. */
export function pruneOld(list: Todo[], now: Date): Todo[] {
  const today = dayKey(now);
  return list.filter((t) => t.date === today || !t.done);
}
