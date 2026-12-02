import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NotchCompact } from "./NotchCompact";
import { NotchExpandedHeader } from "./NotchExpandedHeader";

const now = new Date(2026, 11, 2, 9, 5);
const noRef = { current: null };

function compactProps(overrides: Partial<ComponentProps<typeof NotchCompact>> = {}): ComponentProps<typeof NotchCompact> {
  return {
    title: "Faixa de exemplo",
    showClock: true,
    now,
    notchWide: false,
    notchText: "♪",
    lyricKey: 0,
    hasMedia: true,
    isPlaying: true,
    cover: <img src="data:," alt="" />,
    onCoverClick: () => {},
    heroRef: noRef,
    titleRef: noRef,
    lyricRef: noRef,
    ...overrides,
  };
}

describe("NotchCompact", () => {
  it("renderiza título, relógio, capa e equalizador quando há mídia", () => {
    const html = renderToStaticMarkup(<NotchCompact {...compactProps()} />);
    expect(html).toContain('class="pill"');
    expect(html).toContain('class="pill-title">Faixa de exemplo</span>');
    expect(html).toContain('class="pill-time">09:05</span>');
    expect(html).toContain('class="hero"');
    expect(html).toContain('title="Abrir o player"');
    expect(html).toContain('class="eq"');
    expect(html).not.toContain("pill-lyric");
  });

  it("omite relógio e equalizador quando desligados ou sem mídia", () => {
    const html = renderToStaticMarkup(
      <NotchCompact {...compactProps({ showClock: false, hasMedia: false, title: "Nenhuma mídia" })} />,
    );
    expect(html).toContain('class="pill-title">Nenhuma mídia</span>');
    expect(html).not.toContain("pill-time");
    expect(html).not.toContain('class="eq"');
  });

  it("mostra a linha de letra quando o notch está largo", () => {
    const html = renderToStaticMarkup(
      <NotchCompact {...compactProps({ notchWide: true, notchText: "Uma linha de letra" })} />,
    );
    expect(html).toContain('class="pill-lyric"');
    expect(html).toContain('class="pill-lyric-line">Uma linha de letra</span>');
  });
});

describe("NotchExpandedHeader", () => {
  it("renderiza a barra superior com configurações e fechar", () => {
    const html = renderToStaticMarkup(
      <NotchExpandedHeader onOpenSettings={() => {}} onClose={() => {}} />,
    );
    expect(html).toContain('class="lay topbar"');
    expect(html).toContain('aria-label="Configurações"');
    expect(html).toContain('aria-label="Fechar"');
  });
});
