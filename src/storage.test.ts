import { describe, expect, it } from "vitest";
import { parseStored } from "./storage";

describe("parseStored", () => {
  it("lê o JSON salvo", () => {
    expect(parseStored('{"ml":500}', { ml: 0 })).toEqual({ ml: 500 });
  });

  it("volta ao valor inicial sem dado salvo ou com JSON corrompido", () => {
    expect(parseStored(null, [])).toEqual([]);
    expect(parseStored("{ quebrado", [])).toEqual([]);
  });

  it("descarta dados de tipo diferente do esperado (ex.: objeto no lugar de lista)", () => {
    expect(parseStored('{"a":1}', [])).toEqual([]);
    expect(parseStored("[1,2]", { ml: 0 })).toEqual({ ml: 0 });
  });
});
