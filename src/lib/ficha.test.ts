import { describe, expect, it } from "vitest";
import { calcularFicha, diasLancamento, montarLancamentosColetivos } from "./ficha";
const l = (data: string, tipo: string, dias: number) => ({ id: data + tipo, data, tipo, periodo: "", dias, descricao: "", boletim_id: null });
describe("ficha", () => {
  it("entrada soma, saída debita férias e faltas acumulam em ordem de data", () => {
    const r = calcularFicha([l("2024-03-01", "F", 1), l("2024-01-01", "E", 20), l("2024-02-01", "S", 15), l("2024-04-01", "F", 2)]);
    expect(r.map((x) => x.saldo)).toEqual([20, 5, 5, 5]);
    expect(r.at(-1)?.acumFaltas).toBe(3);
  });
  it("falta sem dias contabiliza um dia", () => {
    expect(diasLancamento("F", "")).toBe(1);
    expect(calcularFicha([l("2026-11-14", "F", 0)])[0]?.acumFaltas).toBe(1);
  });
  it("preserva a quantidade informada e não cria dias para férias", () => {
    expect(diasLancamento("F", 3)).toBe(3);
    expect(diasLancamento("E", "")).toBe(0);
    expect(diasLancamento("S", 15)).toBe(15);
  });
});

describe("lançamento coletivo", () => {
  const funcionarios = [{ id: "a1", turma: "A" }, { id: "a2", turma: "A" }, { id: "b1", turma: "B" }];
  const registro = { data: "2026-12-28", tipo: "S", periodo: "28/12 a 30/12", dias: "3", descricao: "Férias coletivas" };
  it("lança para todos os funcionários com os mesmos campos da ficha", () => {
    const registros = montarLancamentosColetivos(funcionarios, "Todas", registro);
    expect(registros.map((r) => r.funcionario_id)).toEqual(["a1", "a2", "b1"]);
    expect(registros.every((r) => r.dias === 3 && r.periodo === registro.periodo && r.descricao === registro.descricao && r.data === registro.data)).toBe(true);
    expect(calcularFicha(registros.map((r) => ({ ...r, id: r.funcionario_id, boletim_id: null })))[0]?.saldo).toBe(-3);
  });
  it("seleciona todos e somente os funcionários da turma escolhida", () => {
    expect(montarLancamentosColetivos(funcionarios, "A", registro).map((r) => r.funcionario_id)).toEqual(["a1", "a2"]);
  });
  it("mantém a regra de falta sem dias na ficha de cada selecionado", () => {
    expect(montarLancamentosColetivos(funcionarios, "B", { ...registro, tipo: "F", dias: "" })).toEqual([{ ...registro, funcionario_id: "b1", tipo: "F", dias: 1 }]);
  });
  it("não lança sem data ou sem funcionários", () => {
    expect(() => montarLancamentosColetivos(funcionarios, "A", { ...registro, data: "" })).toThrow("Informe a data");
    expect(() => montarLancamentosColetivos(funcionarios, "D", registro)).toThrow("Nenhum funcionário");
  });
});
