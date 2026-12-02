import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, clampSetting, viewFromSearch } from "./settings";

describe("viewFromSearch", () => {
  it("abre as configurações só com ?view=settings", () => {
    expect(viewFromSearch("?view=settings")).toBe("settings");
    expect(viewFromSearch("?view=settings&x=1")).toBe("settings");
  });

  it("mostra o notch em qualquer outro caso", () => {
    expect(viewFromSearch("")).toBe("notch");
    expect(viewFromSearch("?view=outra")).toBe("notch");
  });
});

describe("DEFAULT_SETTINGS", () => {
  it("espelha os padrões do Rust: tudo ligado, menos letra no notch e histórico", () => {
    const { lyrics_in_notch, clipboard_history, ...rest } = DEFAULT_SETTINGS;
    expect(lyrics_in_notch).toBe(false);
    expect(clipboard_history).toBe(false);
    const bools = Object.values(rest).filter((v) => typeof v === "boolean");
    expect(bools.length).toBe(5); // hide_in_fullscreen, show_clock, show_lyrics, art_colors, auto_update
    expect(bools.every(Boolean)).toBe(true);
  });

  it("IA no OCR vem desligada", () => {
    expect(DEFAULT_SETTINGS.ai_action).toBe("off");
    expect(DEFAULT_SETTINGS.ai_target_lang).toBe("inglês");
    expect(DEFAULT_SETTINGS.accent).toBe("auto");
  });

  it("espelha os padrões de produtividade do Rust", () => {
    expect(DEFAULT_SETTINGS.pages).toEqual(["music", "todo", "timer", "water", "widgets", "shelf", "clipboard"]);
    expect(DEFAULT_SETTINGS.water_goal_ml).toBe(2000);
    expect(DEFAULT_SETTINGS.pomodoro_focus_min).toBe(25);
  });
});

describe("clampSetting", () => {
  it("aceita inteiros dentro da faixa", () => {
    expect(clampSetting("pomodoro_focus_min", "50")).toBe(50);
  });

  it("limita valores fora da faixa", () => {
    expect(clampSetting("pomodoro_focus_min", "0")).toBe(1);
    expect(clampSetting("water_goal_ml", "99999")).toBe(6000);
    expect(clampSetting("water_reminder_min", "0")).toBe(0);
  });

  it("rejeita texto que não é número", () => {
    expect(clampSetting("water_cup_ml", "abc")).toBeNull();
    expect(clampSetting("water_cup_ml", "")).toBeNull();
  });
});
