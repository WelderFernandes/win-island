// Widgets da página "Widgets": dois por vez, escolhidos nas configurações.
// Tudo aqui é puro (testável); a busca do clima fica no hook useWeather.

export type WidgetId = "weather" | "clock" | "moon" | "countdown" | "battery" | "today";

export const ALL_WIDGETS: { id: WidgetId; title: string }[] = [
  { id: "weather", title: "Clima" },
  { id: "clock", title: "Relógio mundial" },
  { id: "moon", title: "Lua" },
  { id: "countdown", title: "Contagem regressiva" },
  { id: "battery", title: "Bateria" },
  { id: "today", title: "Hoje" },
];

export const DEFAULT_WIDGETS: [WidgetId, WidgetId] = ["weather", "clock"];

const KNOWN = new Set<string>(ALL_WIDGETS.map((w) => w.id));

/** Exatamente dois widgets válidos e diferentes; o que faltar vem do padrão. */
export function normalizeWidgets(value: unknown): [WidgetId, WidgetId] {
  const picked: WidgetId[] = [];
  if (Array.isArray(value)) {
    for (const v of value) {
      if (typeof v === "string" && KNOWN.has(v) && !picked.includes(v as WidgetId)) picked.push(v as WidgetId);
    }
  }
  for (const d of DEFAULT_WIDGETS) if (picked.length < 2 && !picked.includes(d)) picked.push(d);
  for (const w of ALL_WIDGETS) if (picked.length < 2 && !picked.includes(w.id)) picked.push(w.id);
  return [picked[0], picked[1]];
}

/**
 * Widgets ativos, na ordem escolhida (no máximo dois, sem repetir).
 * Ausente → o padrão; lista vazia de propósito → nenhum widget.
 */
export function activeWidgets(value: unknown): WidgetId[] {
  if (!Array.isArray(value)) return [...DEFAULT_WIDGETS];
  const picked: WidgetId[] = [];
  for (const v of value) {
    if (picked.length === 2) break;
    if (typeof v === "string" && KNOWN.has(v) && !picked.includes(v as WidgetId)) picked.push(v as WidgetId);
  }
  return picked;
}

// ---- lua ----------------------------------------------------------------------------------

const SYNODIC_DAYS = 29.530588853;
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // lua nova de referência

export interface MoonPhase {
  /** 0 = nova, 0,5 = cheia, de volta a 1 = nova. */
  age: number;
  illumination: number;
  waxing: boolean;
  name: string;
  emoji: string;
}

export function moonPhase(date: Date): MoonPhase {
  const days = (date.getTime() - KNOWN_NEW_MOON) / 86_400_000;
  const age = (((days / SYNODIC_DAYS) % 1) + 1) % 1;
  const illumination = (1 - Math.cos(2 * Math.PI * age)) / 2;
  const phases = [
    { until: 0.0339, name: "Lua nova", emoji: "🌑" },
    { until: 0.2161, name: "Crescente", emoji: "🌒" },
    { until: 0.2839, name: "Quarto crescente", emoji: "🌓" },
    { until: 0.4661, name: "Crescente gibosa", emoji: "🌔" },
    { until: 0.5339, name: "Lua cheia", emoji: "🌕" },
    { until: 0.7161, name: "Minguante gibosa", emoji: "🌖" },
    { until: 0.7839, name: "Quarto minguante", emoji: "🌗" },
    { until: 0.9661, name: "Minguante", emoji: "🌘" },
    { until: 1.0001, name: "Lua nova", emoji: "🌑" },
  ];
  const p = phases.find((ph) => age < ph.until) ?? phases[0];
  return { age, illumination, waxing: age < 0.5, name: p.name, emoji: p.emoji };
}

/** Dias até a próxima lua cheia. */
export function daysToFullMoon(m: MoonPhase): number {
  const toFull = m.age < 0.5 ? 0.5 - m.age : 1.5 - m.age;
  return toFull * SYNODIC_DAYS;
}

// ---- contagem regressiva ------------------------------------------------------------------

/** Data da contagem: a configurada ou, sem data, o próximo 1º de janeiro. */
export function countdownDate(configured: string, now: Date): string {
  return configured || `${now.getFullYear() + 1}-01-01`;
}

/** Dias de calendário de hoje até "AAAA-MM-DD" (0 = hoje, negativo = passou); inválida → null. */
export function daysUntil(target: string, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(target);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const date = new Date(y, mo, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

// ---- relógio mundial ----------------------------------------------------------------------

/** Fusos comuns (IANA) e o nome da cidade em português. */
export const TIME_ZONES: [string, string][] = [
  ["America/Sao_Paulo", "São Paulo"],
  ["America/Buenos_Aires", "Buenos Aires"],
  ["America/Mexico_City", "Cidade do México"],
  ["America/New_York", "Nova York"],
  ["America/Los_Angeles", "Los Angeles"],
  ["Europe/Lisbon", "Lisboa"],
  ["Europe/London", "Londres"],
  ["Europe/Paris", "Paris"],
  ["Asia/Dubai", "Dubai"],
  ["Asia/Shanghai", "Xangai"],
  ["Asia/Tokyo", "Tóquio"],
  ["Australia/Sydney", "Sydney"],
];

export function timeZoneName(tz: string): string {
  return TIME_ZONES.find(([id]) => id === tz)?.[1] ?? (tz.split("/").pop() ?? tz).replace(/_/g, " ");
}

/** Hora "HH:MM" num fuso IANA e a diferença em horas para o horário local; fuso inválido → null. */
export function worldClock(timeZone: string, now: Date): { time: string; offsetHours: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const there = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    const here = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
    const pad = (n: number) => String(n).padStart(2, "0");
    return { time: `${pad(get("hour"))}:${pad(get("minute"))}`, offsetHours: Math.round((there - here) / 360_000) / 10 };
  } catch {
    return null;
  }
}

// ---- clima (Open-Meteo: gratuito, sem chave) ----------------------------------------------

export function weatherInfo(code: number, isDay: boolean): { label: string; emoji: string } {
  if (code === 0) return { label: "Céu limpo", emoji: isDay ? "☀️" : "🌙" };
  if (code <= 2) return { label: "Poucas nuvens", emoji: isDay ? "🌤️" : "☁️" };
  if (code === 3) return { label: "Nublado", emoji: "☁️" };
  if (code === 45 || code === 48) return { label: "Neblina", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { label: "Garoa", emoji: "🌦️" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: "Chuva", emoji: "🌧️" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Neve", emoji: "🌨️" };
  if (code >= 95 && code <= 99) return { label: "Trovoada", emoji: "⛈️" };
  return { label: "—", emoji: "🌡️" };
}

export function geocodeUrl(name: string): string {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "pt");
  return url.toString();
}

export function weatherUrl(latitude: number, longitude: number): string {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,weather_code,is_day");
  url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min");
  url.searchParams.set("forecast_days", "1");
  url.searchParams.set("timezone", "auto");
  return url.toString();
}

export interface Place {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseGeocode(json: any): Place | null {
  const r = json?.results?.[0];
  if (!r || typeof r.latitude !== "number" || typeof r.longitude !== "number") return null;
  return { name: String(r.name), region: String(r.admin1 ?? r.country ?? ""), latitude: r.latitude, longitude: r.longitude };
}

export interface Forecast {
  temp: number;
  code: number;
  isDay: boolean;
  max: number;
  min: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseForecast(json: any): Forecast | null {
  const c = json?.current;
  const d = json?.daily;
  if (typeof c?.temperature_2m !== "number" || typeof c?.weather_code !== "number") return null;
  return {
    temp: Math.round(c.temperature_2m),
    code: c.weather_code,
    isDay: c.is_day === 1,
    max: Math.round(d?.temperature_2m_max?.[0] ?? c.temperature_2m),
    min: Math.round(d?.temperature_2m_min?.[0] ?? c.temperature_2m),
  };
}
