import { useCallback, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, type AnimationPlaybackControls } from "framer-motion";
import { Play, Pause, SkipForward, SkipBack, Music, Battery, BatteryCharging } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  CLOSED_IDLE,
  CLOSED_MEDIA,
  CLOSE_SPRING,
  HOVER_DELAY_MS,
  OPEN_SPRING,
  clamp,
  hotRect,
  lerp,
  notchPath,
  sizeAt,
} from "./notch";
import "./App.css";

interface MediaSessionInfo {
  title: string;
  artist: string;
  is_playing: boolean;
  has_media: boolean;
  thumbnail_base64?: string | null;
}

interface SystemStatusInfo {
  battery_percent: number;
  is_charging: boolean;
  has_battery: boolean;
}

const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const REDUCED = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fora do Tauri (vite no navegador) os comandos nativos não existem: mostra dados de exemplo.
const DEMO_MEDIA: MediaSessionInfo = {
  title: "Faixa de exemplo",
  artist: "Artista",
  is_playing: true,
  has_media: true,
  thumbnail_base64: null,
};

export default function App() {
  const [mediaInfo, setMediaInfo] = useState<MediaSessionInfo>(
    IN_TAURI
      ? { title: "Nenhuma mídia", artist: "Windows Media", is_playing: false, has_media: false, thumbnail_base64: null }
      : DEMO_MEDIA,
  );
  const [systemStatus, setSystemStatus] = useState<SystemStatusInfo>({
    battery_percent: 100,
    is_charging: true,
    has_battery: false,
  });

  // o: progresso do notch (0 fechado → 1 aberto), movido por mola
  const o = useMotionValue(0);
  const closedRef = useRef(CLOSED_IDLE);
  closedRef.current = mediaInfo.has_media ? CLOSED_MEDIA : CLOSED_IDLE;

  const pathRef = useRef<SVGPathElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const layRefs = useRef<(HTMLDivElement | null)[]>([]);

  const draw = useCallback(() => {
    const v = o.get();
    const q = clamp(v, -0.1, 1.15);
    const closed = closedRef.current;
    const { w, h } = sizeAt(q, closed);
    const g = notchPath(w, h);
    pathRef.current?.setAttribute("d", g.d);
    if (clipRef.current) clipRef.current.style.clipPath = `path('${g.d}')`;

    // pílula fechada: some rápido assim que o notch começa a abrir
    const pa = clamp(1 - v * 2.2);
    if (pillRef.current) {
      const p = pillRef.current.style;
      p.opacity = (pa * pa).toFixed(3);
      p.left = `${(g.x0 + 34).toFixed(2)}px`;
      p.width = `${Math.max(0, closed.w - 44).toFixed(2)}px`;
      p.height = `${closed.h}px`;
      p.visibility = pa > 0.001 ? "visible" : "hidden";
    }

    // conteúdo aberto: entra depois de 35% do caminho, com desfoque 7 → 0
    const c = clamp((v - 0.35) / 0.65);
    for (const el of layRefs.current) {
      if (!el) continue;
      el.style.opacity = c.toFixed(3);
      el.style.transform = `translate(${g.x0.toFixed(2)}px, ${(-5 * (1 - c)).toFixed(2)}px)`;
      el.style.filter = c > 0.001 && c < 0.999 ? `blur(${(7 * (1 - c)).toFixed(2)}px)` : "none";
      el.style.visibility = c > 0.001 ? "visible" : "hidden";
    }

    // capa: desliza da pílula para o player, com leve desfoque só enquanto se move
    if (heroRef.current) {
      const s = lerp(22, 62, q);
      const bl = Math.min(2.4, Math.abs(o.getVelocity()) * 0.35);
      const st = heroRef.current.style;
      st.left = `${(g.x0 + lerp(6, 22, q)).toFixed(2)}px`;
      st.top = `${lerp(6, 36, q).toFixed(2)}px`;
      st.width = st.height = `${s.toFixed(2)}px`;
      st.borderRadius = `${lerp(6, 10, clamp(q)).toFixed(2)}px`;
      st.filter = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : "none";
      st.opacity = (closed === CLOSED_MEDIA ? 1 : c).toFixed(3);
    }
  }, [o]);

  useEffect(() => o.on("change", draw), [o, draw]);
  useEffect(draw, [draw, mediaInfo.has_media]);

  // ---- hover → abrir / fechar ----------------------------------------------------------------
  const hovered = useRef(false);
  const openTimer = useRef<number | undefined>(undefined);
  const anim = useRef<AnimationPlaybackControls | null>(null);

  const sendHotRect = useCallback((open: boolean) => {
    const rect = hotRect(open, closedRef.current);
    if (IN_TAURI) invoke("set_hot_rect", { rect }).catch(console.error);
    return rect;
  }, []);

  const to = useCallback(
    (target: 0 | 1) => {
      anim.current?.stop();
      if (REDUCED) {
        o.jump(target);
        draw();
        return;
      }
      const spring = target ? OPEN_SPRING : CLOSE_SPRING;
      anim.current = animate(o, target, { type: "spring", ...spring, mass: 1, restDelta: 0.001, restSpeed: 0.01 });
    },
    [o, draw],
  );

  const setHover = useCallback(
    (on: boolean) => {
      if (on === hovered.current) return;
      hovered.current = on;
      window.clearTimeout(openTimer.current);
      sendHotRect(on);
      if (on) openTimer.current = window.setTimeout(() => to(1), HOVER_DELAY_MS);
      else to(0);
    },
    [sendHotRect, to],
  );

  // No app: o Rust acompanha o cursor (a janela ignora o mouse fora do notch) e avisa por evento.
  // No navegador: a mesma regra, calculada aqui.
  useEffect(() => {
    if (IN_TAURI) {
      sendHotRect(false);
      const un = listen<boolean>("notch-hover", (e) => setHover(e.payload));
      return () => {
        un.then((f) => f());
      };
    }
    const onMove = (e: PointerEvent) => {
      const r = hotRect(hovered.current, closedRef.current);
      const box = clipRef.current?.getBoundingClientRect();
      const x = e.clientX - (box?.left ?? 0);
      const y = e.clientY - (box?.top ?? 0);
      setHover(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    };
    const onLeave = () => setHover(false);
    window.addEventListener("pointermove", onMove);
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [sendHotRect, setHover]);

  // O tamanho fechado muda com a mídia: atualiza a área sensível.
  useEffect(() => {
    if (!hovered.current) sendHotRect(false);
  }, [mediaInfo.has_media, sendHotRect]);

  // ---- dados do Windows ----------------------------------------------------------------------
  useEffect(() => {
    if (!IN_TAURI) return;
    const fetchStatus = async () => {
      try {
        setMediaInfo(await invoke<MediaSessionInfo>("get_media_info"));
        setSystemStatus(await invoke<SystemStatusInfo>("get_system_status"));
      } catch (err) {
        console.error("Erro ao obter status do Windows:", err);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 1000);
    return () => clearInterval(interval);
  }, []);

  const cmd = (name: string, after?: () => void) => async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!IN_TAURI) return after?.();
    try {
      await invoke(name);
      after?.();
    } catch (err) {
      console.error(err);
    }
  };
  const togglePlay = cmd("toggle_play_pause", () => setMediaInfo((p) => ({ ...p, is_playing: !p.is_playing })));

  const cover = mediaInfo.thumbnail_base64 ? (
    <img src={mediaInfo.thumbnail_base64} alt="" />
  ) : (
    <Music size={14} />
  );

  return (
    <div className="stage">
      <svg className="shape" width="100%" height="100%" aria-hidden="true">
        <path ref={pathRef} />
      </svg>

      <div className="clip" ref={clipRef}>
        {/* fechado: capa + título + equalizador */}
        <div className="pill" ref={pillRef}>
          <span className="pill-title">{mediaInfo.has_media ? mediaInfo.title : ""}</span>
          {mediaInfo.has_media && (
            <div className="eq">
              {[0.4, 0.8, 0.5, 0.9, 0.3].map((hgt, i) => (
                <motion.i
                  key={i}
                  animate={mediaInfo.is_playing ? { height: [hgt * 14, 14, 4, hgt * 12] } : { height: 3 }}
                  transition={{ repeat: Infinity, repeatType: "reverse", duration: 0.5 + i * 0.1, ease: "easeInOut" }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="hero" ref={heroRef}>
          {cover}
        </div>

        {/* aberto: cabeçalho e controles */}
        <div className="lay hdr" ref={(el) => void (layRefs.current[0] = el)}>
          <div className="track">
            <span className="track-title">{mediaInfo.title}</span>
            <span className="track-artist">{mediaInfo.artist}</span>
          </div>
          {systemStatus.has_battery && (
            <div className="batt">
              {systemStatus.is_charging ? <BatteryCharging size={15} color="#22c55e" /> : <Battery size={15} />}
              <span>{systemStatus.battery_percent}%</span>
            </div>
          )}
        </div>

        <div className="lay ctl" ref={(el) => void (layRefs.current[1] = el)}>
          <div className="progress">
            <div />
          </div>
          <div className="buttons">
            <button className="ctrl-btn" onClick={cmd("skip_previous")} aria-label="Anterior">
              <SkipBack size={18} />
            </button>
            <button className="ctrl-btn" onClick={togglePlay} aria-label={mediaInfo.is_playing ? "Pausar" : "Reproduzir"}>
              {mediaInfo.is_playing ? <Pause size={22} fill="white" /> : <Play size={22} fill="white" />}
            </button>
            <button className="ctrl-btn" onClick={cmd("skip_next")} aria-label="Próximo">
              <SkipForward size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
