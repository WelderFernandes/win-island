import { describe, expect, it } from "vitest";
import {
  formatFocus,
  formatTimer,
  initialPomodoro,
  pausePomodoro,
  remainingMs,
  resetPomodoro,
  startPomodoro,
  tickPomodoro,
} from "./pomodoro";

const MIN = 60_000;
const DUR = { focusMin: 25, breakMin: 5 };

describe("pomodoro", () => {
  it("começa parado, em foco, com o tempo cheio", () => {
    const p = initialPomodoro(DUR);
    expect(p.mode).toBe("focus");
    expect(p.running).toBe(false);
    expect(remainingMs(p, 0)).toBe(25 * MIN);
  });

  it("conta o tempo enquanto roda e congela ao pausar", () => {
    let p = startPomodoro(initialPomodoro(DUR), 1000);
    expect(remainingMs(p, 1000 + 10 * MIN)).toBe(15 * MIN);
    p = pausePomodoro(p, 1000 + 10 * MIN);
    expect(remainingMs(p, 1000 + 20 * MIN)).toBe(15 * MIN);
    p = startPomodoro(p, 1000 + 20 * MIN);
    expect(remainingMs(p, 1000 + 25 * MIN)).toBe(10 * MIN);
  });

  it("ao terminar o foco, avisa, soma o foco do dia e passa para a pausa parada", () => {
    const p = startPomodoro(initialPomodoro(DUR), 0);
    const r = tickPomodoro(p, 25 * MIN + 500, DUR);
    expect(r.finished).toBe("focus");
    expect(r.state.mode).toBe("break");
    expect(r.state.running).toBe(false);
    expect(r.state.focusMsToday).toBe(25 * MIN);
    expect(remainingMs(r.state, 26 * MIN)).toBe(5 * MIN);
  });

  it("ao terminar a pausa, volta para o foco", () => {
    let p = tickPomodoro(startPomodoro(initialPomodoro(DUR), 0), 25 * MIN, DUR).state;
    p = startPomodoro(p, 30 * MIN);
    const r = tickPomodoro(p, 35 * MIN, DUR);
    expect(r.finished).toBe("break");
    expect(r.state.mode).toBe("focus");
  });

  it("não termina antes da hora", () => {
    const p = startPomodoro(initialPomodoro(DUR), 0);
    expect(tickPomodoro(p, 10 * MIN, DUR).finished).toBeNull();
  });

  it("reset volta ao início do modo atual, parado", () => {
    const p = resetPomodoro(startPomodoro(initialPomodoro(DUR), 0), DUR);
    expect(p.running).toBe(false);
    expect(remainingMs(p, 99 * MIN)).toBe(25 * MIN);
  });
});

describe("formatFocus", () => {
  it("mostra minutos, e horas a partir de 60 min", () => {
    expect(formatFocus(0)).toBe("0 min");
    expect(formatFocus(25 * MIN)).toBe("25 min");
    expect(formatFocus(65 * MIN)).toBe("1 h 05 min");
  });
});

describe("formatTimer", () => {
  it("mostra m:ss arredondando para cima", () => {
    expect(formatTimer(25 * MIN)).toBe("25:00");
    expect(formatTimer(59_001)).toBe("1:00");
    expect(formatTimer(0)).toBe("0:00");
  });
});
