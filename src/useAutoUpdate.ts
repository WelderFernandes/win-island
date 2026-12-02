// Checagem automática de atualização no notch: ao abrir e depois a cada 6 horas. Só registra
// o resultado (ver updater.ts); quem mostra e instala é a página de Configurações.

import { useEffect } from "react";
import { IN_TAURI } from "./settings";
import { checkForUpdate, isDueForCheck, readUpdateStatus } from "./updater";

/** De quanto em quanto tempo o relógio interno confere se a checagem está vencida. */
const TICK_MS = 60 * 60 * 1000;

export function useAutoUpdate(enabled: boolean): void {
  useEffect(() => {
    if (!IN_TAURI || !enabled) return;
    const tick = () => {
      const last = readUpdateStatus()?.checkedAt ?? null;
      if (isDueForCheck(last, Date.now())) checkForUpdate().catch(console.error);
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [enabled]);
}
