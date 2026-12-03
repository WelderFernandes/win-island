// Páginas do notch expandido: quais existem, quais aparecem e em que ordem.

export type PageId = "music" | "todo" | "timer" | "water" | "widgets" | "shelf" | "clipboard" | "prazos" | "honorarios" | "calculadora" | "assistente";

export const ALL_PAGES: { id: PageId; title: string }[] = [
  { id: "music", title: "Música" },
  { id: "todo", title: "Tarefas" },
  { id: "timer", title: "Pomodoro" },
  { id: "water", title: "Água" },
  { id: "widgets", title: "Widgets" },
  { id: "shelf", title: "Prateleira" },
  { id: "clipboard", title: "Copiados" },
  { id: "prazos", title: "Prazos" },
  { id: "honorarios", title: "Honorários" },
  { id: "calculadora", title: "Calculadora" },
  { id: "assistente", title: "Assistente" },
];

/** Padrão para quem instala: só a Música. As outras existem, mas começam escondidas. */
export const DEFAULT_PAGES: PageId[] = ["music"];

const KNOWN = new Set<string>(ALL_PAGES.map((p) => p.id));

/** Lista válida a partir do que veio das configurações: sem repetidas, sem desconhecidas, com música. */
export function normalizePages(value: unknown): PageId[] {
  if (!Array.isArray(value)) return DEFAULT_PAGES;
  const seen = new Set<string>();
  const pages = value.filter((p): p is PageId => {
    if (typeof p !== "string" || !KNOWN.has(p) || seen.has(p)) return false;
    seen.add(p);
    return true;
  });
  return pages.includes("music") ? pages : ["music", ...pages];
}

/** Mostra ou esconde uma página. A de música não pode ser escondida. */
export function togglePage(pages: PageId[], id: PageId): PageId[] {
  if (id === "music") return pages;
  return pages.includes(id) ? pages.filter((p) => p !== id) : [...pages, id];
}

/** Move uma página uma posição para cima (-1) ou para baixo (+1). */
export function movePage(pages: PageId[], id: PageId, delta: -1 | 1): PageId[] {
  const from = pages.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= pages.length) return pages;
  const next = [...pages];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
