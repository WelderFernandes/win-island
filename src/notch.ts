// Geometria e números de movimento do notch.
// A forma tem "orelhas" côncavas nos cantos de cima (se fundem com a borda da tela)
// e cantos arredondados embaixo; raio e orelha crescem conforme o notch fica mais alto.

export const WIN_W = 640; // largura lógica da janela (tauri.conf.json)
export const CX = WIN_W / 2;

export type Size = { w: number; h: number };

export const OPEN: Size = { w: 520, h: 172 };
// descanso: só capa + equalizador (ou um traço, sem mídia)
export const CLOSED_MEDIA: Size = { w: 80, h: 34 };
export const CLOSED_IDLE: Size = { w: 150, h: 30 };
// compacto (hover): ganha espaço para o título
export const COMPACT_MEDIA: Size = { w: 300, h: 34 };
export const COMPACT_IDLE: Size = { w: 220, h: 34 };

/**
 * Os 3 estágios: descanso → compacto (hover) → expandido (clique).
 * O expandido fica aberto mesmo com o mouse fora; só fecha pelo botão de fechar.
 */
export type Stage = "rest" | "compact" | "expanded";
export type StageEvent = "enter" | "leave" | "click" | "close";

export function nextStage(stage: Stage, event: StageEvent): Stage {
  switch (event) {
    case "enter":
      return stage === "rest" ? "compact" : stage;
    case "click":
      return "expanded";
    case "leave":
      return stage === "expanded" ? "expanded" : "rest";
    case "close":
      return "rest";
  }
}

export function stageSize(stage: Stage, hasMedia: boolean): Size {
  if (stage === "expanded") return OPEN;
  if (stage === "compact") return hasMedia ? COMPACT_MEDIA : COMPACT_IDLE;
  return hasMedia ? CLOSED_MEDIA : CLOSED_IDLE;
}

// Molas (massa 1): abrir é um pouco mais solto que fechar.
export const OPEN_SPRING = { stiffness: 300, damping: 25.6 }; // ζ ≈ 0.74
export const CLOSE_SPRING = { stiffness: 420, damping: 32.8 }; // ζ ≈ 0.80
export const HOVER_DELAY_MS = 150;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export interface Geo {
  d: string;
  x0: number;
  x1: number;
  w: number;
  h: number;
}

/** Tamanho do notch para o progresso q (0 = fechado, 1 = aberto; pode passar de 1 no overshoot). */
export function sizeAt(q: number, closed: { w: number; h: number }) {
  return {
    w: lerp(closed.w, OPEN.w, q),
    h: Math.max(30, lerp(closed.h, OPEN.h, q)),
  };
}

export function notchPath(w: number, h: number): Geo {
  const t = clamp((h - 30) / 110);
  const r = Math.min(14 + 18 * t, h / 2, w / 2);
  const e = Math.max(0.01, Math.min(10 + 12 * t, Math.max(0, h - r)));
  const x0 = CX - w / 2;
  const x1 = CX + w / 2;
  const f = (n: number) => n.toFixed(2);
  const d =
    `M${f(x0 - e)} 0H${f(x1 + e)}` +
    `A${f(e)} ${f(e)} 0 0 0 ${f(x1)} ${f(e)}` +
    `V${f(h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x1 - r)} ${f(h)}` +
    `H${f(x0 + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x0)} ${f(h - r)}` +
    `V${f(e)}A${f(e)} ${f(e)} 0 0 0 ${f(x0 - e)} 0Z`;
  return { d, x0, x1, w, h };
}

/** Retângulo (em px lógicos da janela) onde o cursor conta como "sobre o notch". */
export function hotRect(open: boolean, closed: { w: number; h: number }) {
  const s = open ? OPEN : closed;
  const pad = open ? 12 : 10;
  return {
    x: CX - s.w / 2 - pad,
    y: 0,
    w: s.w + pad * 2,
    h: s.h + (open ? 10 : 6),
  };
}
