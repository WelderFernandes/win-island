import { GlassWater, Minus } from "lucide-react";
import type { WaterApi } from "../productivity";
import { formatLiters, isQuietHour, waterProgress } from "../water";

/** Água do dia: progresso até a meta, "+1 copo", desfazer e quando vem o próximo lembrete. */
export default function WaterPage({ api }: { api: WaterApi }) {
  const progress = waterProgress(api.ml, api.goalMl);
  const done = api.ml >= api.goalMl;
  const nextMin = Math.max(0, Math.ceil((api.lastAt + api.reminderMin * 60_000 - Date.now()) / 60_000));

  let hint: string;
  if (done) hint = "Meta de hoje batida 🎉";
  else if (api.reminderMin <= 0) hint = "Lembrete desligado";
  else if (isQuietHour(new Date())) hint = "Lembretes voltam às 8h";
  else hint = nextMin === 0 ? "Lembrete em instantes" : `Próximo lembrete em ${nextMin} min`;

  return (
    <div className="water" onClick={(e) => e.stopPropagation()}>
      <div className="water-amount">
        <span className="water-ml">{formatLiters(api.ml)}</span>
        <span className="water-goal">de {formatLiters(api.goalMl)}</span>
      </div>
      <div
        className="water-bar"
        role="progressbar"
        aria-label="Água bebida hoje"
        aria-valuemin={0}
        aria-valuemax={api.goalMl}
        aria-valuenow={api.ml}
      >
        <div style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="water-actions">
        <button className="ctrl-btn water-undo" onClick={api.undo} disabled={api.ml === 0} aria-label="Desfazer último copo">
          <Minus size={14} />
        </button>
        <button className="water-drink" onClick={api.drink}>
          <GlassWater size={15} /> +1 copo ({api.cupMl} ml)
        </button>
        <span className="water-hint">{hint}</span>
      </div>
    </div>
  );
}
