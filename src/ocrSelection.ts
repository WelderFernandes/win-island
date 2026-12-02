// Seleção de área para copiar texto (OCR): converte o arrastar do usuário numa região em
// pixels físicos do monitor fotografado. Puro e testável; a janela usa isto no componente.

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Retângulo entre dois cantos, em qualquer ordem. */
export function rectFromPoints(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

/** Menor lado aceito, em pixels lógicos, para não reconhecer um clique sem arraste. */
export const MIN_SELECTION = 8;

export function isBigEnough(r: Rect): boolean {
  return r.width >= MIN_SELECTION && r.height >= MIN_SELECTION;
}

/**
 * Converte a área da tela (em px lógicos, relativa à janela de seleção) para px físicos
 * do monitor, que é o que o recorte do Rust espera. O fator de escala do Windows entra aqui.
 */
export function toPhysical(r: Rect, scale: number): Rect {
  const s = scale > 0 ? scale : 1;
  return {
    x: Math.round(r.x * s),
    y: Math.round(r.y * s),
    width: Math.round(r.width * s),
    height: Math.round(r.height * s),
  };
}
