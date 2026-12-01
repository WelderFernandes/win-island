// Dados das páginas (tarefas, água, pomodoro), salvos no armazenamento local do app.

import { useEffect, useState } from "react";

const PREFIX = "win-island:";

/** Lê o JSON salvo; sem dado, corrompido ou de outro formato (lista × objeto) → \`initial\`. */
export function parseStored<T>(raw: string | null, initial: T): T {
  if (raw === null) return initial;
  try {
    const value = JSON.parse(raw);
    const sameShape = Array.isArray(initial) === Array.isArray(value) && typeof value === typeof initial;
    return sameShape && value !== null ? (value as T) : initial;
  } catch {
    return initial;
  }
}

/** useState que persiste em localStorage com a chave \`win-island:<key>\`. */
export function useStoredState<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => parseStored(localStorage.getItem(PREFIX + key), initial));
  useEffect(() => {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}
