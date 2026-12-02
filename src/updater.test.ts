import { describe, expect, it } from "vitest";
import { UPDATE_INTERVAL_MS, downloadPercent, isDueForCheck } from "./updater";

describe("isDueForCheck", () => {
  it("checa quando nunca checou", () => {
    expect(isDueForCheck(null, 1_000)).toBe(true);
  });

  it("não checa de novo antes de 6 horas e checa depois", () => {
    const last = 1_000_000;
    expect(isDueForCheck(last, last + UPDATE_INTERVAL_MS - 1)).toBe(false);
    expect(isDueForCheck(last, last + UPDATE_INTERVAL_MS)).toBe(true);
  });
});

describe("downloadPercent", () => {
  it("calcula a porcentagem e limita a 100", () => {
    expect(downloadPercent(50, 200)).toBe(25);
    expect(downloadPercent(300, 200)).toBe(100);
  });

  it("sem tamanho total conhecido devolve null", () => {
    expect(downloadPercent(10, null)).toBeNull();
    expect(downloadPercent(10, 0)).toBeNull();
  });
});
