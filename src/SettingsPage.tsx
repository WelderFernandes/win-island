import { useEffect, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { invoke } from "@tauri-apps/api/core";
import {
  CalendarDays,
  ClipboardList,
  Info,
  Layers,
  LayoutGrid,
  Music,
  RefreshCw,
  Settings2,
  Sparkles,
  Timer,
  type LucideIcon,
} from "lucide-react";
import UpdatePanel from "./UpdatePanel";
import { ALL_PAGES, DEFAULT_PAGES, movePage, normalizePages, togglePage, type PageId } from "./pages";
import {
  ALL_WIDGETS,
  DEFAULT_WIDGETS,
  TIME_ZONES,
  activeWidgets,
  geocodeUrl,
  parseGeocode,
  type WidgetId,
} from "./widgets";
import {
  IN_TAURI,
  clampSetting,
  updateSettings,
  useSettings,
  type BoolSetting,
  type NumberSetting,
} from "./settings";
import { ACCENT_PRESETS } from "./accent";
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
    key: "auto_update",
    title: "Verificar atualizações sozinho",
    hint: "Checa ao abrir e a cada 6 horas. Só avisa: a instalação é sempre sua escolha.",
  },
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

type CategoryId =
  | "general"
  | "music"
  | "pages"
  | "widgets"
  | "productivity"
  | "calendar"
  | "ai"
  | "clipboard"
  | "updates"
  | "about";

const CATEGORIES: { id: CategoryId; title: string; icon: LucideIcon; tint: string }[] = [
  { id: "general", title: "Geral", icon: Settings2, tint: "#8e8e93" },
  { id: "music", title: "Música e letras", icon: Music, tint: "#ff375f" },
  { id: "pages", title: "Páginas", icon: Layers, tint: "#0a84ff" },
  { id: "widgets", title: "Widgets", icon: LayoutGrid, tint: "#5e5ce6" },
  { id: "productivity", title: "Produtividade", icon: Timer, tint: "#ff9f0a" },
  { id: "calendar", title: "Google Calendar", icon: CalendarDays, tint: "#30d158" },
  { id: "ai", title: "Inteligência artificial", icon: Sparkles, tint: "#bf5af2" },
  { id: "clipboard", title: "Área de transferência", icon: ClipboardList, tint: "#64d2ff" },
  { id: "updates", title: "Atualizações", icon: RefreshCw, tint: "#bf5af2" },
  { id: "about", title: "Sobre", icon: Info, tint: "#636366" },
];

/** Título de cada categoria, com a seção (grupo) e os campos dela. */
function Group(props: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h2>{props.title}</h2>
      <section>{props.children}</section>
    </>
  );
}

export default function SettingsPage() {
  const settings = useSettings();
  const [autostart, setAutostart] = useState(false);
  const [active, setActive] = useState<CategoryId>("general");

  useEffect(() => {
    document.title = "win-island — Configurações";
    if (IN_TAURI) invoke<boolean>("get_autostart").then(setAutostart).catch(console.error);
  }, []);

  const toggleAutostart = async () => {
    if (!IN_TAURI) return setAutostart((v) => !v);
    setAutostart(await invoke<boolean>("set_autostart", { enabled: !autostart }));
  };

  const flip = (key: BoolSetting) => () => updateSettings({ [key]: !settings[key] }).catch(console.error);
  const byKey = (keys: BoolSetting[]) => OPTIONS.filter((o) => keys.includes(o.key));
  const option = (o: Option) => (
    <Toggle
      key={o.key}
      title={o.title}
      hint={o.hint}
      checked={settings[o.key]}
      disabled={o.requires ? !settings[o.requires] : false}
      onChange={flip(o.key)}
    />
  );

  const body: Record<CategoryId, React.ReactNode> = {
    general: (
      <>
        <Group title="Aparência">
          <AccentPicker />
        </Group>
        <Group title="Inicialização">
          <Toggle
            title="Iniciar com o Windows"
            hint="Abre o win-island automaticamente ao entrar no Windows."
            checked={autostart}
            onChange={toggleAutostart}
          />
        </Group>
        <Group title="Notch">
          {byKey(["hide_in_fullscreen", "show_clock"]).map(option)}
        </Group>
      </>
    ),
    music: (
      <Group title="Player">{byKey(["show_lyrics", "lyrics_in_notch", "art_colors"]).map(option)}</Group>
    ),
    pages: (
      <Group title="Ordem e visibilidade">
        <PagesEditor pages={normalizePages(settings.pages)} />
      </Group>
    ),
    widgets: (
      <Group title="Widgets">
        <WidgetsEditor />
      </Group>
    ),
    productivity: (
      <>
        <Group title="Pomodoro">
          {NUMBERS.filter((n) => n.key.startsWith("pomodoro")).map((n) => (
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
        </Group>
        <Group title="Água">
          {NUMBERS.filter((n) => n.key.startsWith("water")).map((n) => (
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
        </Group>
      </>
    ),
    calendar: (
      <Group title="Agenda">
        <CalendarField />
      </Group>
    ),
    ai: (
      <Group title="Texto copiado (OCR)">
        <AiField />
      </Group>
    ),
    clipboard: (
      <Group title="Histórico">{byKey(["clipboard_history"]).map(option)}</Group>
    ),
    updates: (
      <>
        <Group title="Verificação">{byKey(["auto_update"]).map(option)}</Group>
        <Group title="Versão">
          <UpdatePanel />
        </Group>
      </>
    ),
    about: (
      <Group title="win-island">
        <div className="about">
          <p>Notch para Windows, com música, tarefas, widgets e mais.</p>
          <p className="muted">Código aberto sob a licença Apache-2.0.</p>
          <p className="muted">
            Suas preferências ficam neste computador e valem na hora. Nada é enviado a terceiros, exceto as buscas
            opcionais (letras, clima e agenda).
          </p>
        </div>
      </Group>
    ),
  };

  return (
    <main className="settings-shell">
      <LayoutGroup id="settings-nav">
        <nav className="sidebar" aria-label="Categorias">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const isActive = active === c.id;
            return (
              <button
                key={c.id}
                className={isActive ? "nav-item active" : "nav-item"}
                onClick={() => setActive(c.id)}
                aria-current={isActive ? "page" : undefined}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    className="nav-pill"
                    transition={{ type: "spring", stiffness: 500, damping: 40, mass: 0.8 }}
                  />
                )}
                <span className="nav-tile" style={{ background: c.tint }}>
                  <Icon size={14} strokeWidth={2.2} />
                </span>
                <span className="nav-label">{c.title}</span>
              </button>
            );
          })}
        </nav>
      </LayoutGroup>

      <div className="content">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            className="pane"
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
          >
            <h1>{CATEGORIES.find((c) => c.id === active)?.title}</h1>
            {body[active]}
          </motion.div>
        </AnimatePresence>
        <p className="foot">As preferências são salvas neste computador e aplicadas na hora.</p>
      </div>
    </main>
  );
}

/** Escolha da cor de destaque: "Automática" usa a capa do álbum; as outras são fixas. */
function AccentPicker() {
  const settings = useSettings();
  return (
    <div className="accent-picker" role="radiogroup" aria-label="Cor de destaque">
      {ACCENT_PRESETS.map((p) => {
        const selected = settings.accent === p.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={p.label}
            title={p.label}
            className={`accent-swatch${selected ? " selected" : ""}`}
            style={p.color ? { background: p.color } : undefined}
            onClick={() => updateSettings({ accent: p.id }).catch(console.error)}
          >
            {p.id === "auto" ? "Auto" : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Ação de IA sobre o texto que o OCR copia. Desligada por padrão: quando ligada, o texto vai
 * para a API da Anthropic. A chave fica no Gerenciador de Credenciais do Windows.
 */
function AiField() {
  const settings = useSettings();
  const [keySaved, setKeySaved] = useState(false);
  const [key, setKey] = useState("");
  const [lang, setLang] = useState(settings.ai_target_lang);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setLang(settings.ai_target_lang), [settings.ai_target_lang]);
  useEffect(() => {
    if (!IN_TAURI) return;
    invoke<boolean>("ai_api_key_saved").then(setKeySaved).catch(console.error);
  }, []);

  const saveKey = async () => {
    setMessage(null);
    try {
      await invoke("set_ai_api_key", { key });
      setKey("");
      setKeySaved(key.trim() !== "");
      setMessage(key.trim() ? "Chave salva." : "Chave removida.");
    } catch (err) {
      setMessage(String(err));
    }
  };

  return (
    <>
      <label className="toggle">
        <span className="text">
          <span className="title">Ação</span>
          <span className="hint">
            Depois de ler um texto com Ctrl+Alt+T, resume ou traduz e copia o resultado. Com a opção desligada, o texto nunca sai do computador.
          </span>
        </span>
        <span className="number">
          <select
            className="text-input"
            value={settings.ai_action}
            onChange={(e) => updateSettings({ ai_action: e.target.value }).catch(console.error)}
            aria-label="Ação de IA"
          >
            <option value="off">Desligada</option>
            <option value="summarize">Resumir</option>
            <option value="translate">Traduzir</option>
          </select>
        </span>
      </label>
      {settings.ai_action === "translate" && (
        <label className="toggle">
          <span className="text">
            <span className="title">Idioma da tradução</span>
          </span>
          <span className="number">
            <input
              className="text-input"
              type="text"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              onBlur={() => updateSettings({ ai_target_lang: lang.trim() || "inglês" }).catch(console.error)}
              aria-label="Idioma da tradução"
            />
          </span>
        </label>
      )}
      <label className="toggle">
        <span className="text">
          <span className="title">Chave de API da Anthropic</span>
          <span className="hint">
            {message ?? (keySaved ? "Chave salva neste computador." : "Nenhuma chave salva.")}
          </span>
        </span>
        <span className="number">
          <input
            className="text-input url"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveKey()}
            aria-label="Chave de API da Anthropic"
            placeholder={keySaved ? "•••••• (salva)" : "sk-ant-…"}
          />
          <button type="button" className="text-input" onClick={saveKey} disabled={!key.trim() && !keySaved}>
            {key.trim() ? "Salvar" : "Remover"}
          </button>
        </span>
      </label>
    </>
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
  const active = activeWidgets(settings.widgets);
  const slots: (WidgetId | null)[] = [active[0] ?? null, active[1] ?? null];
  const [city, setCity] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  const save = (widgets: WidgetId[]) => updateSettings({ widgets }).catch(console.error);

  const pick = (slot: 0 | 1, id: WidgetId | null) => {
    const next = [...slots];
    // escolher no outro lado o widget que já está aqui troca os dois de lugar
    if (id && next[1 - slot] === id) next[1 - slot] = next[slot];
    next[slot] = id;
    save(next.filter((w): w is WidgetId => w !== null));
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
            value={slots[slot] ?? ""}
            onChange={(e) => pick(slot, (e.target.value || null) as WidgetId | null)}
          >
            <option value="">Nenhum</option>
            {ALL_WIDGETS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
      ))}

      <div className="toggle">
        <span className="text">
          <span className="title">{active.length === 0 ? "Nenhum widget escolhido" : "Widgets"}</span>
          <span className="hint">
            {active.length === 0
              ? "A página Widgets fica vazia até você escolher um."
              : "Remova todos ou volte ao padrão de clima e relógio."}
          </span>
        </span>
        <span className="widgets-actions">
          <button className="small-btn" type="button" onClick={() => save(DEFAULT_WIDGETS.slice() as WidgetId[])}>
            Restaurar padrão
          </button>
          <button className="small-btn" type="button" disabled={active.length === 0} onClick={() => save([])}>
            Remover todos
          </button>
        </span>
      </div>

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
      <div className="page-row">
        <span className="text">
          <span className="title">{pages.length === 1 ? "Só a Música está ativa" : "Páginas extras"}</span>
          <span className="hint">
            {pages.length === 1
              ? "O notch mostra só a Música. Ative outras páginas acima."
              : "Remova todas as páginas extras (a Música continua) ou volte ao padrão."}
          </span>
        </span>
        <span className="widgets-actions">
          <button className="small-btn" type="button" onClick={() => save(DEFAULT_PAGES)}>
            Restaurar padrão
          </button>
          <button className="small-btn" type="button" disabled={pages.length === 1} onClick={() => save(["music"])}>
            Remover todas
          </button>
        </span>
      </div>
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
