import { describe, expect, it } from "vitest";
import { durations, glass, palette, semantic, text, tokenNames } from "./tokens";

const HEX = /^#[0-9A-Fa-f]{6}$/;
const RGBA = /^rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)$/;

describe("tokens de cor", () => {
  it("paleta, semânticas e texto são hexadecimais", () => {
    for (const value of [...Object.values(palette), ...Object.values(semantic), ...Object.values(text)]) {
      expect(value).toMatch(HEX);
    }
  });

  it("glass usa rgba válido", () => {
    for (const value of Object.values(glass)) {
      expect(value).toMatch(RGBA);
    }
  });

  it("valores principais batem com o kit", () => {
    expect(palette.obsidian).toBe("#101116");
    expect(palette.violet).toBe("#9875F5");
    expect(semantic.danger).toBe("#EF7181");
    expect(text.primary).toBe("#F3F0FA");
    expect(glass.base).toBe("rgba(25, 25, 35, 0.78)");
  });

  it("nomes de token são únicos e sem prefixo --", () => {
    const names = Object.values(tokenNames);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name.startsWith("--")).toBe(false);
      expect(name.startsWith("bere-")).toBe(true);
    }
  });
});

describe("durations", () => {
  it("usa 150, 250 e 400 ms", () => {
    expect(durations.fast).toBe(150);
    expect(durations.normal).toBe(250);
    expect(durations.slow).toBe(400);
  });
});
