// Honorários: casos, horas registradas e valor. Estado puro e serializável; o tempo vem de fora (`now`).
// Controle interno: nada disto é enviado a terceiros.

import { dayKey } from "./todo";
import { formatFocus } from "./pomodoro";

export interface Caso {
  id: string;
  nome: string;
  /** Opcional; vazio quando não informado. */
  cliente: string;
  /** Valor da hora em reais. */
  valorHora: number;
}

export interface Registro {
  id: string;
  casoId: string;
  /** Dia do registro, "AAAA-MM-DD" (fuso local). */
  data: string;
  duracaoMs: number;
  nota: string;
}

/** Cronômetro ativo: no máximo um por vez. Parado = casoId e inicioEm nulos. */
export interface CronometroHonorarios {
  casoId: string | null;
  inicioEm: number | null;
}

export const CRONOMETRO_PARADO: CronometroHonorarios = { casoId: null, inicioEm: null };

/** Sessões mais curtas que isto são descartadas (clique sem querer). */
export const MIN_SESSAO_MS = 1000;

/** "350", "350,5", "350.50", "R$ 1.500,00" → reais; inválido ou não positivo → null. */
export function parseValorHora(texto: string): number | null {
  let s = texto.replace(/R\$/gi, "").replace(/\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const valor = Number(s);
  return valor > 0 ? valor : null;
}

/** Cria um caso a partir do que foi digitado; null se faltar nome ou valor válido. */
export function criarCaso(id: string, nome: string, cliente: string, valorHoraTexto: string): Caso | null {
  const nomeLimpo = nome.trim();
  const valorHora = parseValorHora(valorHoraTexto);
  if (!nomeLimpo || valorHora === null) return null;
  return { id, nome: nomeLimpo, cliente: cliente.trim(), valorHora };
}

/** Sessão encerrada → registro. Duração curta demais → null. */
export function novoRegistro(
  id: string,
  casoId: string,
  duracaoMs: number,
  data: string,
  nota: string,
): Registro | null {
  if (!Number.isFinite(duracaoMs) || duracaoMs < MIN_SESSAO_MS) return null;
  return { id, casoId, data, duracaoMs: Math.round(duracaoMs), nota: nota.trim() };
}

/** Tempo decorrido do cronômetro agora (0 se parado). */
export function decorridoMs(c: CronometroHonorarios, now: number): number {
  return c.inicioEm === null ? 0 : Math.max(0, now - c.inicioEm);
}

/**
 * Valor de um tempo, em centavos: horas × valor da hora, arredondado para o centavo.
 * A taxa entra já em centavos para a conta ser inteira.
 */
export function valorCentavos(duracaoMs: number, valorHora: number): number {
  const taxaCentavos = Math.round(valorHora * 100);
  return Math.round((duracaoMs * taxaCentavos) / 3_600_000);
}

/** Total de um caso: horas registradas e o valor delas (em centavos). */
export function totalDoCaso(caso: Caso, registros: Registro[]): { duracaoMs: number; centavos: number } {
  const duracaoMs = registros
    .filter((r) => r.casoId === caso.id)
    .reduce((soma, r) => soma + r.duracaoMs, 0);
  return { duracaoMs, centavos: valorCentavos(duracaoMs, caso.valorHora) };
}

/**
 * Soma do valor de todos os casos num intervalo de dias (inclusive, "AAAA-MM-DD").
 * Cada caso é arredondado uma vez, com as horas do próprio período.
 */
export function totalDoPeriodo(casos: Caso[], registros: Registro[], inicio: string, fim: string): number {
  return casos.reduce((total, caso) => {
    const duracaoMs = registros
      .filter((r) => r.casoId === caso.id && r.data >= inicio && r.data <= fim)
      .reduce((soma, r) => soma + r.duracaoMs, 0);
    return total + valorCentavos(duracaoMs, caso.valorHora);
  }, 0);
}

/** Primeiro dia (segunda-feira) da semana que contém `dia`. */
export function inicioDaSemana(dia: string): string {
  const [ano, mes, diaDoMes] = dia.split("-").map(Number);
  const data = new Date(ano, mes - 1, diaDoMes);
  data.setDate(data.getDate() - ((data.getDay() + 6) % 7));
  return dayKey(data);
}

/** Totais de hoje e da semana corrente (de segunda até hoje), em centavos. */
export function resumoPeriodos(
  casos: Caso[],
  registros: Registro[],
  hoje: string,
): { hoje: number; semana: number } {
  return {
    hoje: totalDoPeriodo(casos, registros, hoje, hoje),
    semana: totalDoPeriodo(casos, registros, inicioDaSemana(hoje), hoje),
  };
}

/** Reais com a formatação brasileira: "R$ 1.234,56". */
export function formatBRL(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

/** "01:05:09" para o cronômetro em andamento. */
export function formatCronometro(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Horas em texto legível ("1 h 05 min", "42 min"); reaproveita o formato do pomodoro. */
export const formatHoras = formatFocus;
