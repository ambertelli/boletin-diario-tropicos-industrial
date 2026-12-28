export type Lancamento = { id: string; data: string; tipo: string; periodo: string; dias: number; descricao: string; boletim_id: string | null };
export type LinhaFicha = Lancamento & { saldo: number; faltas: number; acumFaltas: number };

/** E = entrada (crédito de férias), S = saída (férias gozadas), F = falta, O = outra ocorrência. */
export const TIPOS_LANC = [["E", "E – Entrada férias"], ["S", "S – Saída férias"], ["F", "Falta"], ["O", "Outra ocorrência"]] as const;

export function diasLancamento(tipo: string, valor: string | number) {
  const dias = Number(valor) || 0;
  return tipo === "F" && dias <= 0 ? 1 : dias;
}

export function montarLancamentosColetivos(
  funcionarios: { id: string; turma: string }[],
  turma: string,
  lancamento: { data: string; tipo: string; periodo: string; dias: string; descricao: string },
) {
  if (!lancamento.data) throw new Error("Informe a data");
  if (!TIPOS_LANC.some(([tipo]) => tipo === lancamento.tipo)) throw new Error("Selecione o tipo");
  if (lancamento.dias && !Number.isFinite(Number(lancamento.dias))) throw new Error("Informe uma quantidade de dias válida");
  const ids = [...new Set(funcionarios.filter((f) => turma === "Todas" || f.turma === turma).map((f) => f.id))];
  if (!ids.length) throw new Error("Nenhum funcionário selecionado");
  return ids.map((funcionario_id) => ({ funcionario_id, ...lancamento, dias: diasLancamento(lancamento.tipo, lancamento.dias) }));
}

export function calcularFicha(lancs: Lancamento[]): LinhaFicha[] {
  const ord = [...lancs].sort((a, b) => a.data.localeCompare(b.data));
  let saldo = 0, acum = 0;
  return ord.map((l) => {
    const d = diasLancamento(l.tipo, l.dias);
    if (l.tipo === "E") saldo += d;
    if (l.tipo === "S") saldo -= d;
    const faltas = l.tipo === "F" ? d : 0;
    acum += faltas;
    return { ...l, saldo, faltas, acumFaltas: acum };
  });
}
