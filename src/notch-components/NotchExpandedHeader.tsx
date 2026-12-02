import { forwardRef, type MouseEvent } from "react";
import { X, Settings as SettingsIcon } from "lucide-react";

interface NotchExpandedHeaderProps {
  onOpenSettings: (e: MouseEvent) => void;
  onClose: (e: MouseEvent) => void;
}

/**
 * Cabeçalho do notch expandido: configurações e fechar (no topo).
 * O ref encaminhado vai para a barra (.lay.topbar), cujo estilo draw() atualiza.
 */
export const NotchExpandedHeader = forwardRef<HTMLDivElement, NotchExpandedHeaderProps>(function NotchExpandedHeader(
  { onOpenSettings, onClose },
  topbarRef,
) {
  return (
    <div className="lay topbar" ref={topbarRef}>
      <div className="hdr-spacer" />
      <div className="hdr-actions">
        <button className="ctrl-btn hdr-btn" onClick={onOpenSettings} aria-label="Configurações" title="Configurações">
          <SettingsIcon size={15} />
        </button>
        <button className="ctrl-btn hdr-btn" onClick={onClose} aria-label="Fechar" title="Fechar">
          <X size={16} />
        </button>
      </div>
    </div>
  );
});
