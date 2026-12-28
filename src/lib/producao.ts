export const TURMAS = ["A", "B", "C", "D"] as const;
export const HORARIOS = ["00:00 as 06:00", "06:00 as 12:00", "12:00 as 18:00", "18:00 as 24:00"] as const;
export const HORARIOS_8H = ["06:00 as 14:00", "14:00 as 22:00", "22:00 as 06:00"] as const;
export const INICIO_ESCALA_8H = "2026-12-16";

/** Horários que podem começar na data escolhida; 16/12 ainda tem o 00h–06h da escala antiga. */
export function horariosParaData(data: string): string[] {
  if (data < INICIO_ESCALA_8H) return [...HORARIOS];
  if (data === INICIO_ESCALA_8H) return [HORARIOS[0], ...HORARIOS_8H];
  return [...HORARIOS_8H];
}

/** Ordem dos cartões do painel, começando às 06h, sem folga fixa. */
export function horariosDoPainel(data: string): string[] {
  if (data < INICIO_ESCALA_8H) return [HORARIOS[1], HORARIOS[2], HORARIOS[3], HORARIOS[0]];
  if (data === INICIO_ESCALA_8H) return [...HORARIOS_8H, HORARIOS[0]];
  return [...HORARIOS_8H];
}

/** Mantém disponível o horário gravado ao abrir qualquer boletim antigo. */
export function horariosEdicao(data: string, horario: string): string[] {
  const lista = horariosParaData(data);
  return lista.includes(horario) ? lista : [horario, ...lista];
}

/** Sugere o turno que está acontecendo, respeitando a escala da data escolhida. */
export function horarioAtual(data: string, agora = new Date()): string {
  const lista = horariosParaData(data);
  const h = agora.getHours();
  let preferido: string;
  if (data < INICIO_ESCALA_8H || (data === INICIO_ESCALA_8H && h < 6)) {
    preferido = HORARIOS[Math.floor(h / 6)] ?? HORARIOS[0];
  } else if (h >= 6 && h < 14) preferido = HORARIOS_8H[0];
  else if (h >= 14 && h < 22) preferido = HORARIOS_8H[1];
  else preferido = HORARIOS_8H[2];
  return lista.includes(preferido) ? preferido : (lista[0] ?? HORARIOS[0]);
}

export type Secao =
  | "emb1" | "emb2" | "emb3" | "emb4" | "emb5"
  | "segunda" | "guardanapo" | "rolao" | "interfolha";

export const SECOES: { id: Secao; titulo: string; medida: string; marca: boolean; formato: boolean; total: boolean }[] = [
  { id: "emb1", titulo: "Embaladeira Nº 1 - 4 Rolos", medida: "Metros", marca: true, formato: true, total: true },
  { id: "emb2", titulo: "Embaladeira Nº 2 - 12/16 Rolos", medida: "Metros", marca: true, formato: true, total: true },
  { id: "emb3", titulo: "Embaladeira Nº 3 - 8 Rolos", medida: "Metros", marca: true, formato: true, total: true },
  { id: "emb4", titulo: "Embaladeira Nº 4 - 12/16 Rolos", medida: "Metros", marca: true, formato: true, total: true },
  { id: "emb5", titulo: "Embaladeira Nº 5 - Toalha 2 Rolos", medida: "Folhas", marca: true, formato: true, total: true },
  { id: "guardanapo", titulo: "Linha 6 - Guardanapo", medida: "", marca: true, formato: true, total: true },
  { id: "rolao", titulo: "Linha 7 - Rolão", medida: "Metros", marca: true, formato: false, total: true },
  { id: "interfolha", titulo: "Linha 8 - Interfolha", medida: "", marca: true, formato: true, total: true },
  { id: "segunda", titulo: "Produção de Segunda Escolha", medida: "Metros", marca: true, formato: true, total: false },
];

export const SEGUNDA_PRODUTOS = ["Toalha de Mão", "Toalha de Cozinha", "Higiênico", "Folha Dupla"];
export const SEGUNDA_METRAGENS = ["20M", "30M", "60M", "150M", "200M", "300M"];

export type LinhaProducao = { secao: Secao; marca: string; formato: string; metros: string; quantidade: number };
export type Parada = { maquina: string; numero: string; inicio: string; fim: string; descricao: string };
export type Ocorrencia = { data: string; nome: string; turno: string; ocorrencia: string; dias?: string; funcionario_id?: string | undefined };
export type Acidente = Partial<Record<"nome" | "funcao" | "local" | "parte" | "agente" | "testemunha" | "providencias" | "descricao", string>>;

export type ItemProgramacao = { id: string; marca: string; formato: string; metros: string; quantidade: number; prioridadeFabricacao?: number | null };

/** Conteúdo inicial de um boletim novo: a turma fica em branco para o líder escolher. */
export function novoBoletimInicial(data: string, horario: string) {
  return {
    data, turma: "", horario, lider: "",
    producao: [] as LinhaProducao[],
    paradas: [] as Parada[],
    ocorrencias: [] as Ocorrencia[],
    acidente: {} as Acidente,
    observacoes: "",
  };
}

/** Na madrugada, o turno de 8h começou ontem; escolhas explícitas mantêm a data informada. */
export function sugerirNovoBoletim(escolha: { data?: string | undefined; horario?: string | undefined } = {}, agora = new Date()) {
  const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  const data = escolha.data ?? hoje;
  const horario = escolha.horario ?? horarioAtual(data, agora);
  const madrugada = !escolha.data && agora.getHours() < 6 && horario === HORARIOS_8H[2] && hoje > INICIO_ESCALA_8H;
  return novoBoletimInicial(madrugada ? somarDias(data, -1) : data, horario);
}

const norm = (s: string) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
export const chave = (marca: string, formato: string, metros: string) =>
  `${norm(marca)}|${norm(formato)}|${norm(metros)}`;

/** Soma das linhas que entram no TOTAL do boletim (embaladeiras). */
export function totalBoletim(linhas: LinhaProducao[]): number {
  const contam = new Set(SECOES.filter((s) => s.total).map((s) => s.id));
  return linhas.filter((l) => contam.has(l.secao)).reduce((a, l) => a + (Number(l.quantidade) || 0), 0);
}

export type Saldo = ItemProgramacao & { produzido: number; saldo: number };

/** Debita da programação do dia toda produção com mesma marca+formato+metros. */
export function calcularSaldos(programacao: ItemProgramacao[], linhas: LinhaProducao[]) {
  const produzido = new Map<string, number>();
  for (const l of linhas) {
    if (!l.marca && !l.formato) continue;
    const k = chave(l.marca, l.formato, l.metros);
    produzido.set(k, (produzido.get(k) ?? 0) + (Number(l.quantidade) || 0));
  }
  const usadas = new Set<string>();
  const itens: Saldo[] = programacao.map((p) => {
    const k = chave(p.marca, p.formato, p.metros);
    const prod = usadas.has(k) ? 0 : produzido.get(k) ?? 0;
    usadas.add(k);
    return { ...p, produzido: prod, saldo: p.quantidade - prod };
  });
  const fora: { marca: string; formato: string; metros: string; quantidade: number }[] = [];
  for (const l of linhas) {
    const k = chave(l.marca, l.formato, l.metros);
    if ((!l.marca && !l.formato) || usadas.has(k)) continue;
    const f = fora.find((x) => chave(x.marca, x.formato, x.metros) === k);
    if (f) f.quantidade += Number(l.quantidade) || 0;
    else fora.push({ marca: l.marca, formato: l.formato, metros: l.metros, quantidade: Number(l.quantidade) || 0 });
  }
  return { itens, fora };
}

/** Fechamento da programação: 14h na escala atual, 12h no histórico de 6 horas. */
export function horaInicioCiclo(data: string) {
  return data < INICIO_ESCALA_8H ? 12 : 14;
}

/** Ciclo ativo ao abrir as telas; datas consultadas no histórico mantêm a seleção do dia. */
export function cicloAtual(data: string, agora = new Date()) {
  const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  return data === hoje && agora.getHours() < horaInicioCiclo(data) ? somarDias(data, -1) : data;
}

/** Turnos que fecham a programação do dia anterior, nas escalas antiga e atual. */
export const HORARIOS_DIA_SEGUINTE = new Set<string>(["00:00 as 06:00", "06:00 as 12:00", "06:00 as 14:00"]);

export function somarDias(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + n));
  return dt.toISOString().slice(0, 10);
}

/** Data da programação que um turno debita: madrugada/manhã pertencem ao ciclo do dia anterior. */
export function dataCiclo(data: string, horario: string) {
  return HORARIOS_DIA_SEGUINTE.has(horario) ? somarDias(data, -1) : data;
}

/** O boletim (data + horário) pertence ao ciclo da programação `ciclo`? */
export function pertenceAoCiclo(b: { data: string; horario: string }, ciclo: string) {
  return dataCiclo(b.data, b.horario) === ciclo;
}

export function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export const fmt = (n: number) => n.toLocaleString("pt-BR");
/** Saldo: quando a produção passa do programado, mostra o excedente como "+ N". */
export const fmtSaldo = (saldo: number) => (saldo < 0 ? `+${fmt(-saldo)}` : fmt(saldo));
export const dataBR = (iso: string) => iso.split("-").reverse().join("/");
