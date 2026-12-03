import { useMemo, useState } from "react";
import {
  calcularPrazo,
  diaDaSemana,
  FERIADOS_FIXOS,
  MAX_DIAS,
  parseData,
  type Periodo,
  type Regime,
  type TipoPrazo,
} from "../prazos-calculo";

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const AVISO =
  "Estimativa para conferência. Confirme o prazo no calendário do tribunal e nas regras aplicáveis antes de agir.";

const FERIADOS_TEXTO = [
  ...FERIADOS_FIXOS.map((f) => `${String(f.dia).padStart(2, "0")}/${String(f.mes).padStart(2, "0")} ${f.nome}`),
  "Carnaval (segunda e terça)",
  "Corpus Christi",
].join(" · ");

/** "AAAA-MM-DD" -> "DD/MM/AAAA" */
function br(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** Data de hoje no fuso local, no formato dos campos de data. */
function hojeIso(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

type Painel = "regras" | "opcoes";

/** Calculadora de prazos (CPC/CLT). Nada é salvo: os valores ficam só nesta tela. */
export default function CalculadoraPage() {
  const [data, setData] = useState(hojeIso);
  const [tipo, setTipo] = useState<TipoPrazo>("uteis");
  const [regime, setRegime] = useState<Regime>("cpc");
  const [dias, setDias] = useState("15");
  const [locais, setLocais] = useState<string[]>([]);
  const [novoLocal, setNovoLocal] = useState("");
  const [suspInicio, setSuspInicio] = useState("");
  const [suspFim, setSuspFim] = useState("");
  const [painel, setPainel] = useState<Painel | null>(null);

  const calculo = useMemo(() => {
    try {
      if (!data) throw new Error("Informe a data da publicação ou da intimação.");
      const suspensoes: Periodo[] = [];
      if (suspInicio || suspFim) {
        if (!suspInicio || !suspFim) throw new Error("Preencha as duas datas da suspensão, ou deixe ambas vazias.");
        suspensoes.push({ inicio: suspInicio, fim: suspFim });
      }
      const resultado = calcularPrazo(data, {
        tipo,
        regime,
        dias: Number(dias),
        feriadosLocais: locais,
        suspensoes,
      });
      return { resultado, erro: null as string | null };
    } catch (e) {
      return { resultado: null, erro: e instanceof Error ? e.message : "Verifique os dados informados." };
    }
  }, [data, tipo, regime, dias, locais, suspInicio, suspFim]);

  const resultado = calculo.resultado;

  const adicionarLocal = () => {
    try {
      parseData(novoLocal);
    } catch {
      return;
    }
    if (!locais.includes(novoLocal)) setLocais([...locais, novoLocal].sort());
    setNovoLocal("");
  };

  // Campos e teclas da página não devem trocar de página nem fechar o notch.
  const parar = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return (
    <div className="calc" onClick={parar} onKeyDown={parar} onWheel={parar}>
      {painel === null ? (
        <>
          <div className="calc-row">
            <input
              type="date"
              aria-label="Data da publicação ou da intimação"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
            <select aria-label="Tipo de prazo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoPrazo)}>
              <option value="uteis">Dias úteis</option>
              <option value="corridos">Dias corridos</option>
            </select>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DIAS}
              aria-label="Número de dias"
              className="calc-dias"
              value={dias}
              onChange={(e) => setDias(e.target.value)}
            />
            <select aria-label="Regime" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
              <option value="cpc">CPC</option>
              <option value="clt">CLT</option>
            </select>
          </div>

          <div className="calc-result">
            {resultado ? (
              <>
                <span className="calc-date">
                  {DIAS_SEMANA[diaDaSemana(resultado.vencimento)]} {br(resultado.vencimento)}
                </span>
                <span className="calc-sub">
                  conta desde {br(resultado.inicioContagem)}
                  {resultado.excluidos.length > 0 ? ` · ${resultado.excluidos.length} dia(s) pulado(s)` : ""}
                </span>
              </>
            ) : (
              <span className="calc-erro">{calculo.erro}</span>
            )}
            <span className="calc-tabs">
              <button type="button" className="calc-link" onClick={() => setPainel("regras")}>
                Regras
              </button>
              <button type="button" className="calc-link" onClick={() => setPainel("opcoes")}>
                Opções
              </button>
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="calc-head">
            <span>{painel === "regras" ? "Regras aplicadas" : "Opções"}</span>
            <button type="button" className="calc-link" onClick={() => setPainel(null)}>
              Voltar
            </button>
          </div>
          <div className="calc-panel">
            {painel === "regras" ? (
              resultado ? (
                <>
                  <ul>
                    {resultado.regras.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  {resultado.excluidos.length > 0 && (
                    <p>
                      Pulados: {resultado.excluidos.map((x) => `${br(x.data)} (${x.motivo})`).join(", ")}
                    </p>
                  )}
                </>
              ) : (
                <p>{calculo.erro}</p>
              )
            ) : (
              <>
                <p className="calc-label">Feriados locais</p>
                <div className="calc-row">
                  <input
                    type="date"
                    aria-label="Novo feriado local"
                    value={novoLocal}
                    onChange={(e) => setNovoLocal(e.target.value)}
                  />
                  <button type="button" className="pill-btn" disabled={!novoLocal} onClick={adicionarLocal}>
                    Adicionar
                  </button>
                </div>
                {locais.length > 0 && (
                  <ul>
                    {locais.map((l) => (
                      <li key={l}>
                        {br(l)}{" "}
                        <button
                          type="button"
                          className="calc-link"
                          aria-label={`Remover feriado ${br(l)}`}
                          onClick={() => setLocais(locais.filter((x) => x !== l))}
                        >
                          remover
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="calc-label">Recesso ou suspensão (de / até)</p>
                <div className="calc-row">
                  <input
                    type="date"
                    aria-label="Início da suspensão"
                    value={suspInicio}
                    onChange={(e) => setSuspInicio(e.target.value)}
                  />
                  <input
                    type="date"
                    aria-label="Fim da suspensão"
                    value={suspFim}
                    onChange={(e) => setSuspFim(e.target.value)}
                  />
                </div>
                <p className="calc-label">Feriados considerados</p>
                <p>{FERIADOS_TEXTO}</p>
              </>
            )}
          </div>
        </>
      )}

      <p className="calc-aviso">{AVISO}</p>
    </div>
  );
}
