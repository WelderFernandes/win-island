import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, viewFromSearch } from "./settings";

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
  it("espelha os padrões do Rust: tudo ligado, menos a letra no notch", () => {
    const { lyrics_in_notch, ...rest } = DEFAULT_SETTINGS;
    expect(lyrics_in_notch).toBe(false);
    expect(Object.values(rest).every(Boolean)).toBe(true);
  });
});
