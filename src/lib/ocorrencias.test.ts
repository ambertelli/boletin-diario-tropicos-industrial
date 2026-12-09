import { describe, expect, it } from "vitest";
import { dataOcorrencia, dataParaBR, identificarFuncionario, novaOcorrencia } from "./ocorrencias";

describe("ocorrências do boletim", () => {
  it("preenche uma linha nova com a data do próprio boletim", () => {
    expect(novaOcorrencia("2026-12-08").data).toBe("2026-12-08");
    expect(novaOcorrencia("2026-12-09").data).toBe("2026-12-09");
  });
  it("permite substituir a data preenchida por uma outra data", () => {
    const ocorrencia = { ...novaOcorrencia("2026-12-09"), data: "08/12/2026" };
    expect(dataOcorrencia(ocorrencia.data, "2026-12-09")).toBe("2026-12-08");
  });
  it("aceita datas brasileiras com ano completo", () => {
    expect(dataOcorrencia("14/11/2026", "2026-11-15")).toBe("2026-11-14");
  });
  it("aceita datas brasileiras com ano abreviado", () => {
    expect(dataOcorrencia("14/11/26", "2026-11-15")).toBe("2026-11-14");
  });
  it("usa a data do boletim quando a data da ocorrência está vazia", () => {
    expect(dataOcorrencia("", "2026-11-14")).toBe("2026-11-14");
  });
  it("aceita ISO e rejeita dias inexistentes", () => {
    expect(dataOcorrencia("2026-11-14", "2026-11-15")).toBe("2026-11-14");
    expect(dataOcorrencia("31/02/26", "2026-11-15")).toBeNull();
  });
  it("mostra a data ISO como dia/mês/ano", () => {
    expect(dataParaBR("2026-12-02")).toBe("02/12/2026");
  });
  it("mantém data já escrita em dia/mês/ano ou vazia", () => {
    expect(dataParaBR("02/12/2026")).toBe("02/12/2026");
    expect(dataParaBR("")).toBe("");
  });
  it("reconhece nome com acento e espaços, inclusive de outra turma", () => {
    expect(identificarFuncionario(" Fábio  Junior Maceno ", [{ id: "fabio", nome: "Fabio Junior Maceno", turma: "A" }])?.id).toBe("fabio");
  });
  it("não escolhe arbitrariamente entre nomes iguais", () => {
    expect(identificarFuncionario("Fabio", [{id: "1", nome: "Fabio"}, {id: "2", nome: "Fábio"}])).toBeUndefined();
  });
});