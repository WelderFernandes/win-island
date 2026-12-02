// Atualização automática: checa se há versão nova no GitHub Releases (latest.json) e
// deixa o usuário decidir quando instalar. A lógica de decisão é pura e testável; o
// resto só fala com o plugin do Tauri.

import { check, type DownloadEvent, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { IN_TAURI } from "./settings";

/** Intervalo entre checagens automáticas. */
export const UPDATE_INTERVAL_MS = 6 * 60 * 60 * 1000;

const STORAGE_KEY = "win-island:update";

/** O que a última checagem encontrou; compartilhado entre o notch e Configurações. */
export interface UpdateStatus {
  /** Quando a checagem rodou (ms). */
  checkedAt: number;
  /** Versão nova disponível, ou null se a versão atual é a mais recente. */
  version: string | null;
  /** Notas da versão (texto do CHANGELOG), se houver. */
  notes: string | null;
}

/** Deve checar de novo? Sim se nunca checou ou se passou o intervalo. */
export function isDueForCheck(lastCheckedAt: number | null, now: number): boolean {
  if (lastCheckedAt === null) return true;
  return now - lastCheckedAt >= UPDATE_INTERVAL_MS;
}

/** Porcentagem do download (0–100), ou null se o tamanho total não é conhecido. */
export function downloadPercent(downloaded: number, total: number | null): number | null {
  if (total === null || total <= 0) return null;
  return Math.min(100, Math.round((downloaded / total) * 100));
}

export function readUpdateStatus(): UpdateStatus | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UpdateStatus) : null;
  } catch {
    return null;
  }
}

function writeUpdateStatus(status: UpdateStatus): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(status));
  } catch {
    // sem armazenamento: a checagem continua valendo só nesta sessão
  }
}

/** Atualização encontrada pela última checagem, guardada para instalar depois. */
let pending: Update | null = null;

/** Checa no GitHub e guarda o resultado. Fora do Tauri não faz nada. */
export async function checkForUpdate(now: number = Date.now()): Promise<UpdateStatus | null> {
  if (!IN_TAURI) return null;
  const update = await check();
  pending = update;
  const status: UpdateStatus = {
    checkedAt: now,
    version: update?.version ?? null,
    notes: update?.body ?? null,
  };
  writeUpdateStatus(status);
  return status;
}

/** Baixa e instala a versão encontrada, mostrando o progresso, e reinicia o app. */
export async function installPendingUpdate(onProgress: (percent: number | null) => void): Promise<void> {
  if (!pending) throw new Error("Nenhuma atualização pendente. Verifique de novo.");
  let total: number | null = null;
  let downloaded = 0;
  await pending.downloadAndInstall((event: DownloadEvent) => {
    if (event.event === "Started") {
      total = event.data.contentLength ?? null;
      onProgress(downloadPercent(0, total));
    } else if (event.event === "Progress") {
      downloaded += event.data.chunkLength;
      onProgress(downloadPercent(downloaded, total));
    }
  });
  await relaunch();
}
