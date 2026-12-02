import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import type { AgendaApi, TodosApi } from "../productivity";
import { formatClock } from "../clock";
import { todayTodos } from "../todo";

/** Tarefas de hoje: a agenda do Google (se configurada), o campo para adicionar e a lista. */
export default function TodoPage({ api, agenda }: { api: TodosApi; agenda: AgendaApi }) {
  const [input, setInput] = useState("");
  const list = todayTodos(api.todos, new Date());
  const done = list.filter((t) => t.done).length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    api.add(input);
    setInput("");
  };

  return (
    <div className="todo" onClick={(e) => e.stopPropagation()}>
      {(agenda.events.length > 0 || agenda.error) && (
        <div className="agenda">
          {agenda.error ? (
            <span className="agenda-error">Agenda: {agenda.error}</span>
          ) : (
            agenda.events.slice(0, 3).map((e, i) => (
              <span className="agenda-item" key={i}>
                <span className="agenda-time">{e.allDay || e.start === null ? "dia todo" : formatClock(new Date(e.start))}</span>
                {e.title}
              </span>
            ))
          )}
        </div>
      )}
      <form className="todo-add" onSubmit={submit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nova tarefa… (ex.: Reunião 15:00)"
          aria-label="Nova tarefa"
          maxLength={120}
        />
        <button type="submit" className="ctrl-btn hdr-btn" aria-label="Adicionar tarefa" disabled={!input.trim()}>
          <Plus size={16} />
        </button>
        <span className="todo-count">
          {done}/{list.length}
        </span>
      </form>

      {list.length === 0 ? (
        <p className="page-empty">Nenhuma tarefa para hoje.</p>
      ) : (
        <ul className="todo-list">
          {list.map((t) => (
            <li key={t.id} className={t.done ? "done" : undefined}>
              <button
                className="todo-check"
                role="checkbox"
                aria-checked={t.done}
                aria-label={t.done ? `Desmarcar ${t.text}` : `Concluir ${t.text}`}
                onClick={() => api.toggle(t.id)}
              >
                {t.done && <Check size={11} strokeWidth={3} />}
              </button>
              <span className="todo-text">{t.text}</span>
              {t.time && <span className="todo-time">{t.time}</span>}
              <button className="todo-remove" aria-label={`Remover ${t.text}`} onClick={() => api.remove(t.id)}>
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
