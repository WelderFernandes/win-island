// Prazos e intimações que o próprio usuário cadastra. É um controle pessoal: não faz contagem
// processual e não substitui a contagem oficial do tribunal.

import { dayKey } from "./todo";

export interface Prazo {
  id: string;
  /** O que precisa ser feito (ex.: "Contestação"). */
  descricao: string;
  /** Número do processo, como o usuário digitou (opcional). */
  processo: string | null;
  /** Data-limite, "AAAA-MM-DD" (hora local). */
  data: string;
  /** Responsável pelo prazo (opcional). */
  responsavel: string | null;
  concluido: boolean;
  /** Dia ("AAAA-MM-DD") em que o aviso urgente saiu por último para este prazo. */
  avisadoEm: string | null;
}

/** Campos digitados no formulário. */
export interface PrazoInput {
  descricao: string;
  processo: string;
  data: string;
  responsavel: string;
}

export type Situacao = "hoje" | "amanha" | "atrasado" | "em_dias" | "concluido" | "data_invalida";

const DAY_MS = 86_400_000;

/** "AAAA-MM-DD" válido → instante UTC da meia-noite daquele dia (sem efeito de fuso ou horário de verão). */
function utcDay(key: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return t;
}

/** Dias corridos de hoje até a data-limite: 0 = hoje, 1 = amanhã, negativo = atrasado. Data inválida → null. */
export function diasAte(data: string, hoje: Date): number | null {
  const alvo = utcDay(data);
  const agora = utcDay(dayKey(hoje));
  if (alvo === null || agora === null) return null;
  return Math.round((alvo - agora) / DAY_MS);
}

/** Situação de um prazo na data de hoje. */
export function situacao(p: Prazo, hoje: Date): Situacao {
  if (p.concluido) return "concluido";
  const dias = diasAte(p.data, hoje);
  if (dias === null) return "data_invalida";
  if (dias === 0) return "hoje";
  if (dias === 1) return "amanha";
  if (dias < 0) return "atrasado";
  return "em_dias";
}

/** Texto curto da situação para a etiqueta na lista ("Em 5 dias" etc.). */
export function rotuloSituacao(p: Prazo, hoje: Date): string {
  const s = situacao(p, hoje);
  if (s === "concluido") return "Concluído";
  if (s === "hoje") return "Vence hoje";
  if (s === "amanha") return "Amanhã";
  if (s === "atrasado") return "Atrasado";
  if (s === "data_invalida") return "Data inválida";
  return `Em ${diasAte(p.data, hoje)} dias`;
}

/** Abertos antes dos concluídos; dentro de cada grupo, pela data-limite e depois pela descrição. */
export function ordenarPrazos(list: Prazo[]): Prazo[] {
  return [...list].sort((a, b) => {
    if (a.concluido !== b.concluido) return a.concluido ? 1 : -1;
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return a.descricao.localeCompare(b.descricao);
  });
}

/** Valida e limpa o formulário. Sem descrição ou com data inválida → null. Campos vazios opcionais viram null. */
export function normalizarEntrada(input: PrazoInput): Omit<Prazo, "id" | "concluido" | "avisadoEm"> | null {
  const descricao = input.descricao.trim();
  const data = input.data.trim();
  if (!descricao || utcDay(data) === null) return null;
  return {
    descricao,
    processo: input.processo.trim() || null,
    data,
    responsavel: input.responsavel.trim() || null,
  };
}

export function adicionarPrazo(list: Prazo[], input: PrazoInput, now: Date): Prazo[] {
  const campos = normalizarEntrada(input);
  if (!campos) return list;
  const id = `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return [...list, { ...campos, id, concluido: false, avisadoEm: null }];
}

/** Edita um prazo. Mudou a data, o aviso do dia volta a valer (avisadoEm é zerado). */
export function atualizarPrazo(list: Prazo[], id: string, input: PrazoInput): Prazo[] {
  const campos = normalizarEntrada(input);
  if (!campos) return list;
  return list.map((p) => (p.id === id ? { ...p, ...campos, avisadoEm: null } : p));
}

export function alternarConcluido(list: Prazo[], id: string): Prazo[] {
  return list.map((p) => (p.id === id ? { ...p, concluido: !p.concluido } : p));
}

export function removerPrazo(list: Prazo[], id: string): Prazo[] {
  return list.filter((p) => p.id !== id);
}

/** Prazos abertos que vencem hoje ou amanhã e que ainda não geraram aviso hoje (no máximo um por dia). */
export function prazosParaAvisar(list: Prazo[], hoje: Date): Prazo[] {
  const today = dayKey(hoje);
  return ordenarPrazos(list).filter((p) => {
    if (p.concluido || p.avisadoEm === today) return false;
    const s = situacao(p, hoje);
    return s === "hoje" || s === "amanha";
  });
}

export function marcarAvisados(list: Prazo[], ids: string[], hoje: Date): Prazo[] {
  const set = new Set(ids);
  const today = dayKey(hoje);
  return list.map((p) => (set.has(p.id) ? { ...p, avisadoEm: today } : p));
}

/** Texto do aviso no notch para um prazo: "⚠️ Contestação vence hoje". */
export function textoAviso(p: Prazo, hoje: Date): string {
  const s = situacao(p, hoje);
  return `⚠️ ${p.descricao} ${s === "amanha" ? "vence amanhã" : "vence hoje"}`;
}

/** "AAAA-MM-DD" → "DD/MM/AAAA" (sem passar por Date, para não mudar o dia com o fuso). */
export function formatarData(data: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : data;
}
