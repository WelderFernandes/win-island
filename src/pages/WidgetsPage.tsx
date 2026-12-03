import { invoke } from "@tauri-apps/api/core";
import { LayoutGrid } from "lucide-react";
import { useClock } from "../clock";
import { formatFocus } from "../pomodoro";
import type { PomodoroApi, TodosApi, WaterApi } from "../productivity";
import { IN_TAURI, type Settings } from "../settings";
import { todayTodos } from "../todo";
import type { WeatherState } from "../useWeather";
import { formatLiters } from "../water";
import {
  activeWidgets,
  countdownDate,
  daysToFullMoon,
  daysUntil,
  moonPhase,
  timeZoneName,
  weatherInfo,
  worldClock,
  type WidgetId,
} from "../widgets";

export interface WidgetsProps {
  settings: Settings;
  weather: WeatherState;
  battery: { percent: number; charging: boolean; hasBattery: boolean };
  pomodoro: PomodoroApi;
  water: WaterApi;
  todos: TodosApi;
}

/** Até dois widgets lado a lado, escolhidos nas configurações. */
export default function WidgetsPage(props: WidgetsProps) {
  const now = useClock(true);
  const ids = activeWidgets(props.settings.widgets);
  if (ids.length === 0) return <WidgetsEmpty />;
  return (
    <div className={`widgets${ids.length === 1 ? " single" : ""}`} onClick={(e) => e.stopPropagation()}>
      {ids.map((id) => (
        <Widget key={id} id={id} now={now} {...props} />
      ))}
    </div>
  );
}

/** Nenhum widget escolhido: explica o que fazer e leva às configurações. */
function WidgetsEmpty() {
  return (
    <div className="widgets-empty" onClick={(e) => e.stopPropagation()}>
      <LayoutGrid size={26} aria-hidden="true" />
      <span className="widgets-empty-title">Nenhum widget por enquanto</span>
      <span className="widgets-empty-hint">Escolha até dois widgets para aparecer aqui.</span>
      <button className="widget-cta" onClick={openSettings}>
        Abrir configurações
      </button>
    </div>
  );
}

const openSettings = () => {
  if (IN_TAURI) invoke("open_settings").catch(console.error);
};

function Widget({ id, now, ...p }: WidgetsProps & { id: WidgetId; now: Date }) {
  switch (id) {
    case "weather": {
      const w = p.weather;
      if (w.status === "no-city")
        return (
          <Card title="Clima">
            <button className="widget-cta" onClick={openSettings}>
              Escolher cidade
            </button>
          </Card>
        );
      if (w.status !== "ok") return <Card title="Clima" big="…" sub={w.status === "error" ? "Sem conexão" : "Carregando"} />;
      const info = weatherInfo(w.forecast.code, w.forecast.isDay);
      return (
        <Card
          title={p.settings.weather_place.split(",")[0]}
          big={`${info.emoji} ${w.forecast.temp}°`}
          sub={`${info.label} · ${w.forecast.max}° / ${w.forecast.min}°`}
        />
      );
    }
    case "clock": {
      const c = worldClock(p.settings.world_clock_tz, now);
      const diff = c ? (c.offsetHours === 0 ? "mesmo horário" : `${c.offsetHours > 0 ? "+" : "−"}${Math.abs(c.offsetHours)} h`) : "";
      return <Card title={timeZoneName(p.settings.world_clock_tz)} big={c?.time ?? "--:--"} sub={diff} />;
    }
    case "moon": {
      const m = moonPhase(now);
      const toFull = Math.round(daysToFullMoon(m));
      return (
        <Card
          title="Lua"
          big={`${m.emoji} ${Math.round(m.illumination * 100)}%`}
          sub={`${m.name}${toFull > 0 && m.name !== "Lua cheia" ? ` · cheia em ${toFull} d` : ""}`}
        />
      );
    }
    case "countdown": {
      const days = daysUntil(countdownDate(p.settings.countdown_date, now), now);
      const label = p.settings.countdown_label || "Ano Novo";
      if (days === null) return <Card title={label} big="—" sub="Data inválida" />;
      if (days === 0) return <Card title={label} big="Hoje!" sub="🎉" />;
      return days > 0 ? (
        <Card title={label} big={`${days}`} sub={days === 1 ? "dia" : "dias"} />
      ) : (
        <Card title={label} big={`${-days}`} sub={-days === 1 ? "dia atrás" : "dias atrás"} />
      );
    }
    case "battery":
      return p.battery.hasBattery ? (
        <Card
          title="Bateria"
          big={`${p.battery.charging ? "⚡" : "🔋"} ${p.battery.percent}%`}
          sub={p.battery.charging ? "Carregando" : "Na bateria"}
        />
      ) : (
        <Card title="Bateria" big="🔌" sub="Sem bateria (na tomada)" />
      );
    case "today": {
      const list = todayTodos(p.todos.todos, now);
      const done = list.filter((t) => t.done).length;
      return (
        <Card title="Hoje">
          <ul className="widget-today">
            <li>🍅 {formatFocus(p.pomodoro.state.focusMsToday)} de foco</li>
            <li>
              💧 {formatLiters(p.water.ml)} de {formatLiters(p.water.goalMl)}
            </li>
            <li>
              ✅ {done}/{list.length} tarefas
            </li>
          </ul>
        </Card>
      );
    }
  }
}

function Card(props: { title: string; big?: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="widget">
      <span className="widget-title">{props.title}</span>
      {props.big && <span className="widget-big">{props.big}</span>}
      {props.sub && <span className="widget-sub">{props.sub}</span>}
      {props.children}
    </div>
  );
}
