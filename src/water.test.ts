import { describe, expect, it } from "vitest";
import {
  addCup,
  formatLiters,
  isQuietHour,
  removeCup,
  shouldRemindWater,
  todayWater,
  waterProgress,
} from "./water";

const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m);

describe("água do dia", () => {
  it("soma copos e zera quando o dia muda", () => {
    let w = todayWater(undefined, at(9));
    w = addCup(w, 250, at(9));
    w = addCup(w, 250, at(10));
    expect(w.ml).toBe(500);
    const amanha = new Date(2026, 11, 2, 8);
    expect(todayWater(w, amanha).ml).toBe(0);
    expect(addCup(w, 250, amanha).ml).toBe(250);
  });

  it("calcula o progresso em relação à meta, sem passar de 1", () => {
    expect(waterProgress(500, 2000)).toBe(0.25);
    expect(waterProgress(3000, 2000)).toBe(1);
    expect(waterProgress(100, 0)).toBe(0);
  });
});

describe("lembrete de água", () => {
  it("lembra depois do intervalo desde o último copo ou lembrete", () => {
    expect(shouldRemindWater(at(9).getTime(), at(9, 59), 60, 500, 2000)).toBe(false);
    expect(shouldRemindWater(at(9).getTime(), at(10, 0), 60, 500, 2000)).toBe(true);
  });

  it("não lembra à noite, com a meta batida ou com o lembrete desligado", () => {
    expect(shouldRemindWater(at(20).getTime(), at(23), 60, 0, 2000)).toBe(false);
    expect(shouldRemindWater(at(5).getTime(), at(7), 60, 0, 2000)).toBe(false);
    expect(shouldRemindWater(at(9).getTime(), at(12), 60, 2000, 2000)).toBe(false);
    expect(shouldRemindWater(at(9).getTime(), at(12), 0, 0, 2000)).toBe(false);
  });

  it("horário de silêncio é das 22h às 8h", () => {
    expect(isQuietHour(at(22))).toBe(true);
    expect(isQuietHour(at(7, 59))).toBe(true);
    expect(isQuietHour(at(8))).toBe(false);
    expect(isQuietHour(at(21, 59))).toBe(false);
  });
});

describe("removeCup", () => {
  it("desfaz o último copo sem ficar negativo", () => {
    expect(removeCup({ date: "2026-12-01", ml: 500 }, 250, at(9)).ml).toBe(250);
    expect(removeCup({ date: "2026-12-01", ml: 100 }, 250, at(9)).ml).toBe(0);
  });
});

describe("formatLiters", () => {
  it("mostra litros com vírgula, sem zeros sobrando", () => {
    expect(formatLiters(0)).toBe("0 L");
    expect(formatLiters(1250)).toBe("1,25 L");
    expect(formatLiters(2000)).toBe("2 L");
    expect(formatLiters(500)).toBe("0,5 L");
  });
});
