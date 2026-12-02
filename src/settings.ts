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
  /** Histórico da área de transferência (só na memória; desligado por padrão). */
  clipboard_history: boolean;
  /** Páginas do notch expandido, em ordem (normalizar com normalizePages). */
  pages: string[];
  /** Páginas já conhecidas (controle do Rust para mostrar páginas novas uma vez). */
  pages_seen: string[];
  water_goal_ml: number;
  water_cup_ml: number;
  /** Minutos entre lembretes de água (0 = desligado). */
  water_reminder_min: number;
  pomodoro_focus_min: number;
  pomodoro_break_min: number;
  /** Os dois widgets da página Widgets (normalizar com normalizeWidgets). */
  widgets: string[];
  weather_place: string;
  weather_lat: number | null;
  weather_lon: number | null;
  world_clock_tz: string;
  countdown_label: string;
  /** "AAAA-MM-DD"; vazio = próximo Ano Novo. */
  countdown_date: string;
  /** Endereço iCal secreto do Google Calendar; vazio = desligado. */
  calendar_ics_url: string;
  /** Ação de IA sobre o texto do OCR: "off", "summarize" ou "translate" (espelha ai_action). */
  ai_action: string;
  /** Idioma da tradução, em texto livre (espelha ai_target_lang). */
  ai_target_lang: string;
  /** Verifica novas versões ao abrir e a cada 6 horas (só avisa). */
  auto_update: boolean;
  /** Cor de destaque: "auto" (capa do álbum) ou um nome de ACCENT_PRESETS. */
  accent: string;
}

/** Chaves das opções liga/desliga. */
export type BoolSetting = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

/** Limites dos campos numéricos, para valores digitados fora da faixa. */
export const NUMBER_LIMITS = {
  water_goal_ml: [250, 6000],
  water_cup_ml: [50, 1000],
  water_reminder_min: [0, 240],
  pomodoro_focus_min: [1, 120],
  pomodoro_break_min: [1, 60],
} as const;

export type NumberSetting = keyof typeof NUMBER_LIMITS;

/** Converte o texto digitado num inteiro dentro dos limites; inválido → null. */
export function clampSetting(key: NumberSetting, text: string): number | null {
  const n = Number.parseInt(text, 10);
  if (!Number.isFinite(n)) return null;
  const [min, max] = NUMBER_LIMITS[key];
  return Math.min(max, Math.max(min, n));
}

export const DEFAULT_SETTINGS: Settings = {
  hide_in_fullscreen: true,
  show_clock: true,
  show_lyrics: true,
  lyrics_in_notch: false,
  art_colors: true,
  clipboard_history: false,
  pages: ["music", "todo", "timer", "water", "widgets", "shelf", "clipboard"],
  pages_seen: ["music", "todo", "timer", "water", "widgets", "shelf", "clipboard"],
  water_goal_ml: 2000,
  water_cup_ml: 250,
  water_reminder_min: 60,
  pomodoro_focus_min: 25,
  pomodoro_break_min: 5,
  widgets: ["weather", "clock"],
  weather_place: "",
  weather_lat: null,
  weather_lon: null,
  world_clock_tz: "Europe/London",
  countdown_label: "Ano Novo",
  countdown_date: "",
  calendar_ics_url: "",
  ai_action: "off",
  ai_target_lang: "inglês",
  auto_update: true,
  accent: "auto",
};

export const SETTINGS_CHANGED = "settings-changed";

export const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Qual tela este documento mostra: o notch (padrão) ou a janela de configurações. */
export function viewFromSearch(search: string): "notch" | "settings" | "ocr" {
  const view = new URLSearchParams(search).get("view");
  return view === "settings" || view === "ocr" ? view : "notch";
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
