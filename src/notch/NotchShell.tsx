import { forwardRef, type CSSProperties, type ReactNode, type RefObject } from "react";

interface NotchShellProps {
  /** Cor de destaque (define --accent no .stage); sem cor, o estilo não é aplicado. */
  accent: string | null | undefined;
  /** Path do SVG da forma: draw() escreve o `d` por ref. */
  pathRef: RefObject<SVGPathElement | null>;
  onClick: () => void;
  onWheel: (e: React.WheelEvent) => void;
  children: ReactNode;
}

/**
 * Casca do notch: o .stage (eventos e cor de destaque), o SVG da forma e o .clip que recorta o
 * conteúdo. O ref encaminhado vai para o .clip, cujo clip-path draw() atualiza.
 */
export const NotchShell = forwardRef<HTMLDivElement, NotchShellProps>(function NotchShell(
  { accent, pathRef, onClick, onWheel, children },
  clipRef,
) {
  return (
    <div
      className="stage"
      onClick={onClick}
      onWheel={onWheel}
      style={
        accent
          ? ({ "--accent": accent, "--accent-end": `color-mix(in srgb, ${accent} 60%, #000)` } as CSSProperties)
          : undefined
      }
    >
      <svg className="shape" width="100%" height="100%" aria-hidden="true">
        <path ref={pathRef} />
      </svg>

      <div className="clip" ref={clipRef}>
        {children}
      </div>
    </div>
  );
});
