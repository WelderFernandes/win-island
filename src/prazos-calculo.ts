// Cálculo de prazos processuais (CPC e CLT). Estimativa para conferência: não substitui
// o calendário do tribunal nem a análise das regras aplicáveis ao caso.
//
// Datas são strings "AAAA-MM-DD" e toda a aritmética é feita em UTC, para o resultado não
// depender do fuso horário do computador.

export type TipoPrazo = "uteis" | "corridos";
export type Regime = "cpc" | "clt";

/** Intervalo fechado de datas (inclusive nas duas pontas). */
export interface Periodo {
  inicio: string;
  fim: string;
}

export interface OpcoesPrazo {
  tipo: TipoPrazo;
  regime: Regime;
  /** Quantidade de dias do prazo, de 1 a MAX_DIAS. */
  dias: number;
  /** Feriados locais informados pelo usuário (ex.: feriado municipal). */
  feriadosLocais?: string[];
  /** Recesso ou suspensão informados pelo usuário. Não são aplicados automaticamente. */
  suspensoes?: Periodo[];
}

export interface DiaExcluido {
  data: string;
  motivo: string;
}

export interface ResultadoPrazo {
  /** Primeiro dia que conta para o prazo. */
  inicioContagem: string;
  /** Data-limite estimada. */
  vencimento: string;
  /** Feriados e suspensões que caíram dentro da janela e foram pulados. */
  excluidos: DiaExcluido[];
  /** Regras aplicadas, em português, para conferência. */
  regras: string[];
}

export const MAX_DIAS = 3650;

/** Feriados nacionais fixos. Não inclui feriados estaduais ou municipais. */
export const FERIADOS_FIXOS: { mes: number; dia: number; nome: string }[] = [
  { mes: 1, dia: 1, nome: "Confraternização Universal" },
  { mes: 4, dia: 21, nome: "Tiradentes" },
  { mes: 5, dia: 1, nome: "Dia do Trabalho" },
  { mes: 9, dia: 7, nome: "Independência do Brasil" },
  { mes: 10, dia: 12, nome: "Nossa Senhora Aparecida" },
  { mes: 11, dia: 2, nome: "Finados" },
  { mes: 11, dia: 15, nome: "Proclamação da República" },
  { mes: 11, dia: 20, nome: "Dia Nacional de Zumbi e da Consciência Negra" },
  { mes: 12, dia: 25, nome: "Natal" },
];

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Converte "AAAA-MM-DD" em Date (UTC). Lança erro se a data não existe. */
export function parseData(iso: string): Date {
  const m = DATA_ISO.exec(iso);
  if (!m) throw new Error(`Data inválida: ${iso}`);
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
    throw new Error(`Data inválida: ${iso}`);
  }
  return d;
}

function formatarData(d: Date): string {
  const ano = String(d.getUTCFullYear()).padStart(4, "0");
  const mes = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(d.getUTCDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Soma dias corridos a uma data "AAAA-MM-DD" (aceita negativos). */
export function somaDias(iso: string, dias: number): string {
  const d = parseData(iso);
  d.setUTCDate(d.getUTCDate() + dias);
  return formatarData(d);
}

/** 0 = domingo ... 6 = sábado. */
export function diaDaSemana(iso: string): number {
  return parseData(iso).getUTCDay();
}

/** Domingo de Páscoa (algoritmo anônimo gregoriano). */
export function domingoDePascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (((32 + 2 * e + 2 * i - h - k) % 7) + 7) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return formatarData(new Date(Date.UTC(ano, mes - 1, dia)));
}

/** Feriados de um ano: nacionais fixos, Carnaval (segunda e terça) e Corpus Christi. */
export function feriadosDoAno(ano: number): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const f of FERIADOS_FIXOS) {
    mapa.set(formatarData(new Date(Date.UTC(ano, f.mes - 1, f.dia))), f.nome);
  }
  const pascoa = domingoDePascoa(ano);
  mapa.set(somaDias(pascoa, -48), "Carnaval (segunda-feira)");
  mapa.set(somaDias(pascoa, -47), "Carnaval (terça-feira)");
  mapa.set(somaDias(pascoa, -2), "Sexta-feira Santa");
  mapa.set(somaDias(pascoa, 60), "Corpus Christi");
  return mapa;
}

function validarPeriodo(p: Periodo): void {
  parseData(p.inicio);
  parseData(p.fim);
  if (p.fim < p.inicio) throw new Error(`Período inválido: ${p.inicio} a ${p.fim}`);
}

/** Calcula a data-limite de um prazo a partir da publicação ou intimação. */
export function calcularPrazo(dataInicial: string, opcoes: OpcoesPrazo): ResultadoPrazo {
  parseData(dataInicial);
  if (!Number.isInteger(opcoes.dias) || opcoes.dias < 1 || opcoes.dias > MAX_DIAS) {
    throw new Error(`Informe de 1 a ${MAX_DIAS} dias.`);
  }
  const locais = new Set<string>();
  for (const data of opcoes.feriadosLocais ?? []) {
    parseData(data);
    locais.add(data);
  }
  const suspensoes = opcoes.suspensoes ?? [];
  suspensoes.forEach(validarPeriodo);

  const cacheFeriados = new Map<number, Map<string, string>>();
  const motivoFeriado = (iso: string): string | null => {
    if (locais.has(iso)) return "feriado local informado";
    const ano = Number(iso.slice(0, 4));
    let feriados = cacheFeriados.get(ano);
    if (!feriados) {
      feriados = feriadosDoAno(ano);
      cacheFeriados.set(ano, feriados);
    }
    return feriados.get(iso) ?? null;
  };
  const suspenso = (iso: string): boolean => suspensoes.some((p) => iso >= p.inicio && iso <= p.fim);
  const fimDeSemana = (iso: string): boolean => {
    const dia = diaDaSemana(iso);
    return dia === 0 || dia === 6;
  };
  const util = (iso: string): boolean => !fimDeSemana(iso) && !motivoFeriado(iso) && !suspenso(iso);

  const excluidos: DiaExcluido[] = [];
  const registrarExclusao = (iso: string): void => {
    const feriado = motivoFeriado(iso);
    if (feriado) excluidos.push({ data: iso, motivo: feriado });
    else if (suspenso(iso)) excluidos.push({ data: iso, motivo: "suspensão informada" });
  };

  const regras: string[] = [];
  let vencimento: string;
  let inicioContagem: string;

  if (opcoes.tipo === "uteis") {
    let dia = dataInicial;
    let contados = 0;
    inicioContagem = "";
    while (contados < opcoes.dias) {
      dia = somaDias(dia, 1);
      if (util(dia)) {
        contados++;
        if (!inicioContagem) inicioContagem = dia;
      } else if (!fimDeSemana(dia)) {
        registrarExclusao(dia);
      }
    }
    vencimento = dia;
    regras.push(
      "Prazo em dias úteis: sábados, domingos, feriados e suspensões informadas não contam (CPC, art. 219).",
    );
  } else {
    let dia = dataInicial;
    let contados = 0;
    while (contados < opcoes.dias) {
      dia = somaDias(dia, 1);
      if (suspenso(dia)) {
        registrarExclusao(dia);
        continue;
      }
      contados++;
    }
    inicioContagem = somaDias(dataInicial, 1);
    vencimento = dia;
    regras.push("Prazo em dias corridos: sábados, domingos e feriados contam; suspensões informadas não contam.");
    if (!util(vencimento)) {
      while (!util(vencimento)) vencimento = somaDias(vencimento, 1);
      regras.push("Vencimento em dia não útil: prorrogado para o próximo dia útil (CPC, art. 224).");
    }
  }

  regras.unshift("Não conta o dia da publicação ou intimação (CPC, art. 224).");
  if (opcoes.tipo === "uteis" && !util(dataInicial)) {
    regras.push("Data que não é dia útil: a contagem começa no primeiro dia útil seguinte.");
  }
  regras.push(
    opcoes.regime === "cpc"
      ? "Regime CPC: confira prazos especiais, como o prazo em dobro, que esta calculadora não aplica."
      : "Regime CLT: usa a contagem do CPC de forma subsidiária (CLT, art. 769). Confira a regra do rito e da instância.",
  );
  regras.push(
    "Recesso forense e suspensões não são aplicados automaticamente: informe-os nas opções, se houver.",
  );

  return { inicioContagem, vencimento, excluidos, regras };
}
