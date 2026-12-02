import { describe, expect, it } from "vitest";
import { MIN_SELECTION, isBigEnough, rectFromPoints, toPhysical } from "./ocrSelection";

describe("rectFromPoints", () => {
  it("funciona arrastando em qualquer direção", () => {
    const down = rectFromPoints({ x: 10, y: 20 }, { x: 40, y: 60 });
    const up = rectFromPoints({ x: 40, y: 60 }, { x: 10, y: 20 });
    expect(down).toEqual({ x: 10, y: 20, width: 30, height: 40 });
    expect(up).toEqual(down);
  });
});

describe("isBigEnough", () => {
  it("rejeita cliques sem arraste", () => {
    expect(isBigEnough({ x: 0, y: 0, width: MIN_SELECTION, height: MIN_SELECTION })).toBe(true);
    expect(isBigEnough({ x: 0, y: 0, width: 3, height: 40 })).toBe(false);
    expect(isBigEnough({ x: 0, y: 0, width: 40, height: 2 })).toBe(false);
  });
});

describe("toPhysical", () => {
  it("multiplica pelo fator de escala do Windows", () => {
    expect(toPhysical({ x: 10, y: 20, width: 100, height: 50 }, 1.5)).toEqual({
      x: 15,
      y: 30,
      width: 150,
      height: 75,
    });
  });

  it("com escala 100 % ou inválida, mantém os valores", () => {
    expect(toPhysical({ x: 1, y: 2, width: 3, height: 4 }, 1)).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(toPhysical({ x: 1, y: 2, width: 3, height: 4 }, 0)).toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });
});
