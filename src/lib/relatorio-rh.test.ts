import { describe, it, expect } from "vitest";
import { noCiclo, cicloQueFechou } from "./relatorio-rh";

describe("relatório RH 06h-06h", () => {
  it("inclui 06-12 do dia e 00-06 do dia seguinte", () => {
    expect(noCiclo({ data: "2026-11-18", horario: "06:00 as 12:00" }, "2026-11-18")).toBe(true);
    expect(noCiclo({ data: "2026-11-19", horario: "00:00 as 06:00" }, "2026-11-18")).toBe(true);
  });
  it("exclui 00-06 do próprio dia", () => {
    expect(noCiclo({ data: "2026-11-18", horario: "00:00 as 06:00" }, "2026-11-18")).toBe(false);
  });
  it("às 06h05 de 19/11 (SP) envia o ciclo de 18/11", () => {
    expect(cicloQueFechou(new Date("2026-11-19T09:05:00Z"))).toBe("2026-11-18");
  });
  it("o ciclo de 15/12 termina com o último turno antigo de 16/12", () => {
    expect(noCiclo({ data: "2026-12-16", horario: "00:00 as 06:00" }, "2026-12-15")).toBe(true);
    expect(noCiclo({ data: "2026-12-16", horario: "06:00 as 14:00" }, "2026-12-15")).toBe(false);
  });
  it("o ciclo de 16/12 reúne os três turnos novos até 06h de 17/12", () => {
    expect(noCiclo({ data: "2026-12-16", horario: "06:00 as 14:00" }, "2026-12-16")).toBe(true);
    expect(noCiclo({ data: "2026-12-16", horario: "14:00 as 22:00" }, "2026-12-16")).toBe(true);
    expect(noCiclo({ data: "2026-12-16", horario: "22:00 as 06:00" }, "2026-12-16")).toBe(true);
    expect(noCiclo({ data: "2026-12-17", horario: "06:00 as 14:00" }, "2026-12-16")).toBe(false);
  });
});
