import { describe, expect, it } from "vitest";
import { formatTime, progressFraction, seekPosition, volumeIcon } from "./player";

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
