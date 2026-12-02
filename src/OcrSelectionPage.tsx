import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isBigEnough, rectFromPoints, toPhysical, type Point, type Rect } from "./ocrSelection";

/**
 * Janela de seleção do "copiar texto": ocupa o monitor fotografado e deixa arrastar uma
 * área. Esc cancela. Ao soltar, o Rust recorta a foto, reconhece o texto e copia.
 */
export default function OcrSelectionPage() {
  const [start, setStart] = useState<Point | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [busy, setBusy] = useState(false);
  const scale = useRef(window.devicePixelRatio || 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") invoke("cancel_ocr_selection").catch(console.error);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const down = (e: React.PointerEvent) => {
    if (busy) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = { x: e.clientX, y: e.clientY };
    setStart(p);
    setRect({ x: p.x, y: p.y, width: 0, height: 0 });
  };

  const move = (e: React.PointerEvent) => {
    if (!start) return;
    setRect(rectFromPoints(start, { x: e.clientX, y: e.clientY }));
  };

  const up = async () => {
    if (!start || !rect) return;
    setStart(null);
    if (!isBigEnough(rect)) {
      setRect(null);
      return; // clique sem arraste: continua na seleção
    }
    setBusy(true);
    try {
      await invoke("finish_ocr_selection", { region: toPhysical(rect, scale.current) });
    } catch (err) {
      console.error(err);
      setBusy(false);
    }
  };

  return (
    <div className="ocr-root" onPointerDown={down} onPointerMove={move} onPointerUp={up}>
      <div className="ocr-hint">{busy ? "Lendo o texto…" : "Arraste sobre o texto · Esc cancela"}</div>
      {rect && rect.width > 0 && (
        <div
          className="ocr-box"
          style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
        />
      )}
    </div>
  );
}
