// Estado das páginas de produtividade e seus lembretes. Vive no App (não na página),
// para os lembretes funcionarem mesmo com o notch fechado.

import { useCallback, useEffect } from "react";
import type { PageId } from "./pages";
import { useStoredState } from "./storage";
import { addTodo, dueTodos, markNotified, pruneOld, removeTodo, toggleTodo, type Todo } from "./todo";

export type Notify = (text: string, page?: PageId) => void;

const CHECK_EVERY_MS = 20_000;

export interface TodosApi {
  todos: Todo[];
  add: (input: string) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

/** Tarefas salvas no computador; avisa no notch quando o horário de uma chega. */
export function useTodos(notify: Notify): TodosApi {
  const [todos, setTodos] = useStoredState<Todo[]>("todos", []);

  useEffect(() => {
    setTodos((list) => pruneOld(list, new Date()));
    // só ao abrir o app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const check = () => {
      const due = dueTodos(todos, new Date());
      if (due.length === 0) return;
      notify(due.length === 1 ? `⏰ ${due[0].text}` : `⏰ ${due[0].text} e mais ${due.length - 1}`, "todo");
      setTodos((list) => markNotified(list, due.map((t) => t.id)));
    };
    check();
    const id = window.setInterval(check, CHECK_EVERY_MS);
    return () => window.clearInterval(id);
  }, [todos, notify, setTodos]);

  return {
    todos,
    add: useCallback((input: string) => setTodos((list) => addTodo(list, input, new Date())), [setTodos]),
    toggle: useCallback((id: string) => setTodos((list) => toggleTodo(list, id)), [setTodos]),
    remove: useCallback((id: string) => setTodos((list) => removeTodo(list, id)), [setTodos]),
  };
}
