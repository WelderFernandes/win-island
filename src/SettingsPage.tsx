import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ALL_PAGES, movePage, normalizePages, togglePage, type PageId } from "./pages";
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
