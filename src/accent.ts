// Cor de destaque tirada da capa do álbum, usada na barra de progresso, no equalizador,
// no volume e num brilho suave no player. O notch continua preto no topo.

import { useEffect, useState } from "react";

export type Rgb = [number, number, number];

/** Cores de destaque escolhidas nas configurações. "auto" usa a capa do álbum. */
export const ACCENT_PRESETS: { id: string; label: string; color: string }[] = [
  { id: "auto", label: "Automática", color: "" },
  { id: "rosa", label: "Rosa", color: "#ff375f" },
  { id: "azul", label: "Azul", color: "#0a84ff" },
  { id: "verde", label: "Verde", color: "#30d158" },
  { id: "laranja", label: "Laranja", color: "#ff9f0a" },
  { id: "roxo", label: "Roxo", color: "#bf5af2" },
];

/** Cor fixa da configuração; null = automática (capa do álbum). */
export function presetColor(id: string): string | null {
  const preset = ACCENT_PRESETS.find((p) => p.id === id);
  return preset && preset.id !== "auto" ? preset.color : null;
}

const SAMPLE = 24; // a capa é reduzida para 24×24 antes da análise
const MIN_SATURATION = 0.25;

export function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  h /= 6;
  return [h, s, l];
}

export function hslToRgb([h, s, l]: [number, number, number]): Rgb {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const tt = (t + 1) % 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [h + 1 / 3, h, h - 1 / 3].map((t) => Math.round(channel(t) * 255)) as Rgb;
}

/**
 * Média dos pixels saturados (RGBA), ponderada pela saturação.
 * Devolve null se a imagem for praticamente cinza.
 */
export function dominantColor(rgba: Uint8ClampedArray): Rgb | null {
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const px: Rgb = [rgba[i], rgba[i + 1], rgba[i + 2]];
    const [, s, l] = rgbToHsl(px);
    if (s < MIN_SATURATION || l < 0.08 || l > 0.95) continue;
    r += px[0] * s;
    g += px[1] * s;
    b += px[2] * s;
    weight += s;
  }
  if (weight === 0) return null;
  return [Math.round(r / weight), Math.round(g / weight), Math.round(b / weight)];
}

/** Ajusta a cor para ser legível sobre o preto: luminosidade entre 55% e 72%, saturação mínima. */
export function accentFrom(color: Rgb): Rgb {
  const [h, s, l] = rgbToHsl(color);
  return hslToRgb([h, Math.max(s, 0.45), Math.min(0.72, Math.max(0.55, l))]);
}

export function toCss([r, g, b]: Rgb): string {
  return `rgb(${r} ${g} ${b})`;
}

/** Cor de destaque (CSS) da capa atual, ou null sem capa colorida ou com o recurso desligado. */
export function useAccent(imageSrc: string | null | undefined, enabled: boolean): string | null {
  const [accent, setAccent] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !imageSrc) {
      setAccent(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SAMPLE;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
      const color = dominantColor(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data);
      setAccent(color ? toCss(accentFrom(color)) : null);
    };
    img.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc, enabled]);
  return accent;
}
