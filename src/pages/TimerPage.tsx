import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { PomodoroApi } from "../productivity";
import { formatFocus, formatTimer, remainingMs } from "../pomodoro";

/** Pomodoro: tempo restante do ciclo, iniciar/pausar, reiniciar e o foco acumulado hoje. */
export default function TimerPage({ api }: { api: PomodoroApi }) {
  const { state } = api;
  // só esta página redesenha a cada segundo, e só enquanto o timer roda
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!state.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [state.running, state.endsAt]);

  const focus = state.mode === "focus";
  return (
    <div className="timer" onClick={(e) => e.stopPropagation()}>
      <div className="timer-main">
        <span className={focus ? "timer-mode focus" : "timer-mode"}>{focus ? "Foco" : "Pausa"}</span>
        <span className="timer-clock" aria-live="off">
          {formatTimer(remainingMs(state, state.running ? Math.max(now, Date.now()) : now))}
        </span>
      </div>
      <div className="timer-actions">
        <button className="ctrl-btn" onClick={api.reset} aria-label="Reiniciar ciclo" title="Reiniciar ciclo">
          <RotateCcw size={16} />
        </button>
        <button
          className="ctrl-btn timer-toggle"
          onClick={state.running ? api.pause : api.start}
          aria-label={state.running ? "Pausar" : "Iniciar"}
        >
          {state.running ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
        <span className="timer-today" title="Foco concluído hoje">
          Hoje: {formatFocus(state.focusMsToday)}
        </span>
      </div>
    </div>
  );
}
