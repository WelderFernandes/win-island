// Clima atual da cidade escolhida (Open-Meteo). Sem cidade, nada é buscado.

import { useEffect, useState } from "react";
import { parseForecast, weatherUrl, type Forecast } from "./widgets";

const REFRESH_MS = 30 * 60_000;
const RETRY_MS = 60_000;

export type WeatherState =
  | { status: "no-city" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; forecast: Forecast };

export function useWeather(lat: number | null, lon: number | null): WeatherState {
  const [state, setState] = useState<WeatherState>(lat === null ? { status: "no-city" } : { status: "loading" });

  useEffect(() => {
    if (lat === null || lon === null) {
      setState({ status: "no-city" });
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    // sucesso: atualiza de novo em 30 min; falha (ex.: sem internet): tenta de novo em 1 min
    const load = async () => {
      let ok = false;
      try {
        const forecast = parseForecast(await (await fetch(weatherUrl(lat, lon))).json());
        ok = forecast !== null;
        if (!cancelled && forecast) setState({ status: "ok", forecast });
      } catch {
        // segue para a nova tentativa
      }
      if (cancelled) return;
      // mantém o último valor bom, se houver
      if (!ok) setState((s) => (s.status === "ok" ? s : { status: "error" }));
      timer = window.setTimeout(load, ok ? REFRESH_MS : RETRY_MS);
    };
    setState((s) => (s.status === "ok" ? s : { status: "loading" }));
    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lat, lon]);

  return state;
}
