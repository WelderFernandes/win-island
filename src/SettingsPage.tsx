import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ALL_PAGES, movePage, normalizePages, togglePage, type PageId } from "./pages";
import { ALL_WIDGETS, TIME_ZONES, geocodeUrl, normalizeWidgets, parseGeocode, type WidgetId } from "./widgets";
import {
  IN_TAURI,
  clampSetting,
  updateSettings,
  useSettings,
  type BoolSetting,
  type NumberSetting,
} from "./settings";
import "./SettingsPage.css";

type Option = { key: BoolSetting; title: string; hint: string; requires?: BoolSetting };

const NUMBERS: { key: NumberSetting; title: string; hint: string; unit: string }[] = [
  { key: "pomodoro_focus_min", title: "Foco do Pomodoro", hint: "Duração de cada ciclo de foco.", unit: "min" },
  { key: "pomodoro_break_min", title: "Pausa do Pomodoro", hint: "Duração da pausa entre focos.", unit: "min" },
  { key: "water_goal_ml", title: "Meta de água", hint: "Quanto beber por dia.", unit: "ml" },
  { key: "water_cup_ml", title: "Tamanho do copo", hint: "Quanto soma cada toque em “+1 copo”.", unit: "ml" },
  {
    key: "water_reminder_min",
    title: "Lembrete de água",
    hint: "Intervalo entre lembretes (0 desliga). Nunca entre 22h e 8h.",
    unit: "min",
  },
];

const OPTIONS: Option[] = [
  {
    key: "hide_in_fullscreen",
    title: "Esconder em tela cheia",
    hint: "Some durante jogos, vídeos e apresentações em tela cheia.",
  },
  {
    key: "show_clock",
    title: "Mostrar data e hora",
    hint: "Hora no notch compacto e data no player.",
  },
  {
    key: "show_lyrics",
    title: "Letras sincronizadas",
    hint: "Busca a letra no LRCLIB. O título e o artista da faixa são enviados a lrclib.net.",
  },
  {
    key: "lyrics_in_notch",
    title: "Letra no notch",
    hint: "Mostra a linha atual da letra direto no notch, sem abrir o player.",
    requires: "show_lyrics",
  },
  {
    key: "art_colors",
    title: "Cores da capa",
    hint: "Tinge o player com a cor predominante da capa do álbum.",
  },
  {
    key: "clipboard_history",
    title: "Histórico da área de transferência",
    hint: "Guarda os últimos 20 textos copiados, só na memória (some ao fechar o app). O que o gerenciador de senhas marca como privado fica de fora.",
  },
];

export default function SettingsPage() {
  const settings = useSettings();
  const [autostart, setAutostart] = useState(false);

  useEffect(() => {
    document.title = "win-island — Configurações";
    if (IN_TAURI) invoke<boolean>("get_autostart").then(setAutostart).catch(console.error);
  }, []);

  const toggleAutostart = async () => {
    if (!IN_TAURI) return setAutostart((v) => !v);
    setAutostart(await invoke<boolean>("set_autostart", { enabled: !autostart }));
  };

  return (
    <main className="settings">
      <h1>Configurações</h1>

      <section>
        {OPTIONS.map((o) => (
          <Toggle
            key={o.key}
            title={o.title}
            hint={o.hint}
            checked={settings[o.key]}
            disabled={o.requires ? !settings[o.requires] : false}
            onChange={() => updateSettings({ [o.key]: !settings[o.key] }).catch(console.error)}
          />
        ))}
      </section>

      <h2>Páginas do notch</h2>
      <section>
        <PagesEditor pages={normalizePages(settings.pages)} />
      </section>

      <h2>Google Calendar</h2>
      <section>
        <CalendarField />
      </section>

      <h2>Widgets</h2>
      <section>
        <WidgetsEditor />
      </section>

      <h2>Produtividade</h2>
      <section>
        {NUMBERS.map((n) => (
          <NumberField
            key={n.key}
            title={n.title}
            hint={n.hint}
            unit={n.unit}
            value={settings[n.key]}
            onCommit={(text) => {
              const value = clampSetting(n.key, text);
              if (value !== null) updateSettings({ [n.key]: value }).catch(console.error);
            }}
          />
        ))}
      </section>

      <section>
        <Toggle
          title="Iniciar com o Windows"
          hint="Abre o win-island automaticamente ao entrar no Windows."
          checked={autostart}
          onChange={toggleAutostart}
        />
      </section>

      <p className="foot">As preferências são salvas neste computador e aplicadas na hora.</p>
    </main>
  );
}

/** Endereço iCal secreto do Google Calendar: a agenda do dia aparece nas Tarefas. */
function CalendarField() {
  const settings = useSettings();
  const [text, setText] = useState(settings.calendar_ics_url);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setText(settings.calendar_ics_url), [settings.calendar_ics_url]);

  const save = () => {
    const value = text.trim();
    if (value && !value.startsWith("https://calendar.google.com/calendar/ical/")) {
      setMessage("Use o endereço iCal secreto do Google Calendar (começa com calendar.google.com).");
      return;
    }
    setMessage(null);
    updateSettings({ calendar_ics_url: value }).catch(console.error);
  };

  return (
    <label className="toggle">
      <span className="text">
        <span className="title">Endereço iCal secreto</span>
        <span className="hint">
          {message ??
            "Dá acesso de leitura à sua agenda. Fica só neste computador. Vazio = desligado. Veja em calendar.google.com → Configurações do calendário → Endereço secreto no formato iCal."}
        </span>
      </span>
      <span className="number">
        <input
          className="text-input url"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          aria-label="Endereço iCal secreto"
          placeholder="https://calendar.google.com/…"
        />
      </span>
    </label>
  );
}

/** Escolha dos dois widgets, cidade do clima, fuso do relógio e contagem regressiva. */
function WidgetsEditor() {
  const settings = useSettings();
  const [left, right] = normalizeWidgets(settings.widgets);
  const [city, setCity] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const pick = (slot: 0 | 1, id: WidgetId) => {
    const other = slot === 0 ? right : left;
    // escolher no outro lado o widget que já está aqui troca os dois de lugar
    const pair = slot === 0 ? [id, id === other ? left : other] : [id === other ? right : other, id];
    updateSettings({ widgets: pair }).catch(console.error);
  };

  const searchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim()) return;
    setStatus("Buscando…");
    try {
      const place = parseGeocode(await (await fetch(geocodeUrl(city.trim()))).json());
      if (!place) return setStatus("Cidade não encontrada.");
      await updateSettings({
        weather_place: place.region ? `${place.name}, ${place.region}` : place.name,
        weather_lat: place.latitude,
        weather_lon: place.longitude,
      });
      setCity("");
      setStatus(null);
    } catch {
      setStatus("Sem conexão para buscar a cidade.");
    }
  };

  return (
    <>
      {([0, 1] as const).map((slot) => (
        <label className="toggle" key={slot}>
          <span className="text">
            <span className="title">{slot === 0 ? "Widget da esquerda" : "Widget da direita"}</span>
          </span>
          <select
            className="select"
            value={slot === 0 ? left : right}
            onChange={(e) => pick(slot, e.target.value as WidgetId)}
          >
            {ALL_WIDGETS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
      ))}

      <form className="toggle" onSubmit={searchCity}>
        <span className="text">
          <span className="title">Cidade do clima</span>
          <span className="hint">
            {settings.weather_place
              ? `Atual: ${settings.weather_place}. `
              : "Sem cidade, o clima não acessa a internet. "}
            Dados do Open-Meteo; só as coordenadas da cidade são enviadas.
          </span>
          {status && <span className="hint status">{status}</span>}
        </span>
        <span className="number">
          <input
            className="text-input"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Ex.: Recife"
            aria-label="Buscar cidade"
          />
          <button className="small-btn" type="submit">
            Buscar
          </button>
        </span>
      </form>

      <label className="toggle">
        <span className="text">
          <span className="title">Fuso do relógio mundial</span>
        </span>
        <select
          className="select"
          value={settings.world_clock_tz}
          onChange={(e) => updateSettings({ world_clock_tz: e.target.value }).catch(console.error)}
        >
          {TIME_ZONES.map(([tz, name]) => (
            <option key={tz} value={tz}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label className="toggle">
        <span className="text">
          <span className="title">Contagem regressiva</span>
          <span className="hint">Sem data, conta até o próximo Ano Novo.</span>
        </span>
        <span className="number">
          <input
            className="text-input"
            defaultValue={settings.countdown_label}
            key={settings.countdown_label}
            maxLength={30}
            aria-label="Nome da contagem"
            onBlur={(e) => updateSettings({ countdown_label: e.target.value.trim() || "Ano Novo" }).catch(console.error)}
          />
          <input
            className="text-input date"
            type="date"
            value={settings.countdown_date}
            aria-label="Data da contagem"
            onChange={(e) => updateSettings({ countdown_date: e.target.value }).catch(console.error)}
          />
        </span>
      </label>
    </>
  );
}

/** Páginas visíveis na ordem configurada (com setas), depois as escondidas. */
function PagesEditor({ pages }: { pages: PageId[] }) {
  const hidden = ALL_PAGES.filter((p) => !pages.includes(p.id)).map((p) => p.id);
  const title = (id: PageId) => ALL_PAGES.find((p) => p.id === id)?.title ?? id;
  const save = (next: PageId[]) => updateSettings({ pages: next }).catch(console.error);

  return (
    <>
      {[...pages, ...hidden].map((id) => {
        const visible = pages.includes(id);
        const index = pages.indexOf(id);
        return (
          <div className="page-row" key={id}>
            <span className={visible ? "title" : "title off"}>{title(id)}</span>
            {visible && (
              <span className="arrows">
                <button
                  aria-label={`Mover ${title(id)} para cima`}
                  disabled={index === 0}
                  onClick={() => save(movePage(pages, id, -1))}
                >
                  ▲
                </button>
                <button
                  aria-label={`Mover ${title(id)} para baixo`}
                  disabled={index === pages.length - 1}
                  onClick={() => save(movePage(pages, id, 1))}
                >
                  ▼
                </button>
              </span>
            )}
            <input
              type="checkbox"
              role="switch"
              aria-label={visible ? `Esconder ${title(id)}` : `Mostrar ${title(id)}`}
              checked={visible}
              disabled={id === "music"}
              onChange={() => save(togglePage(pages, id))}
            />
          </div>
        );
      })}
    </>
  );
}

/** Campo numérico que salva ao sair do campo ou com Enter (o valor é limitado à faixa). */
function NumberField(props: {
  title: string;
  hint: string;
  unit: string;
  value: number;
  onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);
  return (
    <label className="toggle">
      <span className="text">
        <span className="title">{props.title}</span>
        <span className="hint">{props.hint}</span>
      </span>
      <span className="number">
        <input
          type="number"
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => props.onCommit(text)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        <span className="unit">{props.unit}</span>
      </span>
    </label>
  );
}

function Toggle(props: {
  title: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
}) {
  return (
    <label className={props.disabled ? "toggle sub disabled" : "toggle"}>
      <span className="text">
        <span className="title">{props.title}</span>
        <span className="hint">{props.hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={props.checked && !props.disabled}
        disabled={props.disabled}
        onChange={props.onChange}
      />
    </label>
  );
}
