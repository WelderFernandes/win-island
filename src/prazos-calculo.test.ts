import { describe, expect, it } from "vitest";
import {
  calcularPrazo,
  diaDaSemana,
  domingoDePascoa,
  feriadosDoAno,
  somaDias,
  type OpcoesPrazo,
} from "./prazos-calculo";

const uteis = (dias: number, extra: Partial<OpcoesPrazo> = {}): OpcoesPrazo => ({
  tipo: "uteis",
  regime: "cpc",
  dias,
  ...extra,
});

const corridos = (dias: number, extra: Partial<OpcoesPrazo> = {}): OpcoesPrazo => ({
  tipo: "corridos",
  regime: "cpc",
  dias,
  ...extra,
});

describe("calendário", () => {
  it("calcula o domingo de Páscoa", () => {
    expect(domingoDePascoa(2024)).toBe("2024-03-31");
    expect(domingoDePascoa(2025)).toBe("2025-04-20");
    expect(domingoDePascoa(2026)).toBe("2026-04-05");
    expect(domingoDePascoa(2030)).toBe("2030-04-21");
  });

  it("inclui feriados fixos, Carnaval e Corpus Christi", () => {
    const f = feriadosDoAno(2026);
    expect(f.get("2026-01-01")).toBe("Confraternização Universal");
    expect(f.get("2026-11-20")).toBe("Dia Nacional de Zumbi e da Consciência Negra");
    expect(f.get("2026-02-16")).toBe("Carnaval (segunda-feira)");
    expect(f.get("2026-02-17")).toBe("Carnaval (terça-feira)");
    expect(f.get("2026-06-04")).toBe("Corpus Christi");
  });

  it("calcula Carnaval de 2025 (3 e 4 de março)", () => {
    const f = feriadosDoAno(2025);
    expect(f.get("2025-03-03")).toBe("Carnaval (segunda-feira)");
    expect(f.get("2025-03-04")).toBe("Carnaval (terça-feira)");
  });

  it("inclui Sexta-feira Santa (dois dias antes da Páscoa)", () => {
    expect(feriadosDoAno(2026).get("2026-04-03")).toBe("Sexta-feira Santa");
  });

  it("soma dias e identifica o dia da semana", () => {
    expect(somaDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somaDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(diaDaSemana("2026-12-06")).toBe(0);
  });
});

describe("dias úteis", () => {
  it("pula sábado e domingo: prazo de 1 dia útil a partir de sexta cai na segunda", () => {
    const r = calcularPrazo("2026-12-04", uteis(1));
    expect(r.vencimento).toBe("2026-12-07");
    expect(r.inicioContagem).toBe("2026-12-07");
  });

  it("pula o feriado de Natal no meio do prazo", () => {
    const r = calcularPrazo("2026-12-23", uteis(3));
    // 24 (qui) = 1, 25 feriado, 26 e 27 fim de semana, 28 (seg) = 2, 29 (ter) = 3
    expect(r.vencimento).toBe("2026-12-29");
    expect(r.excluidos).toEqual([{ data: "2026-12-25", motivo: "Natal" }]);
  });

  it("pula o Carnaval de 2026 (16 e 17 de fevereiro)", () => {
    const r = calcularPrazo("2026-02-13", uteis(3));
    // 16 e 17 feriados; 18 (qua) = 1, 19 = 2, 20 (sex) = 3
    expect(r.vencimento).toBe("2026-02-20");
    expect(r.excluidos.map((d) => d.data)).toEqual(["2026-02-16", "2026-02-17"]);
  });

  it("pula o Corpus Christi de 2026 (4 de junho)", () => {
    const r = calcularPrazo("2026-06-03", uteis(2));
    expect(r.vencimento).toBe("2026-06-08");
  });

  it("começa no próximo dia útil quando a publicação cai em sábado", () => {
    const r = calcularPrazo("2026-12-05", uteis(1));
    expect(r.inicioContagem).toBe("2026-12-07");
    expect(r.vencimento).toBe("2026-12-07");
    expect(r.regras.some((x) => x.includes("primeiro dia útil seguinte"))).toBe(true);
  });

  it("respeita feriado local informado pelo usuário", () => {
    const r = calcularPrazo("2026-11-06", uteis(2, { feriadosLocais: ["2026-11-09"] }));
    expect(r.vencimento).toBe("2026-11-11");
    expect(r.excluidos).toEqual([{ data: "2026-11-09", motivo: "feriado local informado" }]);
  });

  it("não conta suspensão informada pelo usuário", () => {
    const r = calcularPrazo("2026-03-02", uteis(3, { suspensoes: [{ inicio: "2026-03-03", fim: "2026-03-04" }] }));
    // 3 e 4 suspensos; 5 (qui) = 1, 6 (sex) = 2, 9 (seg) = 3
    expect(r.vencimento).toBe("2026-03-09");
    expect(r.excluidos.map((d) => d.motivo)).toEqual(["suspensão informada", "suspensão informada"]);
  });

  it("não aplica recesso forense automaticamente", () => {
    // 20/12 a 06/01 não é pulado: 21 (seg) = 1
    const r = calcularPrazo("2026-12-18", uteis(1));
    expect(r.vencimento).toBe("2026-12-21");
  });
});

describe("dias corridos", () => {
  it("vencimento em domingo vai para a segunda seguinte", () => {
    // 03/12 (qui) + 3 dias = 06/12 (dom) -> 07/12 (seg)
    const r = calcularPrazo("2026-12-03", corridos(3));
    expect(r.vencimento).toBe("2026-12-07");
    expect(r.regras.some((x) => x.includes("prorrogado"))).toBe(true);
  });

  it("feriado no vencimento também prorroga", () => {
    // 24/12 (qui) + 1 dia = 25/12 (feriado, sex) -> 26 é sábado -> 28 (seg)
    const r = calcularPrazo("2026-12-24", corridos(1));
    expect(r.vencimento).toBe("2026-12-28");
  });

  it("conta feriados no meio do prazo, sem pulá-los", () => {
    // 22/12 (ter) + 5 = 27/12 (dom) -> 28/12 (seg); o Natal (25) não muda a conta
    const r = calcularPrazo("2026-12-22", corridos(5));
    expect(r.vencimento).toBe("2026-12-28");
  });

  it("não conta suspensão informada dentro do prazo", () => {
    const r = calcularPrazo("2026-03-02", corridos(3, { suspensoes: [{ inicio: "2026-03-03", fim: "2026-03-03" }] }));
    // 3 suspenso; 4 = 1, 5 = 2, 6 = 3 (sexta)
    expect(r.vencimento).toBe("2026-03-06");
  });
});

describe("regras e validação", () => {
  it("regime CLT cita a aplicação subsidiária do CPC", () => {
    const r = calcularPrazo("2026-12-04", { ...uteis(1), regime: "clt" });
    expect(r.regras.some((x) => x.includes("art. 769"))).toBe(true);
  });

  it("sempre informa que recesso e suspensões não são automáticos", () => {
    const r = calcularPrazo("2026-12-04", uteis(1));
    expect(r.regras.some((x) => x.includes("não são aplicados automaticamente"))).toBe(true);
  });

  it("rejeita número de dias inválido", () => {
    expect(() => calcularPrazo("2026-12-04", uteis(0))).toThrow();
    expect(() => calcularPrazo("2026-12-04", uteis(1.5))).toThrow();
    expect(() => calcularPrazo("2026-12-04", uteis(3651))).toThrow();
  });

  it("rejeita datas que não existem ou estão em formato errado", () => {
    expect(() => calcularPrazo("2026-02-30", uteis(1))).toThrow();
    expect(() => calcularPrazo("04/12/2026", uteis(1))).toThrow();
  });

  it("rejeita período de suspensão invertido", () => {
    expect(() =>
      calcularPrazo("2026-03-02", uteis(1, { suspensoes: [{ inicio: "2026-03-05", fim: "2026-03-03" }] })),
    ).toThrow();
  });
});
