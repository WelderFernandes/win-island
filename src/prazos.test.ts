import { describe, expect, it } from "vitest";
import {
  adicionarPrazo,
  alternarConcluido,
  atualizarPrazo,
  diasAte,
  formatarData,
  marcarAvisados,
  normalizarEntrada,
  ordenarPrazos,
  prazosParaAvisar,
  removerPrazo,
  rotuloSituacao,
  situacao,
  textoAviso,
  type Prazo,
  type PrazoInput,
} from "./prazos";

const HOJE = new Date(2026, 11, 2, 10, 0); // 2 de dezembro de 2026, hora local

const prazo = (over: Partial<Prazo> = {}): Prazo => ({
  id: "a",
  descricao: "Contestação",
  processo: null,
  data: "2026-12-02",
  responsavel: null,
  concluido: false,
  avisadoEm: null,
  ...over,
});

const entrada = (over: Partial<PrazoInput> = {}): PrazoInput => ({
  descricao: "Recurso",
  processo: "",
  data: "2026-12-10",
  responsavel: "",
  ...over,
});

describe("diasAte", () => {
  it("conta dias corridos: 0 hoje, 1 amanhã, negativo atrasado", () => {
    expect(diasAte("2026-12-02", HOJE)).toBe(0);
    expect(diasAte("2026-12-03", HOJE)).toBe(1);
    expect(diasAte("2026-12-01", HOJE)).toBe(-1);
    expect(diasAte("2027-01-01", HOJE)).toBe(30);
  });

  it("atravessa virada de mês e de ano sem erro de fuso", () => {
    const fimDeAno = new Date(2026, 11, 31, 23, 59);
    expect(diasAte("2027-01-01", fimDeAno)).toBe(1);
    expect(diasAte("2026-12-31", fimDeAno)).toBe(0);
  });

  it("data inválida ou impossível → null", () => {
    expect(diasAte("2026-02-30", HOJE)).toBeNull();
    expect(diasAte("02/12/2026", HOJE)).toBeNull();
    expect(diasAte("", HOJE)).toBeNull();
  });
});

describe("situacao e rotulo", () => {
  it("classifica em vence hoje, amanhã, atrasado e em dias", () => {
    expect(situacao(prazo({ data: "2026-12-02" }), HOJE)).toBe("hoje");
    expect(situacao(prazo({ data: "2026-12-03" }), HOJE)).toBe("amanha");
    expect(situacao(prazo({ data: "2026-11-30" }), HOJE)).toBe("atrasado");
    expect(situacao(prazo({ data: "2026-12-09" }), HOJE)).toBe("em_dias");
  });

  it("concluído vence qualquer data; data inválida é sinalizada", () => {
    expect(situacao(prazo({ data: "2026-11-01", concluido: true }), HOJE)).toBe("concluido");
    expect(situacao(prazo({ data: "xx" }), HOJE)).toBe("data_invalida");
  });

  it("rótulos legíveis", () => {
    expect(rotuloSituacao(prazo({ data: "2026-12-02" }), HOJE)).toBe("Vence hoje");
    expect(rotuloSituacao(prazo({ data: "2026-12-03" }), HOJE)).toBe("Amanhã");
    expect(rotuloSituacao(prazo({ data: "2026-12-05" }), HOJE)).toBe("Em 3 dias");
    expect(rotuloSituacao(prazo({ data: "2026-11-30" }), HOJE)).toBe("Atrasado");
    expect(rotuloSituacao(prazo({ concluido: true }), HOJE)).toBe("Concluído");
  });
});

describe("ordenarPrazos", () => {
  it("abertos antes dos concluídos, por data, depois por descrição", () => {
    const lista = [
      prazo({ id: "1", descricao: "B", data: "2026-12-05" }),
      prazo({ id: "2", descricao: "Z", data: "2026-12-01", concluido: true }),
      prazo({ id: "3", descricao: "A", data: "2026-12-05" }),
      prazo({ id: "4", descricao: "C", data: "2026-11-20" }),
    ];
    expect(ordenarPrazos(lista).map((p) => p.id)).toEqual(["4", "3", "1", "2"]);
  });

  it("não altera a lista original", () => {
    const lista = [prazo({ id: "1", data: "2026-12-09" }), prazo({ id: "2", data: "2026-12-01" })];
    ordenarPrazos(lista);
    expect(lista[0].id).toBe("1");
  });
});

describe("normalizarEntrada", () => {
  it("exige descrição e data válida; opcionais vazios viram null", () => {
    expect(normalizarEntrada(entrada({ descricao: "   " }))).toBeNull();
    expect(normalizarEntrada(entrada({ data: "2026-13-01" }))).toBeNull();
    expect(normalizarEntrada(entrada())).toEqual({
      descricao: "Recurso",
      processo: null,
      data: "2026-12-10",
      responsavel: null,
    });
  });

  it("guarda o processo e o responsável digitados, sem espaços das pontas", () => {
    expect(normalizarEntrada(entrada({ processo: " 0000000-00.2026.8.26.0100 ", responsavel: " Ana " }))).toEqual({
      descricao: "Recurso",
      processo: "0000000-00.2026.8.26.0100",
      data: "2026-12-10",
      responsavel: "Ana",
    });
  });
});

describe("adicionar, editar, concluir e remover", () => {
  it("adiciona com id, aberto e sem aviso; entrada inválida não muda a lista", () => {
    const lista = adicionarPrazo([], entrada(), HOJE);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ descricao: "Recurso", concluido: false, avisadoEm: null });
    expect(lista[0].id).toBeTruthy();
    expect(adicionarPrazo(lista, entrada({ descricao: "" }), HOJE)).toBe(lista);
  });

  it("editar mantém concluído e zera o aviso do dia", () => {
    const base = [prazo({ id: "x", descricao: "Antigo", concluido: true, avisadoEm: "2026-12-02" })];
    const [p] = atualizarPrazo(base, "x", entrada({ descricao: "Novo" }));
    expect(p).toMatchObject({ descricao: "Novo", concluido: true, avisadoEm: null });
  });

  it("alterna concluído e remove", () => {
    const base = [prazo({ id: "x" }), prazo({ id: "y" })];
    expect(alternarConcluido(base, "x")[0].concluido).toBe(true);
    expect(alternarConcluido(alternarConcluido(base, "x"), "x")[0].concluido).toBe(false);
    expect(removerPrazo(base, "x").map((p) => p.id)).toEqual(["y"]);
  });
});

describe("prazosParaAvisar", () => {
  it("só abertos que vencem hoje ou amanhã", () => {
    const lista = [
      prazo({ id: "hoje", data: "2026-12-02" }),
      prazo({ id: "amanha", data: "2026-12-03" }),
      prazo({ id: "depois", data: "2026-12-04" }),
      prazo({ id: "atrasado", data: "2026-11-30" }),
      prazo({ id: "feito", data: "2026-12-02", concluido: true }),
    ];
    expect(prazosParaAvisar(lista, HOJE).map((p) => p.id)).toEqual(["hoje", "amanha"]);
  });

  it("no máximo um aviso por prazo por dia", () => {
    const lista = [prazo({ id: "hoje", data: "2026-12-02" })];
    const marcada = marcarAvisados(lista, ["hoje"], HOJE);
    expect(prazosParaAvisar(marcada, HOJE)).toEqual([]);
    // no dia seguinte o mesmo prazo volta a valer, se ainda estiver perto do vencimento
    const amanha = new Date(2026, 11, 3, 9, 0);
    expect(prazosParaAvisar(marcada, amanha)).toHaveLength(0); // já venceu: atrasado
    const outroDia = [prazo({ id: "d", data: "2026-12-03", avisadoEm: "2026-12-02" })];
    expect(prazosParaAvisar(outroDia, amanha).map((p) => p.id)).toEqual(["d"]);
  });
});

describe("textoAviso e formatarData", () => {
  it("texto do aviso conforme o dia", () => {
    expect(textoAviso(prazo({ descricao: "Contestação", data: "2026-12-02" }), HOJE)).toBe(
      "⚠️ Contestação vence hoje",
    );
    expect(textoAviso(prazo({ descricao: "Contestação", data: "2026-12-03" }), HOJE)).toBe(
      "⚠️ Contestação vence amanhã",
    );
  });

  it("formata AAAA-MM-DD como DD/MM/AAAA", () => {
    expect(formatarData("2026-02-09")).toBe("09/02/2026");
    expect(formatarData("lixo")).toBe("lixo");
  });
});
