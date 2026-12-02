// Painel "Versão": mostra a versão instalada, verifica se há atualização e instala com progresso.

import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { IN_TAURI } from "./settings";
import { checkForUpdate, installPendingUpdate, readUpdateStatus, type UpdateStatus } from "./updater";

export default function UpdatePanel() {
  const [current, setCurrent] = useState<string>("");
  const [status, setStatus] = useState<UpdateStatus | null>(readUpdateStatus());
  const [busy, setBusy] = useState<"check" | "install" | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (IN_TAURI) getVersion().then(setCurrent).catch(console.error);
    // o notch grava a checagem automática: atualiza a tela quando ela muda
    const onStorage = () => setStatus(readUpdateStatus());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const verify = async () => {
    setBusy("check");
    setError(null);
    try {
      setStatus(await checkForUpdate());
    } catch (e) {
      setError(`Não consegui verificar agora: ${String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const install = async () => {
    setBusy("install");
    setError(null);
    setPercent(0);
    try {
      await installPendingUpdate(setPercent);
    } catch (e) {
      setError(`A atualização falhou: ${String(e)}`);
      setBusy(null);
      setPercent(null);
    }
  };

  const available = status?.version ?? null;

  return (
    <div className="update-panel">
      <p>Versão instalada: {current || "—"}</p>
      <p className="muted">
        {!status && "Ainda não verificado."}
        {status && !available && `Você está na versão mais recente (verificado em ${new Date(status.checkedAt).toLocaleString()}).`}
        {available && `Versão ${available} disponível.`}
      </p>
      {available && status?.notes && <pre className="update-notes">{status.notes}</pre>}
      {busy === "install" && (
        <p className="muted">{percent === null ? "Baixando…" : `Baixando… ${percent}%`}</p>
      )}
      {error && <p className="update-error">{error}</p>}
      <div className="update-actions">
        <button type="button" onClick={verify} disabled={busy !== null || !IN_TAURI}>
          Verificar agora
        </button>
        {available && (
          <button type="button" className="primary" onClick={install} disabled={busy !== null}>
            Atualizar e reiniciar
          </button>
        )}
      </div>
    </div>
  );
}
