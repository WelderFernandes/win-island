import { describe, expect, it } from "vitest";
import {
  CLOSED_MEDIA,
  COMPACT_IDLE,
  COMPACT_MEDIA,
  LYRICS_REST,
  LYRIC_MIN_W,
  CX,
  MINI,
  OPEN,
  hotRect,
  lyricRestWidth,
  mediaMode,
  nextStage,
  notchPath,
  restShowsContent,
  restSize,
  sizeAt,
  stageSize,
} from "./notch";

/** Extrai os comandos do path para conferir pontos sem depender da formatação. */
const nums = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

describe("sizeAt", () => {
  it("vai do tamanho fechado (q=0) ao aberto (q=1)", () => {
    expect(sizeAt(0, CLOSED_MEDIA)).toEqual(CLOSED_MEDIA);
    expect(sizeAt(1, CLOSED_MEDIA)).toEqual(OPEN);
    expect(sizeAt(1, MINI)).toEqual(OPEN);
  });

  it("acompanha o overshoot da mola além de 1", () => {
    const s = sizeAt(1.05, CLOSED_MEDIA);
    expect(s.w).toBeGreaterThan(OPEN.w);
    expect(s.h).toBeGreaterThan(OPEN.h);
  });

  it("nunca fica mais baixo que 30 px, nem no undershoot", () => {
    expect(sizeAt(-0.1, CLOSED_MEDIA).h).toBe(30);
  });

  it("o entalhe mínimo mantém a própria altura no undershoot", () => {
    expect(sizeAt(0, MINI)).toEqual(MINI);
    expect(sizeAt(-0.1, MINI).h).toBe(MINI.h);
  });
});

describe("notchPath", () => {
  it("fica centralizado em CX e começa no topo, com a orelha para fora", () => {
    const g = notchPath(300, 34);
    expect(g.x0).toBe(CX - 150);
    expect(g.x1).toBe(CX + 150);
    const [mx, my] = nums(g.d);
    expect(my).toBe(0);
    expect(mx).toBeLessThan(g.x0); // a orelha esquerda passa da borda do notch
    expect(g.d.endsWith("Z")).toBe(true);
  });

  it("toca a base exatamente na altura h", () => {
    const g = notchPath(OPEN.w, OPEN.h);
    expect(g.d).toContain(` ${OPEN.h.toFixed(2)}H`);
    expect(Math.max(...nums(g.d))).toBeLessThanOrEqual(CX + OPEN.w / 2 + 22); // nada passa da orelha direita
  });

  it("limita o raio a metade da altura em notches baixos", () => {
    // h=30 → raio pedido 14, mas nunca maior que h/2 = 15; com h=20, o limite vira 10
    const g = notchPath(150, 20);
    expect(g.d).toContain("A10.00 10.00 0 0 1");
  });

  it("raio e orelha crescem com a altura", () => {
    const small = notchPath(300, 34).d;
    const big = notchPath(520, 172).d;
    expect(small).toContain("A14.65 14.65 0 0 1"); // t=(34-30)/110 → r=14+18t
    expect(big).toContain("A32.00 32.00 0 0 1"); // t=1 → r=32
    expect(big).toContain("A22.00 22.00 0 0 0"); // orelha máxima = 22
  });
});

describe("CLOSED_MEDIA", () => {
  // Fechado com mídia mostra só capa + equalizador (o título fica para o hover).
  it("é compacto: no máximo 160 px de largura", () => {
    expect(CLOSED_MEDIA.w).toBeLessThanOrEqual(160);
  });

  it("ainda cabe o equalizador ao lado da capa", () => {
    const pillWidth = CLOSED_MEDIA.w - 44; // mesma conta do draw() em App.tsx
    const eqWidth = 5 * 3 + 4 * 2.5; // 5 barras de 3 px com gap de 2.5 px
    expect(pillWidth).toBeGreaterThanOrEqual(eqWidth);
  });
});

describe("nextStage (descanso → compacto no hover → expandido no clique)", () => {
  it("hover leva do descanso ao compacto", () => {
    expect(nextStage("rest", "enter")).toBe("compact");
  });

  it("hover não rebaixa quem já está expandido", () => {
    expect(nextStage("expanded", "enter")).toBe("expanded");
    expect(nextStage("compact", "enter")).toBe("compact");
  });

  it("clique expande a partir do compacto ou do descanso", () => {
    expect(nextStage("compact", "click")).toBe("expanded");
    expect(nextStage("rest", "click")).toBe("expanded");
    expect(nextStage("expanded", "click")).toBe("expanded");
  });

  it("sair com o mouse volta do compacto ao descanso", () => {
    expect(nextStage("compact", "leave")).toBe("rest");
    expect(nextStage("rest", "leave")).toBe("rest");
  });

  it("o expandido não fecha sozinho quando o mouse sai", () => {
    expect(nextStage("expanded", "leave")).toBe("expanded");
  });

  it("o botão de fechar leva qualquer estágio ao descanso", () => {
    expect(nextStage("expanded", "close")).toBe("rest");
    expect(nextStage("compact", "close")).toBe("rest");
    expect(nextStage("rest", "close")).toBe("rest");
  });
});

describe("mediaMode", () => {
  it("distingue tocando, pausado e sem mídia", () => {
    expect(mediaMode(true, true)).toBe("playing");
    expect(mediaMode(true, false)).toBe("paused");
    expect(mediaMode(false, false)).toBe("idle");
    expect(mediaMode(false, true)).toBe("idle");
  });

  it("só mostra capa e equalizador no descanso quando está tocando", () => {
    expect(restShowsContent("playing")).toBe(true);
    expect(restShowsContent("paused")).toBe(false);
    expect(restShowsContent("idle")).toBe(false);
  });
});

describe("MINI (entalhe de quando nada toca)", () => {
  it("é bem menor que o descanso com mídia tocando", () => {
    expect(MINI.w).toBeLessThan(CLOSED_MEDIA.w);
    expect(MINI.h).toBeLessThanOrEqual(8);
  });
});

describe("stageSize", () => {
  it("cresce do descanso ao compacto e ao expandido em qualquer modo", () => {
    for (const mode of ["playing", "paused", "idle"] as const) {
      const rest = stageSize("rest", mode);
      const compact = stageSize("compact", mode);
      const open = stageSize("expanded", mode);
      expect(compact.w).toBeGreaterThan(rest.w);
      expect(compact.h).toBeGreaterThan(rest.h - 0.001);
      expect(open.w).toBeGreaterThan(compact.w);
      expect(open.h).toBeGreaterThan(compact.h);
    }
  });

  it("recolhe para o entalhe mínimo quando pausado ou sem mídia", () => {
    expect(stageSize("rest", "playing")).toEqual(CLOSED_MEDIA);
    expect(stageSize("rest", "paused")).toEqual(MINI);
    expect(stageSize("rest", "idle")).toEqual(MINI);
  });

  it("o compacto mostra a faixa sempre que há mídia, mesmo pausada", () => {
    expect(stageSize("compact", "playing")).toEqual(COMPACT_MEDIA);
    expect(stageSize("compact", "paused")).toEqual(COMPACT_MEDIA);
    expect(stageSize("compact", "idle")).toEqual(COMPACT_IDLE);
    expect(stageSize("expanded", "idle")).toEqual(OPEN);
  });
});

describe("hotRect", () => {
  it("cobre o notch fechado com folga", () => {
    const r = hotRect(false, CLOSED_MEDIA);
    expect(r.x).toBe(CX - CLOSED_MEDIA.w / 2 - 10);
    expect(r.w).toBe(CLOSED_MEDIA.w + 20);
    expect(r.y).toBe(0);
    expect(r.h).toBeGreaterThan(CLOSED_MEDIA.h);
  });

  it("cresce para o painel aberto, para o cursor não sair ao mover dentro dele", () => {
    const closed = hotRect(false, CLOSED_MEDIA);
    const open = hotRect(true, CLOSED_MEDIA);
    expect(open.w).toBeGreaterThan(OPEN.w);
    expect(open.h).toBeGreaterThan(OPEN.h);
    expect(open.x).toBeLessThan(closed.x);
  });
});

describe("hotRect do entalhe", () => {
  it("dá uma área de hover maior que o próprio entalhe", () => {
    const r = hotRect(false, MINI);
    expect(r.w).toBeGreaterThan(MINI.w);
    expect(r.h).toBeGreaterThan(MINI.h);
    expect(r.y).toBe(0);
  });
});

describe("descanso com a letra no notch", () => {
  it("alarga o descanso quando há um texto para mostrar (letra ou aviso)", () => {
    expect(restSize("playing", 240)).toEqual({ w: 240, h: LYRICS_REST.h });
    expect(restSize("playing", null)).toEqual(CLOSED_MEDIA);
  });

  it("avisos alargam até o entalhe de quando nada toca", () => {
    expect(restSize("paused", 240)).toEqual({ w: 240, h: LYRICS_REST.h });
    expect(restSize("idle", 240)).toEqual({ w: 240, h: LYRICS_REST.h });
    expect(restSize("idle", null)).toEqual(MINI);
  });

  it("a largura acompanha o texto da linha, com espaço para capa e equalizador", () => {
    const curta = lyricRestWidth(100);
    const longa = lyricRestWidth(300);
    expect(longa - curta).toBe(200);
    expect(curta).toBeGreaterThan(100 + 25); // texto + equalizador, no mínimo
  });

  it("não fica menor que o mínimo nem maior que o player aberto", () => {
    expect(lyricRestWidth(0)).toBe(LYRIC_MIN_W);
    expect(lyricRestWidth(5000)).toBe(OPEN.w);
  });

  it("stageSize usa a largura da letra e a área de hover acompanha", () => {
    expect(stageSize("rest", "playing", 260)).toEqual({ w: 260, h: LYRICS_REST.h });
    expect(stageSize("compact", "playing", 260)).toEqual(COMPACT_MEDIA);
    expect(hotRect(false, stageSize("rest", "playing", 260)).w).toBeGreaterThan(260);
  });
});
