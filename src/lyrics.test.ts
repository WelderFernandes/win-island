import { describe, expect, it } from "vitest";
import { estimatePosition, lineAt, lyricsUrl, parseLrc } from "./lyrics";

const LRC = `[ti:Exemplo]
[00:01.50] Primeira linha
[00:04.00] Segunda linha
[00:07.25]
[01:02.10][01:30.00] Refrão repetido`;

describe("parseLrc", () => {
  it("lê os tempos [mm:ss.xx] em milissegundos, em ordem", () => {
    const lines = parseLrc(LRC);
    expect(lines.slice(0, 2)).toEqual([
      { timeMs: 1500, text: "Primeira linha" },
      { timeMs: 4000, text: "Segunda linha" },
    ]);
  });

  it("ignora metadados como [ti:...] e mantém linhas vazias (pausas)", () => {
    const lines = parseLrc(LRC);
    expect(lines.some((l) => l.text.includes("Exemplo"))).toBe(false);
    expect(lines.find((l) => l.timeMs === 7250)?.text).toBe("");
  });

  it("duplica linhas com vários tempos", () => {
    const refrao = parseLrc(LRC).filter((l) => l.text === "Refrão repetido");
    expect(refrao.map((l) => l.timeMs)).toEqual([62_100, 90_000]);
  });

  it("aceita milésimos e tempos sem fração", () => {
    expect(parseLrc("[00:02.345] a\n[00:03] b")).toEqual([
      { timeMs: 2345, text: "a" },
      { timeMs: 3000, text: "b" },
    ]);
  });
});

describe("lineAt", () => {
  const lines = parseLrc(LRC);

  it("acha a linha que está tocando", () => {
    expect(lineAt(lines, 0)).toBe(-1);
    expect(lineAt(lines, 1500)).toBe(0);
    expect(lineAt(lines, 5000)).toBe(1);
    expect(lineAt(lines, 95_000)).toBe(lines.length - 1);
  });
});

describe("lyricsUrl", () => {
  it("monta a busca do LRCLIB com título, artista e duração em segundos", () => {
    const url = new URL(lyricsUrl("Bohemian Rhapsody", "Queen", 354_000));
    expect(url.origin + url.pathname).toBe("https://lrclib.net/api/get");
    expect(url.searchParams.get("track_name")).toBe("Bohemian Rhapsody");
    expect(url.searchParams.get("artist_name")).toBe("Queen");
    expect(url.searchParams.get("duration")).toBe("354");
  });

  it("omite a duração quando o player não informa", () => {
    expect(new URL(lyricsUrl("A", "B", 0)).searchParams.has("duration")).toBe(false);
  });
});

describe("estimatePosition", () => {
  it("avança com o tempo enquanto toca", () => {
    expect(estimatePosition(10_000, 1_000, 3_500, true)).toBe(12_500);
  });

  it("fica parada quando pausada", () => {
    expect(estimatePosition(10_000, 1_000, 3_500, false)).toBe(10_000);
  });

  it("não volta no tempo se o relógio estiver atrás da última leitura", () => {
    expect(estimatePosition(10_000, 5_000, 4_000, true)).toBe(10_000);
  });
});
