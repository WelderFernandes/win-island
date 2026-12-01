import { describe, expect, it } from "vitest";
import {
  formatTime,
  keepIfEqual,
  mergeMedia,
  pollInterval,
  progressFraction,
  seekPosition,
  volumeIcon,
  type MediaLike,
} from "./player";

describe("formatTime", () => {
  it("formata minutos e segundos com dois dígitos nos segundos", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(5_000)).toBe("0:05");
    expect(formatTime(83_900)).toBe("1:23");
    expect(formatTime(599_000)).toBe("9:59");
  });

  it("mostra horas em faixas longas", () => {
    expect(formatTime(3_600_000)).toBe("1:00:00");
    expect(formatTime(3_725_000)).toBe("1:02:05");
  });

  it("trata valores inválidos como zero", () => {
    expect(formatTime(-1)).toBe("0:00");
    expect(formatTime(Number.NaN)).toBe("0:00");
  });
});

describe("progressFraction", () => {
  it("é a fração da faixa já tocada", () => {
    expect(progressFraction(30_000, 120_000)).toBe(0.25);
  });

  it("fica entre 0 e 1, e é 0 sem duração", () => {
    expect(progressFraction(200_000, 120_000)).toBe(1);
    expect(progressFraction(-5, 120_000)).toBe(0);
    expect(progressFraction(10_000, 0)).toBe(0);
  });
});

describe("seekPosition", () => {
  it("converte o ponto clicado na barra em posição da faixa", () => {
    expect(seekPosition(50, 200, 120_000)).toBe(30_000);
  });

  it("limita cliques fora da barra às pontas", () => {
    expect(seekPosition(-10, 200, 120_000)).toBe(0);
    expect(seekPosition(250, 200, 120_000)).toBe(120_000);
  });

  it("não pede posição quando a barra ou a faixa não têm tamanho", () => {
    expect(seekPosition(50, 0, 120_000)).toBeNull();
    expect(seekPosition(50, 200, 0)).toBeNull();
  });
});

describe("volumeIcon", () => {
  it("mostra mudo quando silenciado ou em zero", () => {
    expect(volumeIcon(0.8, true)).toBe("muted");
    expect(volumeIcon(0, false)).toBe("muted");
  });

  it("usa ícone baixo até a metade e alto acima", () => {
    expect(volumeIcon(0.3, false)).toBe("low");
    expect(volumeIcon(0.5, false)).toBe("low");
    expect(volumeIcon(0.51, false)).toBe("high");
  });
});

describe("mergeMedia", () => {
  const base: MediaLike = {
    title: "A",
    artist: "B",
    is_playing: true,
    has_media: true,
    thumbnail_base64: "data:image/png;base64,AA",
    art_key: "B\u001fA",
    position_ms: 1000,
    duration_ms: 9000,
  };

  it("mantém a capa que já tinha quando a faixa é a mesma", () => {
    const next = mergeMedia(base, { ...base, thumbnail_base64: null, position_ms: 2000 });
    expect(next.thumbnail_base64).toBe(base.thumbnail_base64);
    expect(next.position_ms).toBe(2000);
  });

  it("troca a capa quando a faixa muda", () => {
    const next = mergeMedia(base, { ...base, art_key: "C\u001fD", thumbnail_base64: null });
    expect(next.thumbnail_base64).toBeNull();
  });

  it("devolve o mesmo objeto quando nada mudou, para o React não redesenhar", () => {
    expect(mergeMedia(base, { ...base, thumbnail_base64: null })).toBe(base);
  });
});

describe("pollInterval", () => {
  it("consulta a cada segundo tocando e com menos frequência parado", () => {
    expect(pollInterval(true)).toBe(1000);
    expect(pollInterval(false)).toBeGreaterThan(1000);
  });
});

describe("keepIfEqual", () => {
  it("mantém o objeto anterior quando os valores são iguais", () => {
    const prev = { level: 0.5, muted: false };
    expect(keepIfEqual(prev, { level: 0.5, muted: false })).toBe(prev);
  });

  it("troca quando algum valor ou campo muda", () => {
    const prev = { level: 0.5, muted: false };
    const next = { level: 0.6, muted: false };
    expect(keepIfEqual(prev, next)).toBe(next);
    expect(keepIfEqual<Record<string, unknown>>(prev, { level: 0.5 })).not.toBe(prev);
  });
});
