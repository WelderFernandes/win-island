import { describe, expect, it } from "vitest";
import { presetColor } from "./accent";
import { accentFrom, dominantColor, rgbToHsl, toCss } from "./accent";

/** Monta pixels RGBA a partir de cores repetidas. */
function pixels(...colors: [number, number, number, number][]): Uint8ClampedArray {
  return new Uint8ClampedArray(colors.flat());
}

describe("dominantColor", () => {
  it("prefere os pixels coloridos aos cinzas", () => {
    const px = pixels([200, 30, 30, 255], [200, 30, 30, 255], [128, 128, 128, 255], [20, 20, 20, 255]);
    expect(dominantColor(px)).toEqual([200, 30, 30]);
  });

  it("ignora pixels transparentes", () => {
    const px = pixels([0, 200, 0, 0], [30, 30, 200, 255]);
    expect(dominantColor(px)).toEqual([30, 30, 200]);
  });

  it("devolve null para imagens só em tons de cinza", () => {
    const px = pixels([10, 10, 10, 255], [128, 128, 128, 255], [250, 250, 250, 255]);
    expect(dominantColor(px)).toBeNull();
  });
});

describe("accentFrom", () => {
  it("clareia cores escuras para ficarem legíveis sobre o preto", () => {
    const [, , l] = rgbToHsl(accentFrom([60, 10, 10]));
    expect(l).toBeGreaterThanOrEqual(0.54); // 0,55 com folga para o arredondamento em RGB de 8 bits
  });

  it("não deixa a cor estourar no branco", () => {
    const [, , l] = rgbToHsl(accentFrom([255, 230, 230]));
    expect(l).toBeLessThanOrEqual(0.72);
  });

  it("mantém o tom (matiz) da capa", () => {
    const [h1] = rgbToHsl([200, 30, 30]);
    const [h2] = rgbToHsl(accentFrom([200, 30, 30]));
    expect(Math.abs(h1 - h2)).toBeLessThan(0.02);
  });
});

describe("toCss", () => {
  it("gera rgb() para usar em variáveis CSS", () => {
    expect(toCss([1, 2, 3])).toBe("rgb(1 2 3)");
  });
});

describe("presetColor", () => {
  it("auto usa a capa (null) e nomes conhecidos viram cor fixa", () => {
    expect(presetColor("auto")).toBeNull();
    expect(presetColor("azul")).toBe("#0a84ff");
    expect(presetColor("desconhecida")).toBeNull();
  });
});
