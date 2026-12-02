import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./settings";

describe("calendário nas configurações", () => {
  it("começa desligado, sem endereço", () => {
    expect(DEFAULT_SETTINGS.calendar_ics_url).toBe("");
  });
});
