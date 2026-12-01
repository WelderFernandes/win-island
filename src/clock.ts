// Data e hora do notch: formatação em pt-BR e um relógio que só redesenha a cada minuto.

import { useEffect, useState } from "react";

const TIME = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false });
const DATE = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short" });

/** "09:05" */
export function formatClock(date: Date): string {
  return TIME.format(date);
}

/** "Ter., 1 de dez." (só a primeira letra maiúscula, como em português) */
export function formatDate(date: Date): string {
  const text = DATE.format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Milissegundos até a virada do próximo minuto. */
export function msUntilNextMinute(date: Date): number {
  return 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds());
}

/** Hora atual, atualizada na virada de cada minuto; parado quando `enabled` é falso. */
export function useClock(enabled: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msUntilNextMinute(new Date()));
    };
    setNow(new Date());
    schedule();
    return () => window.clearTimeout(timer);
  }, [enabled]);
  return now;
}
