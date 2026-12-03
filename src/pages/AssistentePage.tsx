import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  LEGAL_DISCLAIMER,
  MAX_INPUT_CHARS,
  QUICK_ACTIONS,
  actionLabel,
  buildActionPrompt,
  checkText,
  conversationToSend,
  countChars,
  toApiTurns,
  type ChatEntry,
  type QuickAction,
} from "../assistente";
import { IN_TAURI } from "../settings";

/**
 * Assistente jurídico. A conversa fica só nesta sessão (some ao fechar o app). Sem chave
 * salva, a página explica onde configurar e não chama a API.
 */
export default function AssistentePage() {
  const [keySaved, setKeySaved] = useState<boolean | null>(null);
  const [history, setHistory] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!IN_TAURI) {
      setKeySaved(false);
      return;
    }
    invoke<boolean>("ai_api_key_saved")
      .then(setKeySaved)
      .catch(() => setKeySaved(false));
  }, []);

  const send = async (action: QuickAction | null) => {
    if (busy || keySaved !== true) return;
    const text = draft.trim();
    const problem = checkText(text);
    if (problem) {
      setError(problem);
      return;
    }
    const content = action ? buildActionPrompt(action, text) : text;
    const shown = action ? `${actionLabel(action)}: ${text}` : text;
    const turns = conversationToSend(history, { role: "user", content, shown });

    setBusy(true);
    setError(null);
    try {
      const answer = await invoke<string>("legal_chat", { turns: toApiTurns(turns) });
      setHistory([...turns, { role: "assistant", content: answer, shown: answer }]);
      setDraft("");
    } catch (err) {
      // o texto digitado fica no campo para o usuário tentar de novo
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const newConversation = () => {
    setHistory([]);
    setError(null);
  };

  const openSettings = () => {
    if (IN_TAURI) invoke("open_settings").catch(console.error);
  };

  const size = countChars(draft.trim());

  return (
    <div className="assist" onClick={(e) => e.stopPropagation()}>
      <p className="assist-disclaimer">{LEGAL_DISCLAIMER}</p>

      {keySaved === false && (
        <div className="assist-off">
          <p>
            Configure a chave de IA nas configurações para usar o assistente. Sem a chave, nenhum texto sai do
            computador.
          </p>
          <button className="pill-btn" onClick={openSettings}>
            Abrir configurações
          </button>
        </div>
      )}

      {keySaved === true && (
        <>
          {history.length > 0 && (
            <ol className="assist-log" aria-live="polite">
              {history.map((m, i) => (
                <li key={i} className={m.role === "user" ? "assist-msg user" : "assist-msg bot"}>
                  <span className="assist-who">{m.role === "user" ? "Você" : "Assistente"}</span>
                  <span className="assist-text">{m.shown}</span>
                </li>
              ))}
            </ol>
          )}

          {busy && <p className="assist-status">Consultando a IA...</p>}
          {error && (
            <p className="assist-error" role="alert">
              {error}
            </p>
          )}

          <div className="assist-quick">
            {QUICK_ACTIONS.map((a) => (
              <button key={a.id} className="assist-chip" title={a.hint} disabled={busy} onClick={() => send(a.id)}>
                {a.label}
              </button>
            ))}
          </div>

          <textarea
            className="assist-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(null);
            }}
            placeholder="Faça uma pergunta ou cole um texto"
            aria-label="Mensagem para o assistente"
            rows={3}
            disabled={busy}
          />

          <div className="assist-foot">
            <span className={size > MAX_INPUT_CHARS ? "assist-count over" : "assist-count"}>
              {size}/{MAX_INPUT_CHARS}
            </span>
            <button className="pill-btn" disabled={busy} onClick={() => send(null)}>
              Enviar
            </button>
            <button className="pill-btn" disabled={busy || history.length === 0} onClick={newConversation}>
              Nova conversa
            </button>
          </div>
        </>
      )}
    </div>
  );
}
