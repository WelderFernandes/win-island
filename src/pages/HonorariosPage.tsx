import { useEffect, useState } from "react";
import { Pause, Play, Plus, Trash2 } from "lucide-react";
import type { HonorariosApi } from "../productivity";
import { decorridoMs, formatBRL, formatCronometro, formatHoras, resumoPeriodos, totalDoCaso } from "../honorarios";
import { dayKey } from "../todo";

/** Honorários: cadastro de casos, cronômetro por caso e os totais de hoje e da semana. */
export default function HonorariosPage({ api }: { api: HonorariosApi }) {
  const { casos, registros, cronometro } = api;
  const [nome, setNome] = useState("");
  const [cliente, setCliente] = useState("");
  const [valor, setValor] = useState("");
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState(false);
  // só esta página redesenha enquanto há um cronômetro rodando
  const [now, setNow] = useState(() => Date.now());
  const rodando = cronometro.casoId !== null;
  useEffect(() => {
    setNow(Date.now());
    if (!rodando) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [rodando, cronometro.inicioEm]);

  const resumo = resumoPeriodos(casos, registros, dayKey(new Date()));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!api.addCaso(nome, cliente, valor)) {
      setErro(true);
      return;
    }
    setNome("");
    setCliente("");
    setValor("");
    setErro(false);
  };

  const toggle = (casoId: string) => {
    if (cronometro.casoId === casoId) api.pause(nota);
    else api.start(casoId, nota);
    setNota("");
  };

  return (
    <div className="honor" onClick={(e) => e.stopPropagation()}>
      <p className="honor-aviso">Valores são controle interno; a cobrança depende do contrato com o cliente.</p>

      <div className="honor-totais">
        <span>
          Hoje <strong>{formatBRL(resumo.hoje)}</strong>
        </span>
        <span>
          Semana <strong>{formatBRL(resumo.semana)}</strong>
        </span>
      </div>

      <form className="honor-add" onSubmit={submit}>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome do caso"
          aria-label="Nome do caso"
          maxLength={80}
        />
        <input
          value={cliente}
          onChange={(e) => setCliente(e.target.value)}
          placeholder="Cliente (opcional)"
          aria-label="Cliente"
          maxLength={80}
        />
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="R$/hora"
          aria-label="Valor da hora em reais"
          inputMode="decimal"
          maxLength={12}
        />
        <button type="submit" className="ctrl-btn hdr-btn" aria-label="Cadastrar caso" disabled={!nome.trim() || !valor.trim()}>
          <Plus size={16} />
        </button>
      </form>
      {erro && <p className="honor-erro">Informe o nome do caso e um valor de hora maior que zero.</p>}

      {casos.length === 0 ? (
        <p className="page-empty">Nenhum caso cadastrado.</p>
      ) : (
        <ul className="honor-list">
          {casos.map((caso) => {
            const ativo = cronometro.casoId === caso.id;
            const total = totalDoCaso(caso, registros);
            return (
              <li key={caso.id} className={ativo ? "ativo" : undefined}>
                <button
                  className="ctrl-btn honor-toggle"
                  onClick={() => toggle(caso.id)}
                  aria-label={ativo ? `Pausar ${caso.nome}` : `Iniciar ${caso.nome}`}
                  title={ativo ? "Pausar e registrar" : "Iniciar cronômetro"}
                >
                  {ativo ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                </button>
                <div className="honor-info">
                  <span className="honor-nome">
                    {caso.nome}
                    {caso.cliente && <span className="honor-cliente"> · {caso.cliente}</span>}
                  </span>
                  <span className="honor-sub">
                    {formatBRL(Math.round(caso.valorHora * 100))}/h · {formatHoras(total.duracaoMs)} ·{" "}
                    {formatBRL(total.centavos)}
                  </span>
                </div>
                {ativo && <span className="honor-decorrido">{formatCronometro(decorridoMs(cronometro, now))}</span>}
                <button
                  className="todo-remove honor-remove"
                  onClick={() => api.removeCaso(caso.id)}
                  aria-label={`Apagar ${caso.nome}`}
                  title="Apagar caso e seus registros"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {rodando && (
        <input
          className="honor-nota"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Nota da sessão (opcional)"
          aria-label="Nota da sessão"
          maxLength={160}
        />
      )}
    </div>
  );
}
