import { describe, expect, it } from "vitest";
import { formatClock, formatDate, msUntilNextMinute } from "./clock";

const AT = new Date(2026, 11, 1, 9, 5, 30, 250); // 1 dez 2026, 09:05:30.250 (terça-feira)

describe("formatClock", () => {
  it("usa 24 h com dois dígitos", () => {
    expect(formatClock(AT)).toBe("09:05");
    expect(formatClock(new Date(2026, 0, 1, 23, 59))).toBe("23:59");
  });
});

describe("formatDate", () => {
  it("mostra dia da semana, dia e mês em português", () => {
    const text = formatDate(AT).toLowerCase();
    expect(text).toContain("ter");
    expect(text).toContain("1");
    expect(text).toContain("dez");
  });

  it("só a primeira letra fica maiúscula", () => {
    const text = formatDate(AT);
    expect(text.charAt(0)).toBe(text.charAt(0).toUpperCase());
    expect(text).toContain(" de ");
  });
});

describe("msUntilNextMinute", () => {
  it("espera até a virada do próximo minuto", () => {
    expect(msUntilNextMinute(AT)).toBe(29_750);
    expect(msUntilNextMinute(new Date(2026, 0, 1, 10, 0, 0, 0))).toBe(60_000);
  });
});
