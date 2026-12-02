import { File, Folder, FolderOpen, X } from "lucide-react";
import type { ShelfApi } from "../productivity";

/** Prateleira: arquivos soltos no notch. Clicar abre; a pasta mostra no Explorer. */
export default function ShelfPage({ api }: { api: ShelfApi }) {
  if (api.dragging) {
    return <div className="shelf-drop">Solte para guardar na prateleira</div>;
  }
  return (
    <div className="shelf" onClick={(e) => e.stopPropagation()}>
      {api.items.length === 0 ? (
        <p className="page-empty">Arraste arquivos até o notch para guardá-los aqui.</p>
      ) : (
        <>
          <ul className="shelf-list">
            {api.items.map((item, i) => {
              const Icon = item.is_dir ? Folder : File;
              return (
                <li key={item.path} className={item.exists ? undefined : "missing"} title={item.path}>
                  <button className="clip-item" onClick={() => api.open(i)} disabled={!item.exists}>
                    <Icon size={13} />
                    <span className="clip-text">{item.name}</span>
                    {!item.exists && <span className="shelf-missing">não encontrado</span>}
                  </button>
                  <button
                    className="clip-remove shelf-reveal"
                    onClick={() => api.reveal(i)}
                    disabled={!item.exists}
                    aria-label={`Mostrar ${item.name} na pasta`}
                    title="Mostrar na pasta"
                  >
                    <FolderOpen size={13} />
                  </button>
                  <button className="clip-remove" onClick={() => api.remove(i)} aria-label={`Tirar ${item.name} da prateleira`}>
                    <X size={12} />
                  </button>
                </li>
              );
            })}
          </ul>
          <button className="clip-clear" onClick={api.clear}>
            Esvaziar
          </button>
        </>
      )}
    </div>
  );
}
