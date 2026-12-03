import { describe, expect, it } from "vitest";
import { ALL_PAGES, DEFAULT_PAGES, movePage, normalizePages, togglePage } from "./pages";

describe("normalizePages", () => {
  it("mantém a ordem e remove páginas desconhecidas ou repetidas", () => {
    expect(normalizePages(["timer", "music", "x", "timer"])).toEqual(["timer", "music"]);
  });

  it("sempre inclui a página de música", () => {
    expect(normalizePages(["todo"])).toEqual(["music", "todo"]);
    expect(normalizePages([])).toEqual(["music"]);
  });

  it("aceita valores inválidos vindos do arquivo e volta ao padrão", () => {
    expect(normalizePages(undefined)).toEqual(DEFAULT_PAGES);
    expect(normalizePages("music" as unknown)).toEqual(DEFAULT_PAGES);
  });
});

describe("togglePage", () => {
  it("esconde e mostra páginas, menos a de música", () => {
    expect(togglePage(ALL_PAGES.map((p) => p.id), "water")).not.toContain("water");
    expect(togglePage(["music"], "water")).toEqual(["music", "water"]);
    expect(togglePage(ALL_PAGES.map((p) => p.id), "music")).toEqual(ALL_PAGES.map((p) => p.id));
  });
});

describe("movePage", () => {
  it("move uma página para cima ou para baixo", () => {
    expect(movePage(["music", "todo", "timer"], "timer", -1)).toEqual(["music", "timer", "todo"]);
    expect(movePage(["music", "todo", "timer"], "music", 1)).toEqual(["todo", "music", "timer"]);
  });

  it("não sai dos limites da lista", () => {
    expect(movePage(["music", "todo"], "music", -1)).toEqual(["music", "todo"]);
    expect(movePage(["music", "todo"], "todo", 1)).toEqual(["music", "todo"]);
  });
});

describe("ALL_PAGES", () => {
  it("tem todas as páginas, e por padrão só a Música aparece", () => {
    const all = ["music", "todo", "timer", "water", "widgets", "shelf", "clipboard", "prazos", "honorarios", "calculadora", "assistente"];
    expect(ALL_PAGES.map((p) => p.id)).toEqual(all);
    expect(DEFAULT_PAGES).toEqual(["music"]);
  });

  it("a página do assistente fica escondida por padrão", () => {
    expect(DEFAULT_PAGES).not.toContain("assistente");
    expect(normalizePages(undefined)).not.toContain("assistente");
    expect(ALL_PAGES.find((p) => p.id === "assistente")?.title).toBe("Assistente");
  });
});
