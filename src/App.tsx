import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, type AnimationPlaybackControls } from "framer-motion";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Music,
  ListTodo,
  Timer,
  GlassWater,
  ClipboardList,
  Scale,
  Calculator,
  Inbox,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Battery,
  BatteryCharging,
  X,
  Settings as SettingsIcon,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import {
  formatTime,
  keepIfEqual,
  mergeMedia,
  pollInterval,
  progressFraction,
  seekPosition,
  volumeIcon,
  type MediaLike,
} from "./player";
import { listen } from "@tauri-apps/api/event";
import { formatClock, formatDate, useClock } from "./clock";
import { presetColor, useAccent } from "./accent";
import { useLyricIndex, useLyrics } from "./lyrics";
import { useSettings } from "./settings";
import { useAutoUpdate } from "./useAutoUpdate";
import { normalizePages, type PageId } from "./pages";
import { useAgenda, useClipboardHistory, useHonorarios, usePomodoro, usePrazos, useShelf, useTodos, useWater } from "./productivity";
import TodoPage from "./pages/TodoPage";
import PrazosPage from "./pages/PrazosPage";
import TimerPage from "./pages/TimerPage";
import WaterPage from "./pages/WaterPage";
import ClipboardPage from "./pages/ClipboardPage";
import HonorariosPage from "./pages/HonorariosPage";
import ShelfPage from "./pages/ShelfPage";
import WidgetsPage from "./pages/WidgetsPage";
import CalculadoraPage from "./pages/CalculadoraPage";
import AssistentePage from "./pages/AssistentePage";
import { useWeather } from "./useWeather";

// Ícone de cada página na barra de abas.
const PAGE_ICONS: Record<PageId, typeof Music> = {
  music: Music,
  todo: ListTodo,
  timer: Timer,
  water: GlassWater,
  widgets: LayoutGrid,
  shelf: Inbox,
  clipboard: ClipboardList,
  prazos: Scale,
  honorarios: Scale,
  calculadora: Calculator,
  assistente: Scale,
};
const PAGE_TITLES: Record<PageId, string> = {
  music: "Música",
  todo: "Tarefas",
  timer: "Pomodoro",
  water: "Água",
  widgets: "Widgets",
  shelf: "Prateleira",
  clipboard: "Copiados",
  prazos: "Prazos",
  honorarios: "Honorários",
  calculadora: "Calculadora",
  assistente: "Assistente",
};
import {
  CLOSED_MEDIA,
  CLOSE_SPRING,
  COMPACT_IDLE,
  COMPACT_MEDIA,
  HOVER_DELAY_MS,
  LYRICS_REST,
  lyricRestWidth,
  MINI,
  OPEN_SPRING,
  clamp,
  hotRect,
  lerp,
  mediaMode,
  nextStage,
  notchPath,
  FOOTER_GROW,
  restShowsContent,
  sizeAt,
  stageSize,
  type MediaMode,
  type Stage,
  type StageEvent,
} from "./notch";
import "./App.css";

type MediaSessionInfo = MediaLike;

interface SystemStatusInfo {
  battery_percent: number;
  is_charging: boolean;
  has_battery: boolean;
}

interface VolumeInfo {
  level: number; // 0..1
  muted: boolean;
}

// Depois de mexer no volume, ignora a leitura periódica por um tempo para o slider não "pular".
const VOLUME_HOLD_MS = 1500;

const IN_TAURI = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
const REDUCED = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fora do Tauri (vite no navegador) os comandos nativos não existem: mostra dados de exemplo.
// Capa de exemplo: gradiente quente, para a demo também mostrar as cores da capa.
const DEMO_COVER =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><defs><linearGradient id="g" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#ff7a3d"/><stop offset="1" stop-color="#c2185b"/></linearGradient></defs>' +
      '<rect width="64" height="64" fill="url(#g)"/></svg>',
  );

const DEMO_MEDIA: MediaSessionInfo = {
  title: "Faixa de exemplo",
  artist: "Artista",
  is_playing: true,
  has_media: true,
  thumbnail_base64: DEMO_COVER,
  position_ms: 72_000,
  duration_ms: 214_000,
};

/** Deslize das páginas no carrossel: vem do lado de onde se veio (dir = +1 ou -1). */
const PAGE_SLIDE = {
  enter: (dir: number) => ({ x: dir * 30, opacity: 0, filter: "blur(5px)" }),
  center: { x: 0, opacity: 1, filter: "blur(0px)" },
  exit: (dir: number) => ({ x: -dir * 30, opacity: 0, filter: "blur(5px)" }),
};
const PAGE_SPRING = { type: "spring" as const, stiffness: 380, damping: 34, mass: 0.9 };

/** Aviso mostrado no notch por alguns segundos; `page` é aberta ao clicar nele. */
interface NotchAlert {
  text: string;
  page?: PageId;
}
const ALERT_MS = 8000;

// Mede a largura de uma linha da letra com a mesma fonte do notch (.pill + .pill-lyric-line).
const LYRIC_FONT = '600 12.5px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
let measureCtx: CanvasRenderingContext2D | null = null;
function measureLyric(text: string): number {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  measureCtx.font = LYRIC_FONT;
  return Math.ceil(measureCtx.measureText(text).width);
}

export default function App() {
  const [mediaInfo, setMediaInfo] = useState<MediaSessionInfo>(
    IN_TAURI
      ? { title: "Nenhuma mídia", artist: "Windows Media", is_playing: false, has_media: false, thumbnail_base64: null }
      : DEMO_MEDIA,
  );
  const settings = useSettings();
  useAutoUpdate(settings.auto_update);
  const now = useClock(settings.show_clock);
  const artAccent = useAccent(mediaInfo.thumbnail_base64, settings.art_colors);
  const accent = presetColor(settings.accent) ?? artAccent;
  const lyrics = useLyrics(
    mediaInfo.has_media ? mediaInfo.title : "",
    mediaInfo.artist,
    mediaInfo.duration_ms ?? 0,
    settings.show_lyrics,
  );
  const [systemStatus, setSystemStatus] = useState<SystemStatusInfo>({
    battery_percent: 100,
    is_charging: true,
    has_battery: false,
  });
  const [volume, setVolume] = useState<VolumeInfo | null>(IN_TAURI ? null : { level: 0.6, muted: false });
  const volumeTouchedAt = useRef(0);

  // m: entalhe mínimo → descanso com capa (0 → 1), conforme a mídia toca ou não;
  // k: descanso → compacto (0 → 1); o: compacto → expandido (0 → 1). Todos movidos por mola.
  const mode: MediaMode = mediaMode(mediaInfo.has_media, mediaInfo.is_playing);
  const m = useMotionValue(restShowsContent(mode) ? 1 : 0);
  const k = useMotionValue(0);
  const o = useMotionValue(0);
  // rodapé: 0 → 1 conforme o mouse está sobre ele (o notch cresce com mola)
  const fv = useMotionValue(0);
  const animFv = useRef<AnimationPlaybackControls | null>(null);
  const footerInnerRef = useRef<HTMLDivElement>(null);
  const [footerHover, setFooterHover] = useState(false);
  const modeRef = useRef<MediaMode>(mode);
  modeRef.current = mode;
  // letra no notch: tocando e com letra encontrada, o descanso se alarga (lw: 0 → 1)
  const notchLyric = settings.show_lyrics && settings.lyrics_in_notch && mode === "playing" && lyrics !== null;
  // avisos (lembretes, fim do pomodoro...) também alargam o notch, em qualquer modo
  const [alert, setAlert] = useState<NotchAlert | null>(null);
  const alertTimer = useRef<number | undefined>(undefined);
  const notify = useCallback((text: string, page?: PageId) => {
    window.clearTimeout(alertTimer.current);
    setAlert({ text, page });
    alertTimer.current = window.setTimeout(() => setAlert(null), ALERT_MS);
  }, []);
  const notchWide = notchLyric || alert !== null;
  const todos = useTodos(notify);
  const agenda = useAgenda(settings.calendar_ics_url, notify);
  const pomodoro = usePomodoro(
    { focusMin: settings.pomodoro_focus_min, breakMin: settings.pomodoro_break_min },
    notify,
  );
  const clipHistory = useClipboardHistory(settings.clipboard_history);
  const honorarios = useHonorarios();
  const shelf = useShelf();
  const weather = useWeather(settings.weather_lat, settings.weather_lon);
  const water = useWater(
    { goalMl: settings.water_goal_ml, cupMl: settings.water_cup_ml, reminderMin: settings.water_reminder_min },
    notify,
  );
  const prazos = usePrazos(notify);
  const lw = useMotionValue(notchWide ? 1 : 0);
  // largura do notch com letra, que acompanha a linha atual (animada com mola)
  const lyw = useMotionValue(LYRICS_REST.w);
  const lyricWidthRef = useRef(LYRICS_REST.w);
  const animLyw = useRef<AnimationPlaybackControls | null>(null);
  const notchWideRef = useRef(notchWide);
  notchWideRef.current = notchWide;

  const pathRef = useRef<SVGPathElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const lyricRef = useRef<HTMLSpanElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  // página aberta no notch expandido; fora da música, a capa some do player
  const [page, setPage] = useState<PageId>("music");
  const pageRef = useRef<PageId>("music");
  pageRef.current = page;
  // sentido da última troca de página (+1 = avançou, -1 = voltou), para o deslize
  const [dir, setDir] = useState(1);
  const layRefs = useRef<(HTMLDivElement | null)[]>([]);

  const draw = useCallback(() => {
    const v = o.get();
    const q = clamp(v, -0.1, 1.15);
    const kv = clamp(k.get(), 0, 1.1);
    const mv = clamp(m.get(), 0, 1.1);
    const media = modeRef.current !== "idle";
    const lwv = clamp(lw.get(), 0, 1.1);
    const base = { w: lerp(MINI.w, CLOSED_MEDIA.w, mv), h: lerp(MINI.h, CLOSED_MEDIA.h, mv) };
    const rest = { w: lerp(base.w, lyw.get(), lwv), h: lerp(base.h, LYRICS_REST.h, lwv) };
    const compact = media ? COMPACT_MEDIA : COMPACT_IDLE;
    const closed = { w: lerp(rest.w, compact.w, kv), h: lerp(rest.h, compact.h, kv) };
    // capa e equalizador: visíveis no descanso só tocando; no entalhe aparecem ao crescer no hover
    const show = clamp(Math.max(mv, kv, lwv));
    // o rodapé faz o notch crescer um pouco (só quando aberto)
    const grow = clamp(fv.get()) * clamp(q) * FOOTER_GROW;
    const { w, h: baseH } = sizeAt(q, closed);
    const h = baseH + grow;
    if (footerInnerRef.current) footerInnerRef.current.style.transform = `translateY(${grow.toFixed(2)}px)`;
    const g = notchPath(w, h);
    pathRef.current?.setAttribute("d", g.d);
    if (clipRef.current) clipRef.current.style.clipPath = `path('${g.d}')`;

    // pílula fechada: some rápido assim que o notch começa a abrir
    const pa = clamp(1 - v * 2.2);
    if (pillRef.current) {
      const p = pillRef.current.style;
      p.opacity = (pa * pa * show).toFixed(3);
      p.left = `${(g.x0 + 34).toFixed(2)}px`;
      p.width = `${Math.max(0, closed.w - 44).toFixed(2)}px`;
      p.height = `${closed.h}px`;
      p.visibility = pa * show > 0.001 ? "visible" : "hidden";
    }
    // título: só no compacto
    if (titleRef.current) titleRef.current.style.opacity = clamp((kv - 0.4) / 0.6).toFixed(3);
    // letra no notch: some rápido no hover, quando o título entra no lugar
    if (lyricRef.current) lyricRef.current.style.opacity = (clamp(lwv) * clamp(1 - kv * 2.5)).toFixed(3);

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
      let ho = media ? Math.max(show, c) : c;
      if (pageRef.current !== "music") ho = Math.min(ho, 1 - c);
      st.opacity = ho.toFixed(3);
      st.visibility = ho > 0.001 ? "visible" : "hidden";
    }
  }, [o, k, m, lw, lyw, fv]);

  useEffect(() => o.on("change", draw), [o, draw]);
  useEffect(() => k.on("change", draw), [k, draw]);
  useEffect(() => m.on("change", draw), [m, draw]);
  useEffect(() => lw.on("change", draw), [lw, draw]);
  useEffect(() => lyw.on("change", draw), [lyw, draw]);
  useEffect(() => fv.on("change", draw), [fv, draw]);
  // mouse sobre o rodapé: o notch cresce; saindo, volta
  useEffect(() => {
    animFv.current?.stop();
    const target = footerHover ? 1 : 0;
    if (REDUCED) {
      fv.jump(target);
      draw();
      return;
    }
    animFv.current = animate(fv, target, { type: "spring", ...OPEN_SPRING, mass: 1, restDelta: 0.001, restSpeed: 0.01 });
  }, [footerHover, fv, draw]);
  useEffect(draw, [draw, mode]);
  // trocar de página monta elementos novos (sem o estilo do draw): redesenha
  useEffect(draw, [draw, page]);

  // ---- estágios: descanso → compacto (hover) → expandido (clique) -----------------------------
  const stageRef = useRef<Stage>("rest");
  // espelho do estágio como estado, para o que precisa redesenhar ao abrir (ex.: a letra)
  const [stage, setStage] = useState<Stage>("rest");
  const openTimer = useRef<number | undefined>(undefined);
  const animO = useRef<AnimationPlaybackControls | null>(null);
  const animK = useRef<AnimationPlaybackControls | null>(null);
  const animM = useRef<AnimationPlaybackControls | null>(null);
  const animLw = useRef<AnimationPlaybackControls | null>(null);

  const stageHotRect = useCallback(
    (stage: Stage) => hotRect(stage === "expanded", stageSize(stage, modeRef.current, notchWideRef.current ? lyricWidthRef.current : null)),
    [],
  );

  const sendHotRect = useCallback(
    (stage: Stage) => {
      if (IN_TAURI) invoke("set_hot_rect", { rect: stageHotRect(stage) }).catch(console.error);
    },
    [stageHotRect],
  );

  const spring = useCallback(
    (value: typeof o, ctrl: typeof animO, target: 0 | 1) => {
      ctrl.current?.stop();
      if (REDUCED) {
        value.jump(target);
        draw();
        return;
      }
      const s = target ? OPEN_SPRING : CLOSE_SPRING;
      const anim = animate(value, target, { type: "spring", ...s, mass: 1, restDelta: 0.001, restSpeed: 0.01 });
      ctrl.current = anim;
      // O desfoque da capa vem da velocidade da mola; o último quadro ainda tem velocidade,
      // então a capa ficava borrada em repouso. Redesenha logo depois do fim, quando o
      // framer-motion já informa velocidade zero (após ~30 ms sem atualização).
      anim.then(() => window.setTimeout(draw, 50));
    },
    [draw],
  );

  const go = useCallback(
    (event: StageEvent) => {
      const stage = nextStage(stageRef.current, event);
      if (stage === stageRef.current) return;
      stageRef.current = stage;
      setStage(stage);
      window.clearTimeout(openTimer.current);
      sendHotRect(stage);
      if (stage === "compact") {
        openTimer.current = window.setTimeout(() => spring(k, animK, 1), HOVER_DELAY_MS);
      } else if (stage === "expanded") {
        spring(k, animK, 1);
        spring(o, animO, 1);
      } else {
        spring(o, animO, 0);
        spring(k, animK, 0);
      }
    },
    [sendHotRect, spring, k, o],
  );

  const setHover = useCallback((on: boolean) => go(on ? "enter" : "leave"), [go]);

  const onStageClick = () => {
    // clicar num aviso abre o player na página de onde ele veio, mesmo a partir do descanso
    if (alert) {
      if (alert.page) setPage(alert.page);
      setAlert(null);
      go("click");
      return;
    }
    if (stageRef.current !== "rest") go("click");
  };

  // páginas visíveis, na ordem das configurações; se a atual for escondida, volta para a música
  const pages = normalizePages(settings.pages);
  useEffect(() => {
    if (!pages.includes(page)) setPage("music");
  }, [pages, page]);

  // arrastar arquivos sobre o notch abre o player na prateleira (se a página estiver visível)
  useEffect(() => {
    if (!shelf.dragging || !pages.includes("shelf")) return;
    setPage("shelf");
    go("click");
  }, [shelf.dragging, pages, go]);

  const pageIndex = pages.indexOf(page);
  const prevPage = pageIndex > 0 ? pages[pageIndex - 1] : null;
  const nextPage = pageIndex >= 0 && pageIndex < pages.length - 1 ? pages[pageIndex + 1] : null;

  /** Troca de página com o sentido do deslize (conforme a ordem das abas). */
  const goPage = (id: PageId) => {
    const from = pages.indexOf(pageRef.current);
    const to = pages.indexOf(id);
    if (to < 0 || id === pageRef.current) return;
    setDir(to >= from ? 1 : -1);
    setPage(id);
  };

  // roda do mouse e setas do teclado trocam de página, com o notch aberto
  const wheelAcc = useRef(0);
  const wheelLockUntil = useRef(0);
  const onWheel = (e: React.WheelEvent) => {
    if (stageRef.current !== "expanded") return;
    // listas roláveis (tarefas, copiados, prateleira) usam a roda para rolar
    if ((e.target as HTMLElement).closest?.(".todo-list, .clip-list, .shelf-list")) return;
    const now = performance.now();
    if (now < wheelLockUntil.current) return;
    wheelAcc.current += e.deltaY;
    if (Math.abs(wheelAcc.current) < 40) return;
    const step = wheelAcc.current > 0 ? 1 : -1;
    wheelAcc.current = 0;
    wheelLockUntil.current = now + 380; // uma página por gesto
    const next = pages[pages.indexOf(pageRef.current) + step];
    if (next) goPage(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stageRef.current !== "expanded") return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      // setas dentro de campo de texto (tarefa, assistente) editam o texto, não trocam de página
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      const next = pages[pages.indexOf(pageRef.current) + (e.key === "ArrowRight" ? 1 : -1)];
      if (next) goPage(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // goPage e pages mudam pouco; o efeito é só de teclado
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages]);

  const onClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    go("close");
  };

  const onOpenSettings = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (IN_TAURI) invoke("open_settings").catch(console.error);
    else window.open("?view=settings", "_blank"); // modo demo no navegador
  };

  // No app: o Rust acompanha o cursor (a janela ignora o mouse fora do notch) e avisa por evento.
  // No navegador: a mesma regra, calculada aqui.
  useEffect(() => {
    if (IN_TAURI) {
      sendHotRect(stageRef.current);
      const un = listen<boolean>("notch-hover", (e) => setHover(e.payload));
      return () => {
        un.then((f) => f());
      };
    }
    const onMove = (e: PointerEvent) => {
      const r = stageHotRect(stageRef.current);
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
  }, [sendHotRect, setHover, stageHotRect]);

  // Tocando ↔ pausado/sem mídia: o descanso cresce ou recolhe para o entalhe com mola,
  // e a área sensível do estágio atual acompanha.
  useEffect(() => {
    spring(m, animM, restShowsContent(mode) ? 1 : 0);
    sendHotRect(stageRef.current);
  }, [mode, m, spring, sendHotRect]);

  // Letra no notch ligada/desligada (ou letra encontrada/perdida): alarga ou recolhe com mola.
  useEffect(() => {
    spring(lw, animLw, notchWide ? 1 : 0);
    sendHotRect(stageRef.current);
  }, [notchWide, lw, spring, sendHotRect]);

  // ---- dados do Windows ----------------------------------------------------------------------
  // Consulta 1x/s tocando e com menos frequência parado; pausa com a janela escondida
  // (tela cheia). A capa só vem quando a faixa muda, e nada redesenha se nada mudou.
  const artKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!IN_TAURI) return;
    let timer: number | undefined;
    let stopped = false;
    const tick = async () => {
      let playing = false;
      if (!document.hidden) {
        try {
          const next = await invoke<MediaSessionInfo>("get_media_info", { knownArtKey: artKeyRef.current });
          artKeyRef.current = next.art_key ?? null;
          playing = next.is_playing;
          setMediaInfo((prev) => mergeMedia(prev, next));
          const sys = await invoke<SystemStatusInfo>("get_system_status");
          setSystemStatus((prev) => keepIfEqual(prev, sys));
          const vol = await invoke<VolumeInfo | null>("get_volume");
          if (vol && Date.now() - volumeTouchedAt.current > VOLUME_HOLD_MS) {
            setVolume((prev) => (prev ? keepIfEqual(prev, vol) : vol));
          }
        } catch (err) {
          console.error("Erro ao obter status do Windows:", err);
        }
      }
      if (!stopped) timer = window.setTimeout(tick, pollInterval(playing));
    };
    tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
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

  const onVolumeInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const level = Number(e.target.value) / 100;
    volumeTouchedAt.current = Date.now();
    setVolume({ level, muted: false });
    if (IN_TAURI) invoke("set_volume", { level }).catch(console.error);
  };

  const toggleMute = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!volume) return;
    volumeTouchedAt.current = Date.now();
    const muted = !volume.muted;
    setVolume({ ...volume, muted });
    if (IN_TAURI) {
      const v = await invoke<VolumeInfo | null>("set_muted", { muted }).catch(() => null);
      if (v) setVolume(v);
    }
  };

  const VolumeGlyph = { muted: VolumeX, low: Volume1, high: Volume2 }[
    volumeIcon(volume?.level ?? 0, volume?.muted ?? false)
  ];

  // No player expandido, a capa leva ao app que está tocando; nos outros estágios o clique só expande.
  const onCoverClick = (e: React.MouseEvent) => {
    if (stageRef.current !== "expanded" || !mediaInfo.has_media) return;
    e.stopPropagation();
    if (IN_TAURI) invoke("open_source_app").catch(console.error);
  };

  const onSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const bar = e.currentTarget.getBoundingClientRect();
    const positionMs = seekPosition(e.clientX - bar.left, bar.width, mediaInfo.duration_ms ?? 0);
    if (positionMs === null) return;
    setMediaInfo((p) => ({ ...p, position_ms: positionMs }));
    if (IN_TAURI) invoke("seek", { positionMs }).catch(console.error);
  };

  const lyricIndex = useLyricIndex(
    lyrics,
    mediaInfo.position_ms ?? 0,
    mediaInfo.is_playing,
    stage === "expanded" || (notchLyric && stage === "rest"),
  );
  const lyricLine = lyrics && lyricIndex >= 0 ? lyrics[lyricIndex].text : "";
  const notchText = alert ? alert.text : lyricLine || "♪";

  // A largura do notch com letra segue a linha atual, para a letra não ser cortada.
  useEffect(() => {
    if (!notchWide) return;
    const width = lyricRestWidth(measureLyric(notchText));
    if (width === lyricWidthRef.current) return;
    lyricWidthRef.current = width;
    animLyw.current?.stop();
    animLyw.current = REDUCED
      ? (lyw.jump(width), null)
      : animate(lyw, width, { type: "spring", ...OPEN_SPRING, mass: 1, restDelta: 0.5 });
    sendHotRect(stageRef.current);
  }, [notchWide, notchText, lyw, sendHotRect]);

  const cover = mediaInfo.thumbnail_base64 ? (
    <img src={mediaInfo.thumbnail_base64} alt="" />
  ) : (
    <Music size={14} />
  );

  return (
    <div
      className="stage"
      onClick={onStageClick}
      onWheel={onWheel}
      style={
        accent
          ? ({ "--accent": accent, "--accent-end": `color-mix(in srgb, ${accent} 60%, #000)` } as React.CSSProperties)
          : undefined
      }
    >
      <svg className="shape" width="100%" height="100%" aria-hidden="true">
        <path ref={pathRef} />
      </svg>

      <div className="clip" ref={clipRef}>
        {accent && <div className="lay glow" ref={(el) => void (layRefs.current[3] = el)} />}

        {/* descanso: capa (no .hero) + equalizador; compacto: + título */}
        <div className="pill" ref={pillRef}>
          <span className="pill-text">
            <span className="pill-info" ref={titleRef}>
              <span className="pill-title">{mediaInfo.has_media ? mediaInfo.title : "Nenhuma mídia"}</span>
              {settings.show_clock && <span className="pill-time">{formatClock(now)}</span>}
            </span>
            {notchWide && (
              <span className="pill-lyric" ref={lyricRef}>
                <span className="pill-lyric-line" key={alert ? `aviso:${alert.text}` : lyricIndex}>
                  {notchText}
                </span>
              </span>
            )}
          </span>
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

        <div className="hero" ref={heroRef} onClick={onCoverClick} title="Abrir o player">
          {cover}
        </div>

        {/* aberto: configurações e fechar (no topo) */}
        <div className="lay topbar" ref={(el) => void (layRefs.current[4] = el)}>
          <div className="hdr-spacer" />
          <div className="hdr-actions">
            <button
              className="ctrl-btn hdr-btn"
              onClick={onOpenSettings}
              aria-label="Configurações"
              title="Configurações"
            >
              <SettingsIcon size={15} />
            </button>
            <button className="ctrl-btn hdr-btn" onClick={onClose} aria-label="Fechar" title="Fechar">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* aberto: cabeçalho e controles da música */}
        {settings.show_clock && (
          <div className="lay datebar" ref={(el) => void (layRefs.current[2] = el)}>
            {formatDate(now)} · {formatClock(now)}
          </div>
        )}

        {/* moldura fixa do notch (posicionada pelo draw); dentro, o conteúdo desliza entre páginas */}
        <div className="lay page-frame" ref={(el) => void (layRefs.current[5] = el)}>
        {/* zona de hover do card: as setas aparecem quando o mouse está sobre ela */}
        <div className="card-hover" aria-hidden="true" />
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={page}
            className="page-slot"
            custom={dir}
            variants={PAGE_SLIDE}
            initial="enter"
            animate="center"
            exit="exit"
            transition={REDUCED ? { duration: 0 } : PAGE_SPRING}
          >
            {page === "music" && (
              <>
                <div className="lay hdr">
                  <div className="track">
                    <span className="track-title">{mediaInfo.title}</span>
                    <span className="track-artist">{mediaInfo.artist}</span>
                    {lyricLine && (
                      <span className="track-lyric" key={lyricIndex}>
                        {lyricLine}
                      </span>
                    )}
                  </div>
                  {systemStatus.has_battery && (
                    <div className="batt">
                      {systemStatus.is_charging ? <BatteryCharging size={15} color="#22c55e" /> : <Battery size={15} />}
                      <span>{systemStatus.battery_percent}%</span>
                    </div>
                  )}
                </div>

                <div className="lay ctl">
                  {(mediaInfo.duration_ms ?? 0) > 0 ? (
                    <div className="timeline">
                      <span className="time">{formatTime(mediaInfo.position_ms ?? 0)}</span>
                      <div
                        className="progress"
                        onClick={onSeek}
                        role="slider"
                        aria-label="Posição da faixa"
                        aria-valuemin={0}
                        aria-valuemax={mediaInfo.duration_ms}
                        aria-valuenow={mediaInfo.position_ms}
                      >
                        <div
                          className={mediaInfo.is_playing ? "playing" : undefined}
                          style={{
                            width: `${progressFraction(mediaInfo.position_ms ?? 0, mediaInfo.duration_ms ?? 0) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="time">{formatTime(mediaInfo.duration_ms ?? 0)}</span>
                    </div>
                  ) : (
                    <div className="progress" />
                  )}
                  <div className="controls">
                    <span />
                    <div className="buttons">
                      <button className="ctrl-btn" onClick={cmd("skip_previous")} aria-label="Anterior">
                        <SkipBack size={18} />
                      </button>
                      <button
                        className="ctrl-btn"
                        onClick={togglePlay}
                        aria-label={mediaInfo.is_playing ? "Pausar" : "Reproduzir"}
                      >
                        {mediaInfo.is_playing ? <Pause size={22} fill="white" /> : <Play size={22} fill="white" />}
                      </button>
                      <button className="ctrl-btn" onClick={cmd("skip_next")} aria-label="Próximo">
                        <SkipForward size={18} />
                      </button>
                    </div>
                    {volume ? (
                      <div className="volume" onClick={(e) => e.stopPropagation()}>
                        <button
                          className="ctrl-btn"
                          onClick={toggleMute}
                          aria-label={volume.muted ? "Ativar som" : "Silenciar"}
                        >
                          <VolumeGlyph size={16} />
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={volume.muted ? 0 : Math.round(volume.level * 100)}
                          onChange={onVolumeInput}
                          aria-label="Volume"
                        />
                      </div>
                    ) : (
                      <span />
                    )}
                  </div>
                </div>
              </>
            )}

            {page === "todo" && (
              <div className="page-body">
                <TodoPage api={todos} agenda={agenda} />
              </div>
            )}
            {page === "timer" && (
              <div className="page-body">
                <TimerPage api={pomodoro} />
              </div>
            )}
            {page === "water" && (
              <div className="page-body">
                <WaterPage api={water} />
              </div>
            )}
            {page === "clipboard" && (
              <div className="page-body">
                <ClipboardPage api={clipHistory} />
              </div>
            )}
            {page === "shelf" && (
              <div className="page-body">
                <ShelfPage api={shelf} />
              </div>
            )}
            {page === "prazos" && (
              <div className="page-body">
                <PrazosPage api={prazos} />
              </div>
            )}
            {page === "honorarios" && (
              <div className="page-body">
                <HonorariosPage api={honorarios} />
              </div>
            )}
            {page === "calculadora" && (
              <div className="page-body">
                <CalculadoraPage />
              </div>
            )}
            {page === "assistente" && (
              <div className="page-body">
                <AssistentePage />
              </div>
            )}
            {page === "widgets" && (
              <div className="page-body">
                <WidgetsPage
                  settings={settings}
                  weather={weather}
                  battery={{
                    percent: systemStatus.battery_percent,
                    charging: systemStatus.is_charging,
                    hasBattery: systemStatus.has_battery,
                  }}
                  pomodoro={pomodoro}
                  water={water}
                  todos={todos}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        {pages.length > 1 && (
          <>
            <button
              className="card-arrow left"
              onClick={(e) => {
                e.stopPropagation();
                if (prevPage) goPage(prevPage);
              }}
              disabled={!prevPage}
              aria-label="Página anterior"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              className="card-arrow right"
              onClick={(e) => {
                e.stopPropagation();
                if (nextPage) goPage(nextPage);
              }}
              disabled={!nextPage}
              aria-label="Próxima página"
            >
              <ChevronRight size={14} />
            </button>
          </>
        )}
        </div>

        {/* rodapé: setas e páginas aparecem com o mouse sobre ele; o notch cresce para caber */}
        {pages.length > 1 && (
          <div
            className="lay footer"
            ref={(el) => void (layRefs.current[6] = el)}
            onClick={(e) => e.stopPropagation()}
            onPointerEnter={() => setFooterHover(true)}
            onPointerLeave={() => setFooterHover(false)}
          >
            <div className="footer-inner" ref={footerInnerRef}>
              <div className="footer-items">
                <button
                  className="footer-arrow"
                  onClick={() => prevPage && goPage(prevPage)}
                  disabled={!prevPage}
                  aria-label="Página anterior"
                  title="Página anterior"
                >
                  <ChevronLeft size={13} />
                </button>
                <div className="footer-tabs" role="tablist" aria-label="Páginas">
                  {pages.map((id) => {
                    const Icon = PAGE_ICONS[id];
                    return (
                      <button
                        key={id}
                        role="tab"
                        aria-selected={page === id}
                        className={page === id ? "footer-btn active" : "footer-btn"}
                        onClick={() => goPage(id)}
                        aria-label={PAGE_TITLES[id]}
                        title={PAGE_TITLES[id]}
                      >
                        <Icon size={14} />
                      </button>
                    );
                  })}
                </div>
                <button
                  className="footer-arrow"
                  onClick={() => nextPage && goPage(nextPage)}
                  disabled={!nextPage}
                  aria-label="Próxima página"
                  title="Próxima página"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
              <div className="footer-dots" aria-hidden="true">
                {pages.map((id) => (
                  <span key={id} className={id === page ? "dot active" : "dot"} />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
