// Estado das páginas de produtividade e seus lembretes. Vive no App (não na página),
// para os lembretes funcionarem mesmo com o notch fechado.

import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { IN_TAURI } from "./settings";
import { parseIcs, todaysEvents, type CalendarEvent } from "./calendar";
import type { PageId } from "./pages";
import { useStoredState } from "./storage";
import {
  initialPomodoro,
  pausePomodoro,
  resetPomodoro,
  startPomodoro,
  tickPomodoro,
  type PomodoroDurations,
  type PomodoroState,
} from "./pomodoro";
import { addTodo, dayKey, dueTodos, markNotified, pruneOld, removeTodo, toggleTodo, type Todo } from "./todo";
import { addCup, removeCup, shouldRemindWater, todayWater, type WaterDay } from "./water";
import {
  adicionarPrazo,
  alternarConcluido,
  atualizarPrazo,
  marcarAvisados,
  prazosParaAvisar,
  removerPrazo,
  textoAviso,
  type Prazo,
  type PrazoInput,
} from "./prazos";
import {
  CRONOMETRO_PARADO,
  criarCaso,
  novoRegistro,
  type Caso,
  type CronometroHonorarios,
  type Registro,
} from "./honorarios";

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

export interface PrazosApi {
  prazos: Prazo[];
  add: (input: PrazoInput) => void;
  update: (id: string, input: PrazoInput) => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

/**
 * Prazos salvos no computador. Avisa no notch quando um prazo aberto vence hoje ou amanhã,
 * no máximo uma vez por prazo por dia. Fica no App (não na página), para avisar com o notch fechado.
 */
export function usePrazos(notify: Notify): PrazosApi {
  const [prazos, setPrazos] = useStoredState<Prazo[]>("prazos", []);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const due = prazosParaAvisar(prazos, now);
      if (due.length === 0) return;
      const text = due.length === 1 ? textoAviso(due[0], now) : `⚠️ ${due.length} prazos vencem hoje ou amanhã`;
      notify(text, "prazos");
      setPrazos((list) => marcarAvisados(list, due.map((p) => p.id), now));
    };
    check();
    const id = window.setInterval(check, CHECK_EVERY_MS);
    return () => window.clearInterval(id);
  }, [prazos, notify, setPrazos]);

  return {
    prazos,
    add: useCallback((input: PrazoInput) => setPrazos((list) => adicionarPrazo(list, input, new Date())), [setPrazos]),
    update: useCallback(
      (id: string, input: PrazoInput) => setPrazos((list) => atualizarPrazo(list, id, input)),
      [setPrazos],
    ),
    toggle: useCallback((id: string) => setPrazos((list) => alternarConcluido(list, id)), [setPrazos]),
    remove: useCallback((id: string) => setPrazos((list) => removerPrazo(list, id)), [setPrazos]),
  };
}

export interface PomodoroApi {
  state: PomodoroState;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

/**
 * Pomodoro salvo no computador. Enquanto roda, confere 1x/s se o ciclo acabou e avisa no
 * notch; sem mudança, o setState devolve o mesmo objeto e nada é redesenhado.
 */
export function usePomodoro(durations: PomodoroDurations, notify: Notify): PomodoroApi {
  const [state, setState] = useStoredState<PomodoroState>("pomodoro", initialPomodoro(durations));
  const { focusMin, breakMin } = durations;

  const stateRef = useRef(state);
  stateRef.current = state;

  // durações novas nas configurações: valem já se o timer estiver parado (senão, no próximo
  // ciclo). Não roda ao abrir o app, para não perder um ciclo pausado no meio.
  const lastDurations = useRef(`${focusMin}/${breakMin}`);
  useEffect(() => {
    const key = `${focusMin}/${breakMin}`;
    if (key === lastDurations.current) return;
    lastDurations.current = key;
    setState((p) => (p.running ? p : resetPomodoro(p, { focusMin, breakMin })));
  }, [focusMin, breakMin, setState]);

  // o aviso sai fora do setState: o React pode chamar a função de atualização duas vezes
  useEffect(() => {
    if (!state.running) return;
    const id = window.setInterval(() => {
      const r = tickPomodoro(stateRef.current, Date.now(), { focusMin, breakMin }, dayKey(new Date()));
      if (r.state === stateRef.current) return;
      setState(r.state);
      if (r.finished === "focus") notify("🍅 Foco concluído — hora da pausa", "timer");
      if (r.finished === "break") notify("☕ Pausa encerrada — de volta ao foco", "timer");
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.running, focusMin, breakMin, notify, setState]);

  return {
    state,
    start: useCallback(() => setState((p) => startPomodoro(p, Date.now())), [setState]),
    pause: useCallback(() => setState((p) => pausePomodoro(p, Date.now())), [setState]),
    reset: useCallback(() => setState((p) => resetPomodoro(p, { focusMin, breakMin })), [setState, focusMin, breakMin]),
  };
}

export interface WaterSettings {
  goalMl: number;
  cupMl: number;
  reminderMin: number;
}

export interface WaterApi {
  ml: number;
  goalMl: number;
  cupMl: number;
  reminderMin: number;
  /** Último copo ou lembrete (ms), base do próximo lembrete. */
  lastAt: number;
  drink: () => void;
  undo: () => void;
}

/** Água do dia salva no computador; lembra no notch a cada intervalo (nunca à noite). */
export function useWater({ goalMl, cupMl, reminderMin }: WaterSettings, notify: Notify): WaterApi {
  const [saved, setSaved] = useStoredState<WaterDay>("water", todayWater(undefined, new Date()));
  const [lastAt, setLastAt] = useStoredState<number>("water-last", Date.now());
  const day = todayWater(saved, new Date());

  useEffect(() => {
    const check = () => {
      const now = new Date();
      if (!shouldRemindWater(lastAt, now, reminderMin, todayWater(saved, now).ml, goalMl)) return;
      notify("💧 Hora de beber água", "water");
      setLastAt(now.getTime());
    };
    check();
    const id = window.setInterval(check, 60_000);
    return () => window.clearInterval(id);
  }, [lastAt, saved, reminderMin, goalMl, notify, setLastAt]);

  return {
    ml: day.ml,
    goalMl,
    cupMl,
    reminderMin,
    lastAt,
    drink: useCallback(() => {
      setSaved((w) => addCup(w, cupMl, new Date()));
      setLastAt(Date.now());
    }, [cupMl, setSaved, setLastAt]),
    undo: useCallback(() => setSaved((w) => removeCup(w, cupMl, new Date())), [cupMl, setSaved]),
  };
}

export interface HonorariosApi {
  casos: Caso[];
  registros: Registro[];
  cronometro: CronometroHonorarios;
  /** Cadastra um caso; false se o nome ou o valor da hora forem inválidos. */
  addCaso: (nome: string, cliente: string, valorHora: string) => boolean;
  /** Apaga o caso, seus registros e, se estiver rodando, o cronômetro (sem registrar). */
  removeCaso: (id: string) => void;
  /**
   * Inicia o cronômetro do caso. Se outro estiver rodando, ele é pausado antes e o tempo
   * vai para o registro dele, com a `nota` digitada.
   */
  start: (casoId: string, nota: string) => void;
  /** Pausa e grava o registro do caso que roda (com a nota, se houver). */
  pause: (nota: string) => void;
}

/** Casos, registros de horas e o cronômetro ativo, salvos no computador. */
export function useHonorarios(): HonorariosApi {
  const [casos, setCasos] = useStoredState<Caso[]>("honorarios-casos", []);
  const [registros, setRegistros] = useStoredState<Registro[]>("honorarios-registros", []);
  const [cronometro, setCronometro] = useStoredState<CronometroHonorarios>(
    "honorarios-cronometro",
    CRONOMETRO_PARADO,
  );
  // leitura síncrona: dois cliques seguidos não podem gravar a mesma sessão duas vezes
  const cronRef = useRef(cronometro);
  cronRef.current = cronometro;

  const pause = useCallback(
    (nota: string) => {
      const c = cronRef.current;
      if (c.casoId === null || c.inicioEm === null) return;
      const now = Date.now();
      cronRef.current = CRONOMETRO_PARADO;
      setCronometro(CRONOMETRO_PARADO);
      const registro = novoRegistro(
        crypto.randomUUID(),
        c.casoId,
        now - c.inicioEm,
        dayKey(new Date(now)),
        nota,
      );
      if (registro) setRegistros((list) => [...list, registro]);
    },
    [setCronometro, setRegistros],
  );

  return {
    casos,
    registros,
    cronometro,
    addCaso: useCallback(
      (nome: string, cliente: string, valorHora: string) => {
        const caso = criarCaso(crypto.randomUUID(), nome, cliente, valorHora);
        if (!caso) return false;
        setCasos((list) => [...list, caso]);
        return true;
      },
      [setCasos],
    ),
    removeCaso: useCallback(
      (id: string) => {
        if (cronRef.current.casoId === id) {
          cronRef.current = CRONOMETRO_PARADO;
          setCronometro(CRONOMETRO_PARADO);
        }
        setCasos((list) => list.filter((c) => c.id !== id));
        setRegistros((list) => list.filter((r) => r.casoId !== id));
      },
      [setCasos, setRegistros, setCronometro],
    ),
    start: useCallback(
      (casoId: string, nota: string) => {
        if (cronRef.current.casoId === casoId) return;
        if (cronRef.current.casoId !== null) pause(nota);
        const inicioEm = Date.now();
        cronRef.current = { casoId, inicioEm };
        setCronometro({ casoId, inicioEm });
      },
      [pause, setCronometro],
    ),
    pause,
  };
}

export interface ClipboardApi {
  enabled: boolean;
  items: string[];
  copy: (index: number) => Promise<boolean>;
  remove: (index: number) => void;
  clear: () => void;
}

/** Histórico da área de transferência, mantido pelo Rust (só na memória). */
export function useClipboardHistory(enabled: boolean): ClipboardApi {
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    if (!IN_TAURI) {
      setItems(enabled ? ["Texto copiado de exemplo", "https://github.com/WelderFernandes/win-island"] : []);
      return;
    }
    invoke<string[]>("get_clipboard_history").then(setItems).catch(console.error);
    const un = listen<string[]>("clipboard-changed", (e) => setItems(e.payload));
    return () => {
      un.then((f) => f());
    };
  }, [enabled]);

  return {
    enabled,
    items,
    copy: useCallback(
      (index: number) =>
        IN_TAURI ? invoke<boolean>("copy_clipboard_item", { index }) : Promise.resolve(true),
      [],
    ),
    remove: useCallback((index: number) => {
      if (IN_TAURI) invoke<string[]>("remove_clipboard_item", { index }).then(setItems).catch(console.error);
      else setItems((list) => list.filter((_, i) => i !== index));
    }, []),
    clear: useCallback(() => {
      if (IN_TAURI) invoke("clear_clipboard_history").catch(console.error);
      setItems([]);
    }, []),
  };
}

export interface ShelfItem {
  name: string;
  path: string;
  is_dir: boolean;
  exists: boolean;
}

export interface ShelfApi {
  items: ShelfItem[];
  /** Arquivos sendo arrastados sobre o notch agora. */
  dragging: boolean;
  open: (index: number) => void;
  reveal: (index: number) => void;
  remove: (index: number) => void;
  clear: () => void;
}

/** Prateleira mantida pelo Rust; os caminhos chegam pelo evento nativo de soltar arquivos. */
export function useShelf(): ShelfApi {
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!IN_TAURI) {
      setItems([
        { name: "Relatório.pdf", path: "C:\\Exemplo\\Relatório.pdf", is_dir: false, exists: true },
        { name: "Fotos", path: "C:\\Exemplo\\Fotos", is_dir: true, exists: true },
      ]);
      return;
    }
    invoke<ShelfItem[]>("get_shelf").then(setItems).catch(console.error);
    const offItems = listen<ShelfItem[]>("shelf-changed", (e) => setItems(e.payload));
    const offDrag = listen<boolean>("shelf-drag", (e) => setDragging(e.payload));
    return () => {
      offItems.then((f) => f());
      offDrag.then((f) => f());
    };
  }, []);

  const run = (cmd: string) => (index: number) => {
    if (IN_TAURI) invoke(cmd, { index }).catch(console.error);
  };
  return {
    items,
    dragging,
    open: useCallback(run("open_shelf_item"), []),
    reveal: useCallback(run("reveal_shelf_item"), []),
    remove: useCallback((index: number) => {
      if (IN_TAURI) invoke<ShelfItem[]>("remove_shelf_item", { index }).then(setItems).catch(console.error);
      else setItems((list) => list.filter((_, i) => i !== index));
    }, []),
    clear: useCallback(() => {
      if (IN_TAURI) invoke<ShelfItem[]>("clear_shelf").then(setItems).catch(console.error);
      else setItems([]);
    }, []),
  };
}

const CALENDAR_EVERY_MS = 15 * 60_000;
const REMIND_BEFORE_MS = 10 * 60_000;

export interface AgendaApi {
  events: CalendarEvent[];
  error: string | null;
}

/**
 * Agenda de hoje do Google Calendar (somente leitura). Sem endereço configurado, nada é
 * buscado. Avisa no notch 10 minutos antes de cada evento, uma vez por evento.
 */
export function useAgenda(url: string, notify: Notify): AgendaApi {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reminded = useRef(new Set<string>());

  useEffect(() => {
    if (!url || !IN_TAURI) {
      setEvents([]);
      setError(null);
      return;
    }
    let timer: number | undefined;
    let stopped = false;
    const load = async () => {
      try {
        const ics = await invoke<string>("fetch_calendar_ics", { url });
        if (stopped) return;
        setEvents(todaysEvents(parseIcs(ics), new Date()));
        setError(null);
      } catch (err) {
        // a mensagem vem do Rust e não contém o endereço secreto
        if (!stopped) setError(String(err));
      }
      if (!stopped) timer = window.setTimeout(load, CALENDAR_EVERY_MS);
    };
    load();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [url]);

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const e of events) {
        if (e.start === null || e.allDay) continue;
        const key = `${e.start}:${e.title}`;
        const until = e.start - now;
        if (until > 0 && until <= REMIND_BEFORE_MS && !reminded.current.has(key)) {
          reminded.current.add(key);
          notify(`📅 Em ${Math.ceil(until / 60_000)} min: ${e.title}`, "todo");
        }
      }
    };
    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [events, notify]);

  return { events, error };
}
