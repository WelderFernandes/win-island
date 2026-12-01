// Preferências do usuário: espelho do `Settings` do Rust (src-tauri/src/settings.rs).

import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export interface Settings {
  hide_in_fullscreen: boolean;
  show_clock: boolean;
  show_lyrics: boolean;
  lyrics_in_notch: boolean;
  art_colors: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  hide_in_fullscreen: true,
  show_clock: true,
  show_lyrics: true,
  lyrics_in_notch: false,
  art_colors: true,
};

export const SETTINGS_CHANGED = "settings-changed";

export const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Qual tela este documento mostra: o notch (padrão) ou a janela de configurações. */
export function viewFromSearch(search: string): "notch" | "settings" {
  return new URLSearchParams(search).get("view") === "settings" ? "settings" : "notch";
}

/** Preferências atuais, atualizadas quando qualquer janela as altera. */
export function useSettings(): Settings {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => {
    if (!IN_TAURI) return;
    invoke<Settings>("get_settings").then(setSettings).catch(console.error);
    const un = listen<Settings>(SETTINGS_CHANGED, (e) => setSettings(e.payload));
    return () => {
      un.then((f) => f());
    };
  }, []);
  return settings;
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings | null> {
  if (!IN_TAURI) return null;
  return invoke<Settings>("update_settings", { patch });
}
