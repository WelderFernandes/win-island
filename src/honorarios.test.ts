import { describe, expect, it } from "vitest";
import {
  criarCaso,
  decorridoMs,
  formatBRL,
  formatCronometro,
  formatHoras,
  inicioDaSemana,
  novoRegistro,
  parseValorHora,
  resumoPeriodos,
  totalDoCaso,
  totalDoPeriodo,
  valorCentavos,
  type Caso,
  type Registro,
} from "./honorarios";

const HORA = 3_600_000;
const caso = (id: string, valorHora: number): Caso => ({ id, nome: id, cliente: "", valorHora });
const reg = (casoId: string, data: string, duracaoMs: number): Registro => ({
  id: `${casoId}-${data}-${duracaoMs}`,
  casoId,
  data,
  duracaoMs,
  nota: "",
});

describe("parseValorHora", () => {
  it("aceita vírgula ou ponto decimal e o prefixo R$", () => {
    expect(parseValorHora("350")).toBe(350);
    expect(parseValorHora("350,5")).toBe(350.5);
    expect(parseValorHora("350.50")).toBe(350.5);
    expect(parseValorHora("R$ 1.500,00")).toBe(1500);
  });

  it("recusa vazio, zero, negativo e texto", () => {
    expect(parseValorHora("")).toBeNull();
    expect(parseValorHora("0")).toBeNull();
    expect(parseValorHora("-10")).toBeNull();
    expect(parseValorHora("abc")).toBeNull();
    expect(parseValorHora("1,234")).toBeNull();
  });
});

describe("criarCaso", () => {
  it("exige nome e valor da hora válido; cliente é opcional", () => {
    expect(criarCaso("1", "  Ação de cobrança ", "", "300")).toEqual({
      id: "1",
      nome: "Ação de cobrança",
      cliente: "",
      valorHora: 300,
    });
    expect(criarCaso("1", "   ", "Cliente", "300")).toBeNull();
    expect(criarCaso("1", "Caso", "Cliente", "")).toBeNull();
  });
});

describe("valorCentavos", () => {
  it("horas × valor da hora, em centavos", () => {
    expect(valorCentavos(HORA, 300)).toBe(30000);
    expect(valorCentavos(HORA / 2, 301)).toBe(15050);
  });

  it("arredonda para o centavo", () => {
    // 20 min a R$ 100,00/h = R$ 33,333… → R$ 33,33
    expect(valorCentavos(20 * 60_000, 100)).toBe(3333);
    // 1 s a R$ 1,00/h = R$ 0,000277… → R$ 0,00
    expect(valorCentavos(1000, 1)).toBe(0);
    // 40 min a R$ 100,00/h = R$ 66,666… → R$ 66,67
    expect(valorCentavos(40 * 60_000, 100)).toBe(6667);
  });
});

describe("totalDoCaso", () => {
  it("soma as horas registradas do caso e calcula o valor", () => {
    const a = caso("a", 200);
    const registros = [reg("a", "2026-12-01", HORA), reg("a", "2026-12-02", HORA / 2), reg("b", "2026-12-02", HORA)];
    expect(totalDoCaso(a, registros)).toEqual({ duracaoMs: 1.5 * HORA, centavos: 30000 });
  });

  it("caso sem registros vale zero", () => {
    expect(totalDoCaso(caso("a", 200), [])).toEqual({ duracaoMs: 0, centavos: 0 });
  });
});

describe("totalDoPeriodo e resumoPeriodos", () => {
  const casos = [caso("a", 100), caso("b", 250)];
  const registros = [
    reg("a", "2026-11-29", HORA), // domingo, semana anterior
    reg("a", "2026-11-30", HORA), // segunda
    reg("b", "2026-12-02", HORA / 2), // hoje
    reg("a", "2026-12-02", HORA / 4), // hoje
  ];

  it("soma o valor de todos os casos no intervalo", () => {
    // hoje: a 0,25 h × 100 = 2500; b 0,5 h × 250 = 12500
    expect(totalDoPeriodo(casos, registros, "2026-12-02", "2026-12-02")).toBe(15000);
    // 30/11 a 02/12: a 1,25 h × 100 = 12500; b 0,5 h × 250 = 12500
    expect(totalDoPeriodo(casos, registros, "2026-11-30", "2026-12-02")).toBe(25000);
  });

  it("hoje e semana (segunda até hoje)", () => {
    expect(inicioDaSemana("2026-12-02")).toBe("2026-11-30");
    expect(inicioDaSemana("2026-11-29")).toBe("2026-11-23");
    expect(resumoPeriodos(casos, registros, "2026-12-02")).toEqual({
      hoje: 15000,
      // semana: 30/11 (a, 1 h × 100 = 10000) + hoje (15000)
      semana: 25000,
    });
  });
});

describe("novoRegistro e decorridoMs", () => {
  it("descarta sessões curtas demais", () => {
    expect(novoRegistro("1", "a", 500, "2026-12-02", "")).toBeNull();
    expect(novoRegistro("1", "a", 2000, "2026-12-02", "  revisão  ")).toEqual({
      id: "1",
      casoId: "a",
      data: "2026-12-02",
      duracaoMs: 2000,
      nota: "revisão",
    });
  });

  it("tempo decorrido só existe com o cronômetro rodando", () => {
    expect(decorridoMs({ casoId: null, inicioEm: null }, 1000)).toBe(0);
    expect(decorridoMs({ casoId: "a", inicioEm: 1000 }, 4000)).toBe(3000);
    expect(decorridoMs({ casoId: "a", inicioEm: 5000 }, 4000)).toBe(0);
  });
});

describe("formatação", () => {
  it("reais no padrão brasileiro", () => {
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(0)).toBe("R$ 0,00");
  });

  it("cronômetro com horas, minutos e segundos", () => {
    expect(formatCronometro(0)).toBe("00:00:00");
    expect(formatCronometro(65_999)).toBe("00:01:05");
    expect(formatCronometro(3 * HORA + 9_000)).toBe("03:00:09");
  });

  it("horas em texto", () => {
    expect(formatHoras(42 * 60_000)).toBe("42 min");
    expect(formatHoras(HORA + 5 * 60_000)).toBe("1 h 05 min");
  });
});
