import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { IN_TAURI, updateSettings, useSettings, type Settings } from "./settings";
import "./SettingsPage.css";

type Option = { key: keyof Settings; title: string; hint: string };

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
    key: "art_colors",
    title: "Cores da capa",
    hint: "Tinge o player com a cor predominante da capa do álbum.",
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
            onChange={() => updateSettings({ [o.key]: !settings[o.key] }).catch(console.error)}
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

function Toggle(props: { title: string; hint: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="toggle">
      <span className="text">
        <span className="title">{props.title}</span>
        <span className="hint">{props.hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={props.checked} onChange={props.onChange} />
    </label>
  );
}
