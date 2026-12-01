import { describe, expect, it } from "vitest";
import { addTodo, dayKey, dueTodos, markNotified, parseTime, removeTodo, todayTodos, toggleTodo, type Todo } from "./todo";

const NOW = new Date(2026, 11, 1, 14, 30); // 1 dez 2026, 14:30

describe("parseTime", () => {
  it("aceita HH:MM e H:MM", () => {
    expect(parseTime("09:05")).toBe("09:05");
    expect(parseTime("9:05")).toBe("09:05");
    expect(parseTime("23:59")).toBe("23:59");
  });

  it("rejeita horários inválidos", () => {
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("abc")).toBeNull();
    expect(parseTime("")).toBeNull();
  });
});

describe("addTodo", () => {
  it("separa um horário no fim do texto (ex.: 'Reunião 15:00')", () => {
    const [t] = addTodo([], "Reunião com o time 15:00", NOW);
    expect(t.text).toBe("Reunião com o time");
    expect(t.time).toBe("15:00");
    expect(t.date).toBe(dayKey(NOW));
    expect(t.done).toBe(false);
  });

  it("aceita tarefas sem horário e ignora texto vazio", () => {
    expect(addTodo([], "Regar as plantas", NOW)[0].time).toBeNull();
    expect(addTodo([], "   ", NOW)).toEqual([]);
  });
});

describe("toggleTodo / removeTodo", () => {
  it("marca, desmarca e remove pelo id", () => {
    const list = addTodo([], "A", NOW);
    const id = list[0].id;
    expect(toggleTodo(list, id)[0].done).toBe(true);
    expect(toggleTodo(toggleTodo(list, id), id)[0].done).toBe(false);
    expect(removeTodo(list, id)).toEqual([]);
  });
});

describe("todayTodos", () => {
  it("mostra as de hoje ordenadas: com horário primeiro, por horário", () => {
    const old: Todo = { id: "o", text: "Ontem", time: null, done: false, date: "2026-11-30", notified: false };
    let list = [old];
    list = addTodo(list, "Sem horário", NOW);
    list = addTodo(list, "Tarde 16:00", NOW);
    list = addTodo(list, "Manhã 09:00", NOW);
    expect(todayTodos(list, NOW).map((t) => t.text)).toEqual(["Manhã", "Tarde", "Sem horário"]);
  });
});

describe("dueTodos", () => {
  it("avisa tarefas de hoje cujo horário chegou, uma vez só", () => {
    let list = addTodo([], "Agora 14:30", NOW);
    list = addTodo(list, "Depois 15:00", NOW);
    list = addTodo(list, "Antes 13:00", NOW);
    const due = dueTodos(list, NOW).map((t) => t.text);
    expect(due).toEqual(["Antes", "Agora"]); // por horário
    const after = markNotified(list, dueTodos(list, NOW).map((t) => t.id));
    expect(dueTodos(after, NOW)).toEqual([]);
  });

  it("não avisa tarefas concluídas nem sem horário", () => {
    let list = addTodo([], "Feita 10:00", NOW);
    list = toggleTodo(list, list[0].id);
    list = addTodo(list, "Livre", NOW);
    expect(dueTodos(list, NOW)).toEqual([]);
  });
});
