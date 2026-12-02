import { forwardRef, type MouseEvent, type ReactNode, type RefObject } from "react";
import { motion } from "framer-motion";
import { formatClock } from "../clock";

interface NotchCompactProps {
  /** Título exibido no compacto ("Nenhuma mídia" quando não há mídia). */
  title: string;
  showClock: boolean;
  now: Date;
  /** Letra ou aviso alarga o descanso e aparece nesta linha. */
  notchWide: boolean;
  notchText: string;
  /** Chave da linha: trocar de linha remonta o span (animação de entrada). */
  lyricKey: string | number;
  hasMedia: boolean;
  isPlaying: boolean;
  /** Capa (img ou ícone), já montada pelo App. */
  cover: ReactNode;
  onCoverClick: (e: MouseEvent) => void;
  /** Refs que draw() escreve por estilo. */
  heroRef: RefObject<HTMLDivElement | null>;
  titleRef: RefObject<HTMLSpanElement | null>;
  lyricRef: RefObject<HTMLSpanElement | null>;
}

/**
 * Parte compacta do notch: a pílula (título, relógio, letra, equalizador) e a capa (.hero).
 * O ref encaminhado vai para a pílula (.pill), cujo estilo draw() atualiza.
 */
export const NotchCompact = forwardRef<HTMLDivElement, NotchCompactProps>(function NotchCompact(
  { title, showClock, now, notchWide, notchText, lyricKey, hasMedia, isPlaying, cover, onCoverClick, heroRef, titleRef, lyricRef },
  pillRef,
) {
  return (
    <>
      {/* descanso: capa (no .hero) + equalizador; compacto: + título */}
      <div className="pill" ref={pillRef}>
        <span className="pill-text">
          <span className="pill-info" ref={titleRef}>
            <span className="pill-title">{title}</span>
            {showClock && <span className="pill-time">{formatClock(now)}</span>}
          </span>
          {notchWide && (
            <span className="pill-lyric" ref={lyricRef}>
              <span className="pill-lyric-line" key={lyricKey}>
                {notchText}
              </span>
            </span>
          )}
        </span>
        {hasMedia && (
          <div className="eq">
            {[0.4, 0.8, 0.5, 0.9, 0.3].map((hgt, i) => (
              <motion.i
                key={i}
                animate={isPlaying ? { height: [hgt * 14, 14, 4, hgt * 12] } : { height: 3 }}
                transition={{ repeat: Infinity, repeatType: "reverse", duration: 0.5 + i * 0.1, ease: "easeInOut" }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="hero" ref={heroRef} onClick={onCoverClick} title="Abrir o player">
        {cover}
      </div>
    </>
  );
});
