import { useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import type { PrazosApi } from "../productivity";
import { formatarData, normalizarEntrada, ordenarPrazos, rotuloSituacao, situacao, type Prazo, type PrazoInput } from "../prazos";

const VAZIO: PrazoInput = { descricao: "", processo: "", data: "", responsavel: "" };

/** Aviso fixo da página: os prazos aqui são controle do usuário, não a contagem oficial. */
const AVISO_CONFERENCIA =
  "Conferência humana: os prazos são controle do usuário e não substituem a contagem oficial do tribunal.";

/** Intimações e prazos cadastrados pelo usuário: criar, editar, concluir e excluir. */
export default function PrazosPage({ api }: { api: PrazosApi }) {
  const [form, setForm] = useState<PrazoInput>(VAZIO);
  const [editId, setEditId] = useState<string | null>(null);
  const hoje = new Date();
  const lista = ordenarPrazos(api.prazos);
  const valido = normalizarEntrada(form) !== null;

  const reset = () => {
    setForm(VAZIO);
    setEditId(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    if (editId) api.update(editId, form);
    else api.add(form);
    reset();
  };

  const edit = (p: Prazo) => {
    setEditId(p.id);
    setForm({ descricao: p.descricao, processo: p.processo ?? "", data: p.data, responsavel: p.responsavel ?? "" });
  };

  const field = (key: keyof PrazoInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="prazos" onClick={(e) => e.stopPropagation()}>
      <p className="prazos-aviso">{AVISO_CONFERENCIA}</p>

      <form className="prazos-form" onSubmit={submit}>
        <div className="prazos-row">
          <input
            value={form.descricao}
            onChange={field("descricao")}
            placeholder="Descrição (ex.: Contestação)"
            aria-label="Descrição do prazo"
            maxLength={120}
          />
          <input type="date" value={form.data} onChange={field("data")} aria-label="Data-limite" />
        </div>
        <div className="prazos-row">
          <input
            value={form.processo}
            onChange={field("processo")}
            placeholder="Processo (opcional)"
            aria-label="Número do processo"
            maxLength={40}
          />
          <input
            value={form.responsavel}
            onChange={field("responsavel")}
            placeholder="Responsável (opcional)"
            aria-label="Responsável"
            maxLength={60}
          />
        </div>
        <div className="prazos-actions">
          {editId && (
            <button type="button" className="prazos-cancel" onClick={reset}>
              Cancelar
            </button>
          )}
          <button type="submit" className="prazos-submit" disabled={!valido}>
            {editId ? (
              "Salvar"
            ) : (
              <>
                <Plus size={13} /> Adicionar
              </>
            )}
          </button>
        </div>
      </form>

      {lista.length === 0 ? (
        <p className="page-empty">Nenhum prazo cadastrado.</p>
      ) : (
        <ul className="prazos-list">
          {lista.map((p) => (
            <li key={p.id} className={p.concluido ? "done" : undefined}>
              <button
                className="todo-check"
                role="checkbox"
                aria-checked={p.concluido}
                aria-label={p.concluido ? `Reabrir ${p.descricao}` : `Concluir ${p.descricao}`}
                onClick={() => api.toggle(p.id)}
              >
                {p.concluido && <Check size={11} strokeWidth={3} />}
              </button>
              <div className="prazos-info">
                <span className="prazos-desc">{p.descricao}</span>
                <span className="prazos-meta">
                  {formatarData(p.data)}
                  {p.processo && ` · ${p.processo}`}
                  {p.responsavel && ` · ${p.responsavel}`}
                </span>
              </div>
              <span className={`prazos-badge ${situacao(p, hoje)}`}>{rotuloSituacao(p, hoje)}</span>
              <button className="prazos-icon" aria-label={`Editar ${p.descricao}`} onClick={() => edit(p)}>
                <Pencil size={13} />
              </button>
              <button className="prazos-icon" aria-label={`Excluir ${p.descricao}`} onClick={() => api.remove(p.id)}>
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
