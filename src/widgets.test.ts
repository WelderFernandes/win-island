import { describe, expect, it } from "vitest";
import {
  DEFAULT_WIDGETS,
  activeWidgets,
  countdownDate,
  daysToFullMoon,
  daysUntil,
  geocodeUrl,
  moonPhase,
  normalizeWidgets,
  parseForecast,
  parseGeocode,
  timeZoneName,
  weatherInfo,
  weatherUrl,
  worldClock,
} from "./widgets";

describe("normalizeWidgets", () => {
  it("mantém dois widgets válidos e diferentes", () => {
    expect(normalizeWidgets(["moon", "battery"])).toEqual(["moon", "battery"]);
  });

  it("completa, corrige repetidos e desconhecidos com o padrão", () => {
    expect(normalizeWidgets(["moon"])).toEqual(["moon", DEFAULT_WIDGETS[0]]);
    expect(normalizeWidgets(["moon", "moon"])).toEqual(["moon", DEFAULT_WIDGETS[0]]);
    expect(normalizeWidgets(["x", "y"])).toEqual(DEFAULT_WIDGETS);
    expect(normalizeWidgets(undefined)).toEqual(DEFAULT_WIDGETS);
  });
});

describe("activeWidgets", () => {
  it("ausente usa o padrão; lista vazia significa nenhum widget", () => {
    expect(activeWidgets(undefined)).toEqual(DEFAULT_WIDGETS);
    expect(activeWidgets([])).toEqual([]);
  });

  it("descarta desconhecidos e repetidos, e mantém no máximo dois", () => {
    expect(activeWidgets(["moon", "moon", "x"])).toEqual(["moon"]);
    expect(activeWidgets(["moon"])).toEqual(["moon"]);
    expect(activeWidgets(["moon", "battery", "today"])).toEqual(["moon", "battery"]);
  });
});

describe("moonPhase", () => {
  it("lua cheia quase toda iluminada (25 jan 2024)", () => {
    const m = moonPhase(new Date(Date.UTC(2024, 0, 25, 17, 54)));
    expect(m.illumination).toBeGreaterThan(0.98);
    expect(m.name).toBe("Lua cheia");
  });

  it("lua nova quase sem luz (11 jan 2024)", () => {
    const m = moonPhase(new Date(Date.UTC(2024, 0, 11, 11, 57)));
    expect(m.illumination).toBeLessThan(0.02);
    expect(m.name).toBe("Lua nova");
  });

  it("crescente entre a nova e a cheia (18 jan 2024)", () => {
    const m = moonPhase(new Date(Date.UTC(2024, 0, 18, 3, 0)));
    expect(m.name).toBe("Quarto crescente");
    expect(m.waxing).toBe(true);
  });
});

describe("daysUntil", () => {
  const now = new Date(2026, 11, 2, 15, 30); // 2 dez 2026, 15:30

  it("conta dias inteiros até a data", () => {
    expect(daysUntil("2027-01-01", now)).toBe(30);
    expect(daysUntil("2026-12-03", now)).toBe(1);
  });

  it("hoje é 0 e datas passadas ficam negativas", () => {
    expect(daysUntil("2026-12-02", now)).toBe(0);
    expect(daysUntil("2026-12-01", now)).toBe(-1);
  });

  it("data inválida devolve null", () => {
    expect(daysUntil("ontem", now)).toBeNull();
    expect(daysUntil("2026-13-40", now)).toBeNull();
  });
});

describe("worldClock", () => {
  it("mostra a hora no fuso pedido", () => {
    const at = new Date(Date.UTC(2026, 11, 2, 12, 0));
    expect(worldClock("Europe/London", at)?.time).toBe("12:00");
    expect(worldClock("Asia/Tokyo", at)?.time).toBe("21:00");
  });

  it("fuso inválido devolve null", () => {
    expect(worldClock("Lugar/Nenhum", new Date())).toBeNull();
  });
});

describe("weatherInfo", () => {
  it("traduz códigos WMO em texto e emoji", () => {
    expect(weatherInfo(0, true)).toEqual({ label: "Céu limpo", emoji: "☀️" });
    expect(weatherInfo(0, false).emoji).toBe("🌙");
    expect(weatherInfo(61, true).label).toBe("Chuva");
    expect(weatherInfo(95, true).label).toBe("Trovoada");
    expect(weatherInfo(999, true).label).toBe("—");
  });
});

describe("Open-Meteo", () => {
  it("monta as URLs com o nome da cidade e as coordenadas", () => {
    const g = new URL(geocodeUrl("São Paulo"));
    expect(g.hostname).toBe("geocoding-api.open-meteo.com");
    expect(g.searchParams.get("name")).toBe("São Paulo");
    const w = new URL(weatherUrl(-23.55, -46.63));
    expect(w.hostname).toBe("api.open-meteo.com");
    expect(w.searchParams.get("latitude")).toBe("-23.55");
    expect(w.searchParams.get("timezone")).toBe("auto");
  });

  it("lê o primeiro resultado da busca de cidade", () => {
    const json = { results: [{ name: "Recife", latitude: -8.05, longitude: -34.9, country: "Brasil", admin1: "Pernambuco" }] };
    expect(parseGeocode(json)).toEqual({ name: "Recife", region: "Pernambuco", latitude: -8.05, longitude: -34.9 });
    expect(parseGeocode({})).toBeNull();
  });

  it("lê a previsão atual, máxima e mínima do dia", () => {
    const json = {
      current: { temperature_2m: 27.6, weather_code: 2, is_day: 1 },
      daily: { temperature_2m_max: [31.2], temperature_2m_min: [22.8] },
    };
    expect(parseForecast(json)).toEqual({ temp: 28, code: 2, isDay: true, max: 31, min: 23 });
    expect(parseForecast({ current: {} })).toBeNull();
  });
});

describe("daysToFullMoon", () => {
  it("é perto de zero na lua cheia e perto de 14,8 na nova", () => {
    expect(daysToFullMoon(moonPhase(new Date(Date.UTC(2024, 0, 25, 17, 54))))).toBeLessThan(0.5);
    const fromNew = daysToFullMoon(moonPhase(new Date(Date.UTC(2024, 0, 11, 11, 57))));
    expect(fromNew).toBeGreaterThan(14);
    expect(fromNew).toBeLessThan(15.5);
  });
});

describe("countdownDate", () => {
  it("usa a data configurada ou, sem data, o próximo Ano Novo", () => {
    expect(countdownDate("2027-03-10", new Date(2026, 11, 2))).toBe("2027-03-10");
    expect(countdownDate("", new Date(2026, 11, 2))).toBe("2027-01-01");
    expect(countdownDate("", new Date(2027, 0, 1))).toBe("2028-01-01");
  });
});

describe("timeZoneName", () => {
  it("dá o nome da cidade dos fusos conhecidos e um nome legível para os outros", () => {
    expect(timeZoneName("Asia/Tokyo")).toBe("Tóquio");
    expect(timeZoneName("America/Port_of_Spain")).toBe("Port of Spain");
  });
});
