import { useState } from "react";
import { Copy, X } from "lucide-react";
import type { ClipboardApi } from "../productivity";
import { updateSettings } from "../settings";

/** Últimos textos copiados: clicar copia de novo. Desligado, explica e oferece ligar. */
export default function ClipboardPage({ api }: { api: ClipboardApi }) {
  const [copied, setCopied] = useState<number | null>(null);

  if (!api.enabled) {
    return (
      <div className="clip-off" onClick={(e) => e.stopPropagation()}>
        <p>
          O histórico guarda os últimos 20 textos que você copiar, <strong>só na memória</strong> (some ao fechar o
          app). O que o gerenciador de senhas marca como privado fica de fora.
        </p>
        <button className="pill-btn" onClick={() => updateSettings({ clipboard_history: true }).catch(console.error)}>
          Ligar histórico
        </button>
      </div>
    );
  }

  const copy = async (index: number) => {
    if (await api.copy(index)) {
      setCopied(index);
      window.setTimeout(() => setCopied((c) => (c === index ? null : c)), 1200);
    }
  };

  return (
    <div className="clip" onClick={(e) => e.stopPropagation()}>
      {api.items.length === 0 ? (
        <p className="page-empty">Copie um texto e ele aparece aqui.</p>
      ) : (
        <>
          <ul className="clip-list">
            {api.items.map((text, i) => (
              <li key={`${i}:${text.slice(0, 40)}`}>
                <button className="clip-item" onClick={() => copy(i)} title="Copiar de novo">
                  <Copy size={12} />
                  <span className="clip-text">{text.replace(/\s+/g, " ")}</span>
                  {copied === i && <span className="clip-done">Copiado</span>}
                </button>
                <button className="clip-remove" onClick={() => api.remove(i)} aria-label="Remover do histórico">
                  <X size={12} />
                </button>
              </li>
            ))}
          </ul>
          <button className="clip-clear" onClick={api.clear}>
            Limpar
          </button>
        </>
      )}
    </div>
  );
}
