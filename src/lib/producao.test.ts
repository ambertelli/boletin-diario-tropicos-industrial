import { describe, it, expect } from "vitest";
import { calcularSaldos, fmtSaldo, totalBoletim, type LinhaProducao } from "./producao";
import { corSaldo } from "@/components/ProgressoStatus";

const l = (secao: LinhaProducao["secao"], marca: string, formato: string, metros: string, quantidade: number): LinhaProducao => ({ secao, marca, formato, metros, quantidade });

describe("débito da programação", () => {
  it("programado 2.000, lançado 432 → saldo 1.568", () => {
    const { itens } = calcularSaldos(
      [{ id: "1", marca: "Fofopel", formato: "16/4", metros: "30m", quantidade: 2000 }],
      [l("emb1", "Fofopel", "16/4", "30m", 432)],
    );
    expect(itens[0]!.saldo).toBe(1568);
  });
  it("soma lançamentos de turmas diferentes no mesmo dia", () => {
    const { itens } = calcularSaldos(
      [{ id: "1", marca: "Fofopel", formato: "16/4", metros: "30m", quantidade: 2000 }],
      [l("emb1", "Fofopel", "16/4", "30m", 432), l("emb1", " fofopel ", "16/4", "30M", 500)],
    );
    expect(itens[0]!.produzido).toBe(932);
  });
  it("produção sem programação fica fora", () => {
    const { fora } = calcularSaldos([], [l("emb4", "Trópico's", "4/16", "30m", 672)]);
    expect(fora[0]!.quantidade).toBe(672);
  });
});

describe("total do boletim", () => {
  it("soma as 8 linhas (1.357 + rolão 324 + guardanapo 27 = 1.708), sem segunda escolha", () => {
    expect(
      totalBoletim([
        l("segunda", "Higiênico", "", "30M", 50),
        l("emb1", "Trópico's F Dupla", "16/4", "30m", 157),
        l("emb1", "Fofopel", "16/4", "30m", 432),
        l("emb3", "Fofopel", "8/8", "30m", 96),
        l("emb4", "Trópico's", "4/16", "30m", 672),
        l("rolao", "Trópico's", "", "200m", 324),
        l("guardanapo", "Trópico's", "29,5X29,5X50", "", 27),
      ]),
    ).toBe(1708);
  });
});

import { itemEspelhoParaProgramacao } from "./espelho";
describe("espelho da Programação Diária", () => {
  it("100 fardos programados − 30 lançados = saldo 70", () => {
    const p = itemEspelhoParaProgramacao({ id: "x", embaladeira: 1, prioridade: 1, produto: "Fofopel", formato: "16/4", metragem: 30, fardos: 100 });
    const { itens } = calcularSaldos([p], [l("emb1", "Fofopel", "16/4", "30m", 30)]);
    expect(itens[0]!.saldo).toBe(70);
  });
});

import { ordenarPorPrioridade } from "./espelho";
describe("prioridade de fabricação", () => {
  it("ordena 1, 2 e deixa sem prioridade no fim", () => {
    const base = { formato: "", metros: "", quantidade: 1 };
    const r = ordenarPorPrioridade([
      { id: "a", marca: "A", prioridadeFabricacao: null, ...base },
      { id: "b", marca: "B", prioridadeFabricacao: 2, ...base },
      { id: "c", marca: "C", prioridadeFabricacao: 1, ...base },
    ]);
    expect(r.map((i) => i.id)).toEqual(["c", "b", "a"]);
  });
});

import { cicloAtual, horaInicioCiclo, dataCiclo, horarioAtual, horariosDoPainel, horariosEdicao, horariosParaData, pertenceAoCiclo } from "./producao";
describe("ciclo atual 14h às 14h", () => {
  it("antes das 14h mostra a programação anterior, inclusive depois do meio-dia", () => {
    expect(cicloAtual("2026-12-17", new Date(2026, 11, 17, 13, 59))).toBe("2026-12-16");
  });
  it("às 14h abre a programação do próprio dia", () => {
    expect(cicloAtual("2026-12-17", new Date(2026, 11, 17, 14, 0))).toBe("2026-12-17");
  });
  it("preserva o fechamento antigo às 12h e consultas a outras datas", () => {
    expect(horaInicioCiclo("2026-12-15")).toBe(12);
    expect(horaInicioCiclo("2026-12-16")).toBe(14);
    expect(cicloAtual("2026-12-15", new Date(2026, 11, 15, 12, 0))).toBe("2026-12-15");
    expect(cicloAtual("2026-12-10", new Date(2026, 11, 17, 8, 0))).toBe("2026-12-10");
  });
});
describe("ciclo de produção 12h às 12h", () => {
  it("turnos 00h e 06h do dia 10/11 debitam a programação de 09/11", () => {
    expect(dataCiclo("2026-11-10", "00:00 as 06:00")).toBe("2026-11-09");
    expect(dataCiclo("2026-11-10", "06:00 as 12:00")).toBe("2026-11-09");
  });
  it("turnos 12h e 18h ficam na programação do próprio dia", () => {
    expect(dataCiclo("2026-11-09", "12:00 as 18:00")).toBe("2026-11-09");
    expect(dataCiclo("2026-11-09", "18:00 as 24:00")).toBe("2026-11-09");
  });
  it("vira o mês corretamente", () => {
    expect(dataCiclo("2026-12-01", "00:00 as 06:00")).toBe("2026-11-30");
  });
  it("00h do dia 09/11 não pertence ao ciclo de 09/11", () => {
    expect(pertenceAoCiclo({ data: "2026-11-09", horario: "00:00 as 06:00" }, "2026-11-09")).toBe(false);
  });
});

describe("escala de 8 horas a partir de 16/12/2026 às 06h", () => {
  it("mantém os quatro turnos antigos até 15/12", () => {
    expect(horariosParaData("2026-12-15")).toEqual([
      "00:00 as 06:00", "06:00 as 12:00", "12:00 as 18:00", "18:00 as 24:00",
    ]);
  });
  it("no dia 16/12 preserva o 00h–06h antigo e oferece os três turnos novos", () => {
    expect(horariosParaData("2026-12-16")).toEqual([
      "00:00 as 06:00", "06:00 as 14:00", "14:00 as 22:00", "22:00 as 06:00",
    ]);
  });
  it("a partir de 17/12 oferece somente os três turnos de 8 horas", () => {
    expect(horariosParaData("2026-12-17")).toEqual([
      "06:00 as 14:00", "14:00 as 22:00", "22:00 as 06:00",
    ]);
    expect(horariosDoPainel("2026-12-17")).toEqual(horariosParaData("2026-12-17"));
  });
  it("06h–14h debita o dia anterior; 14h–22h e 22h–06h debitam o próprio dia", () => {
    expect(dataCiclo("2026-12-16", "06:00 as 14:00")).toBe("2026-12-15");
    expect(dataCiclo("2026-12-16", "14:00 as 22:00")).toBe("2026-12-16");
    expect(dataCiclo("2026-12-16", "22:00 as 06:00")).toBe("2026-12-16");
    expect(dataCiclo("2026-12-17", "06:00 as 14:00")).toBe("2026-12-16");
  });
  it("sugere o turno correto inclusive na virada das 06h de 16/12", () => {
    expect(horarioAtual("2026-12-16", new Date(2026, 11, 16, 5, 59))).toBe("00:00 as 06:00");
    expect(horarioAtual("2026-12-16", new Date(2026, 11, 16, 6, 0))).toBe("06:00 as 14:00");
    expect(horarioAtual("2026-12-16", new Date(2026, 11, 16, 14, 0))).toBe("14:00 as 22:00");
    expect(horarioAtual("2026-12-16", new Date(2026, 11, 16, 22, 0))).toBe("22:00 as 06:00");
    expect(horarioAtual("2026-12-17", new Date(2026, 11, 17, 2, 0))).toBe("22:00 as 06:00");
  });
  it("não esconde o horário original ao editar um boletim antigo", () => {
    expect(horariosEdicao("2026-12-10", "18:00 as 24:00")).toContain("18:00 as 24:00");
  });
});

import { lerObservacoes } from "./espelho";
describe("observações da programação anterior", () => {
  it("lê lista em texto e ignora linhas vazias", () => {
    expect(lerObservacoes('[{"marca":"FOFOPEL 16/4","obs":"faltou 20"},{"marca":"","obs":""}]')).toEqual([{ marca: "FOFOPEL 16/4", obs: "faltou 20" }]);
  });
});

import { novoBoletimInicial, sugerirNovoBoletim } from "./producao";
describe("abertura de um boletim novo", () => {
  it("entre 00h e 06h sugere ontem para o turno 22h–06h e debita o ciclo correto", () => {
    for (const [h, m] of [[0, 0], [1, 33], [5, 59]] as const) {
      const inicial = sugerirNovoBoletim({}, new Date(2026, 11, 28, h, m));
      expect(inicial.data).toBe("2026-12-27");
      expect(inicial.horario).toBe("22:00 as 06:00");
      expect(dataCiclo(inicial.data, inicial.horario)).toBe("2026-12-27");
    }
  });
  it("às 06h e nos demais horários mantém hoje", () => {
    for (const h of [6, 14, 22, 23]) {
      const inicial = sugerirNovoBoletim({}, new Date(2026, 11, 28, h));
      expect(inicial.data).toBe("2026-12-28");
      expect(inicial.horario).toBe(horarioAtual("2026-12-28", new Date(2026, 11, 28, h)));
    }
  });
  it("preserva datas e horários escolhidos no painel, sem recuar duas vezes", () => {
    const agora = new Date(2026, 11, 28, 2);
    expect(sugerirNovoBoletim({ data: "2026-12-27", horario: "22:00 as 06:00" }, agora).data).toBe("2026-12-27");
    expect(sugerirNovoBoletim({ data: "2026-12-28", horario: "22:00 as 06:00" }, agora).data).toBe("2026-12-28");
    expect(sugerirNovoBoletim({ horario: "06:00 as 14:00" }, agora).data).toBe("2026-12-28");
  });
  it("preserva a madrugada da escala antiga e sua transição", () => {
    for (const dia of [15, 16]) {
      const inicial = sugerirNovoBoletim({}, new Date(2026, 11, dia, 2));
      expect(inicial.data).toBe(`2026-12-${dia}`);
      expect(inicial.horario).toBe("00:00 as 06:00");
    }
  });
  it("recua corretamente na virada do mês e do ano", () => {
    expect(sugerirNovoBoletim({}, new Date(2027, 0, 1, 2)).data).toBe("2026-12-31");
    expect(sugerirNovoBoletim({}, new Date(2027, 1, 1, 2)).data).toBe("2027-01-31");
  });
  it("abre com a turma em branco, sem escolher A", () => {
    const inicial = novoBoletimInicial("2026-11-27", "06:00 as 12:00");
    expect(inicial.turma).toBe("");
    expect(inicial.data).toBe("2026-11-27");
    expect(inicial.horario).toBe("06:00 as 12:00");
  });
});

describe("saldo do boletim segue a regra da programação", () => {
  it("produção cumprida mostra +N em verde", () => {
    const { itens } = calcularSaldos(
      [{ id: "1", marca: "Trópico's", formato: "12/16", metros: "30m", quantidade: 600 }],
      [l("emb4", "Trópico's", "12/16", "30m", 669)],
    );
    expect(fmtSaldo(itens[0]!.saldo)).toBe("+69");
    expect(corSaldo(itens[0]!.saldo)).toBe("text-success");
  });
  it("produção ainda não cumprida mostra o número sem + em vermelho", () => {
    const { itens } = calcularSaldos(
      [{ id: "2", marca: "Neve Fofopel", formato: "12/16", metros: "30m", quantidade: 1300 }],
      [l("emb4", "Neve Fofopel", "12/16", "30m", 976)],
    );
    expect(fmtSaldo(itens[0]!.saldo)).toBe("324");
    expect(corSaldo(itens[0]!.saldo)).toBe("text-destructive");
  });
});
