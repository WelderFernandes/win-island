// Letras sincronizadas do LRCLIB (https://lrclib.net), um acervo comunitário e gratuito.
// Só título, artista e duração da faixa são enviados; a busca respeita a opção show_lyrics.

import { useEffect, useRef, useState } from "react";

export interface LyricLine {
  timeMs: number;
  text: string;
}

const API = "https://lrclib.net/api/get";
const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

/** Converte texto LRC em linhas ordenadas pelo tempo. Ignora metadados ([ti:], [ar:]...). */
export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const times = [...raw.matchAll(TIME_TAG)];
    if (times.length === 0) continue;
    const text = raw.replace(TIME_TAG, "").trim();
    for (const [, mm, ss, frac = "0"] of times) {
      const ms = Number(frac.padEnd(3, "0").slice(0, 3));
      lines.push({ timeMs: (Number(mm) * 60 + Number(ss)) * 1000 + ms, text });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

/** Índice da linha que está tocando em `positionMs` (-1 antes da primeira). */
export function lineAt(lines: LyricLine[], positionMs: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= positionMs) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

export function lyricsUrl(title: string, artist: string, durationMs: number): string {
  const url = new URL(API);
  url.searchParams.set("track_name", title);
  url.searchParams.set("artist_name", artist);
  if (durationMs > 0) url.searchParams.set("duration", String(Math.round(durationMs / 1000)));
  return url.toString();
}

// Cache por faixa durante a sessão (inclusive "sem letra", para não repetir a busca).
const cache = new Map<string, LyricLine[] | null>();

async function fetchLyrics(title: string, artist: string, durationMs: number, signal: AbortSignal) {
  const key = `${artist}\u001f${title}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const res = await fetch(lyricsUrl(title, artist, durationMs), { signal });
  // 404 = o LRCLIB não tem a faixa; guarda como "sem letra"
  const body = res.ok ? await res.json() : null;
  const lines = body?.syncedLyrics ? parseLrc(body.syncedLyrics) : null;
  cache.set(key, lines && lines.length > 0 ? lines : null);
  return cache.get(key) ?? null;
}

/** Letra sincronizada da faixa atual, ou null (desligado, sem mídia ou sem letra no LRCLIB). */
export function useLyrics(
  title: string,
  artist: string,
  durationMs: number,
  enabled: boolean,
): LyricLine[] | null {
  const [lines, setLines] = useState<LyricLine[] | null>(null);
  useEffect(() => {
    setLines(null);
    if (!enabled || !title) return;
    const ctrl = new AbortController();
    fetchLyrics(title, artist, durationMs, ctrl.signal)
      .then(setLines)
      .catch(() => {}); // offline ou cancelado: segue sem letra
    return () => ctrl.abort();
    // a duração só refina a busca; trocar de faixa (título/artista) é o que importa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, artist, enabled]);
  return lines;
}

/** Posição estimada agora: a última informada mais o tempo desde então, se estiver tocando. */
export function estimatePosition(baseMs: number, baseAt: number, now: number, playing: boolean): number {
  return playing ? baseMs + Math.max(0, now - baseAt) : baseMs;
}

/**
 * Índice da linha da letra que está tocando. A posição chega a cada 1 s; entre uma consulta
 * e outra ela é estimada num timer de 250 ms que só roda enquanto `active` e tocando, e o
 * componente só redesenha quando a linha muda (não a cada tick).
 */
export function useLyricIndex(
  lines: LyricLine[] | null,
  positionMs: number,
  playing: boolean,
  active: boolean,
): number {
  const base = useRef({ positionMs, at: Date.now() });
  if (base.current.positionMs !== positionMs) base.current = { positionMs, at: Date.now() };
  const compute = () =>
    lines ? lineAt(lines, estimatePosition(base.current.positionMs, base.current.at, Date.now(), playing)) : -1;
  const [index, setIndex] = useState(compute);

  useEffect(() => {
    setIndex(compute());
    if (!active || !playing || !lines) return;
    const id = window.setInterval(() => setIndex(compute()), 250); // setState igual não redesenha
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, positionMs, playing, active]);

  return index;
}
