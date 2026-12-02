import { describe, expect, it } from "vitest";
import { parseIcalDate, parseIcs, todaysEvents, unfold } from "./calendar";

const ICS = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "DTSTART:20261202T180000Z",
  "SUMMARY:Reunião com o time",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20261202",
  "SUMMARY:Aniversário da Ana",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART:20261203T090000Z",
  "SUMMARY:Amanhã",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART;TZID=America/Sao_Paulo:20261202T100000",
  "SUMMARY:Dentista",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "DTSTART:20261202T120000Z",
  "SUMMARY:Almoço\\, com a equipe\\; ok",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("unfold", () => {
  it("junta linhas dobradas (que começam com espaço)", () => {
    expect(unfold("SUMMARY:Reunião muito\r\n  longa\r\nEND:VEVENT")).toEqual([
      "SUMMARY:Reunião muito longa",
      "END:VEVENT",
    ]);
  });
});

describe("parseIcalDate", () => {
  it("UTC com Z", () => {
    expect(parseIcalDate("20261202T180000Z")).toEqual({ ms: Date.UTC(2026, 11, 2, 18), allDay: false });
  });

  it("dia inteiro", () => {
    const d = parseIcalDate("20261202");
    expect(d.allDay).toBe(true);
    expect(d.ms).toBe(new Date(2026, 11, 2).getTime());
  });

  it("horário com fuso (TZID) é convertido corretamente para UTC", () => {
    // 10:00 em São Paulo (UTC-3) = 13:00 UTC
    expect(parseIcalDate("20261202T100000", "America/Sao_Paulo").ms).toBe(Date.UTC(2026, 11, 2, 13));
  });

  it("valor que não é data devolve null", () => {
    expect(parseIcalDate("não é data").ms).toBeNull();
  });
});

describe("parseIcs", () => {
  it("lê título e início de cada evento, com escapes do iCal", () => {
    const events = parseIcs(ICS);
    expect(events.map((e) => e.title)).toEqual([
      "Reunião com o time",
      "Aniversário da Ana",
      "Amanhã",
      "Dentista",
      "Almoço, com a equipe; ok",
    ]);
    expect(events[1].allDay).toBe(true);
  });

  it("ignora eventos sem título", () => {
    expect(parseIcs("BEGIN:VEVENT\r\nDTSTART:20261202T180000Z\r\nEND:VEVENT")).toEqual([]);
  });
});

describe("todaysEvents", () => {
  it("pega os de hoje e deixa de fora o de amanhã", () => {
    const now = new Date(2026, 11, 2, 9, 0);
    const today = todaysEvents(parseIcs(ICS), now).map((e) => e.title);
    expect(today).toContain("Dentista");
    expect(today).toContain("Reunião com o time");
    expect(today).toContain("Aniversário da Ana");
    expect(today).not.toContain("Amanhã");
  });

  it("ordena por horário, com o dia inteiro primeiro", () => {
    const now = new Date(2026, 11, 2, 9, 0);
    const today = todaysEvents(parseIcs(ICS), now);
    expect(today[0].title).toBe("Aniversário da Ana");
    const times = today.map((e) => e.start ?? 0);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });
});
