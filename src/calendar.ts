// Eventos do Google Calendar a partir do endereço iCal secreto (somente leitura).
// Lê o formato iCalendar (RFC 5545) o suficiente para os eventos do dia: linhas dobradas,
// DTSTART em UTC, com fuso (TZID) ou de dia inteiro.

export interface CalendarEvent {
  title: string;
  /** Início em milissegundos; null se não der para ler a data. */
  start: number | null;
  allDay: boolean;
}

/** Desfaz as linhas dobradas do iCal (uma linha que começa com espaço continua a anterior). */
export function unfold(ics: string): string[] {
  const out: string[] = [];
  for (const raw of ics.split(/\r?\n/)) {
    if ((raw.startsWith(" ") || raw.startsWith("\t")) && out.length > 0) {
      out[out.length - 1] += raw.slice(1);
    } else if (raw.length > 0) {
      out.push(raw);
    }
  }
  return out;
}

/** Valor de um campo "NOME;PARAM=...:valor" → { params, value }. */
function field(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const [name, ...paramParts] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1);
  }
  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Data iCal → milissegundos. "20261202T150000Z" é UTC; sem Z, usa o fuso TZID ou o local. */
export function parseIcalDate(value: string, tzid?: string): { ms: number | null; allDay: boolean } {
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (date) {
    return { ms: new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3])).getTime(), allDay: true };
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(value);
  if (!m) return { ms: null, allDay: false };
  const parts = [Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])] as const;
  if (m[7] === "Z") return { ms: Date.UTC(...parts), allDay: false };
  // com TZID, o horário é do fuso indicado; sem ele, é o horário local da máquina
  if (tzid) {
    const asUtc = Date.UTC(...parts);
    const offset = zoneOffsetMs(tzid, asUtc);
    if (offset !== null) return { ms: asUtc - offset, allDay: false };
  }
  return { ms: new Date(...parts).getTime(), allDay: false };
}

/** Diferença do fuso para UTC, em ms, naquele instante (positiva a leste de Greenwich). */
function zoneOffsetMs(tzid: string, utcMs: number): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tzid,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(new Date(utcMs));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const local = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return local - utcMs;
  } catch {
    return null;
  }
}

/** Todos os eventos do arquivo, na ordem em que aparecem. */
export function parseIcs(ics: string): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  let current: { title: string; start: number | null; allDay: boolean } | null = null;
  for (const line of unfold(ics)) {
    if (line === "BEGIN:VEVENT") {
      current = { title: "", start: null, allDay: false };
    } else if (line === "END:VEVENT") {
      if (current && current.title) events.push(current);
      current = null;
    } else if (current) {
      const f = field(line);
      if (!f) continue;
      if (f.name === "SUMMARY") current.title = unescapeText(f.value);
      if (f.name === "DTSTART") {
        const d = parseIcalDate(f.value, f.params.TZID);
        current.start = d.ms;
        current.allDay = d.allDay;
      }
    }
  }
  return events;
}

/** Texto do iCal: \n, \, \; e \\ são escapados. */
function unescapeText(value: string): string {
  return value.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

/** Eventos que começam hoje (dia local), por horário; sem data ficam de fora. */
export function todaysEvents(events: CalendarEvent[], now: Date): CalendarEvent[] {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfDay = startOfDay + 86_400_000;
  return events
    .filter((e) => e.start !== null && e.start >= startOfDay && e.start < endOfDay)
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
}
