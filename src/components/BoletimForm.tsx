import logoAsset from "@/assets/logo-tropicos-transparente.png.asset.json";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { boletinsCicloQuery, boletinsDiaQuery, boletinsMesQuery, cadastrosQuery, espelhoQuery, programacaoQuery, type Boletim } from "@/lib/dados";
import { enfileirar, erroDeRede } from "@/lib/fila";
import {
  horariosEdicao, horaInicioCiclo, somarDias, SECOES, dataBR, dataCiclo, SEGUNDA_METRAGENS, SEGUNDA_PRODUTOS, TURMAS, calcularSaldos, chave, fmt, fmtSaldo, totalBoletim,
  type Acidente, type LinhaProducao, type Ocorrencia, type Parada, type Secao,
} from "@/lib/producao";
import { corSaldo } from "@/components/ProgressoStatus";
import { funcionariosQuery } from "@/routes/_authenticated/funcionarios";
import { SaldoTabela } from "@/components/SaldoTabela";
import { Button } from "@/components/ui/button";
import { dataOcorrencia, dataParaBR, identificarFuncionario, novaOcorrencia } from "@/lib/ocorrencias";

type Form = Omit<Boletim, "id">;
const LINHAS_POR_SECAO = 3;

function preencher(linhas: LinhaProducao[]) {
  const out: LinhaProducao[] = [];
  for (const s of SECOES) {
    const ex = linhas.filter((l) => l.secao === s.id);
    out.push(...ex);
    for (let i = ex.length; i < LINHAS_POR_SECAO; i++) out.push({ secao: s.id, marca: "", formato: "", metros: "", quantidade: 0 });
  }
  return out;
}

export function BoletimForm({ inicial, id }: { inicial: Form; id?: string }) {
  const [f, setF] = useState<Form>({
    ...inicial,
    producao: preencher(inicial.producao),
    paradas: inicial.paradas.length ? inicial.paradas : Array.from({ length: 4 }, () => ({ maquina: "", numero: "", inicio: "", fim: "", descricao: "" })),
    ocorrencias: inicial.ocorrencias.length ? inicial.ocorrencias.map((o) => ({ ...o, data: o.data || inicial.data })) : Array.from({ length: 3 }, () => novaOcorrencia(inicial.data)),
  });
  const [busy, setBusy] = useState(false);
  const [autoEm, setAutoEm] = useState<string | null>(null);
  const [acAberto, setAcAberto] = useState(() => Object.values(inicial.acidente ?? {}).some(Boolean));
  const [bid, setBid] = useState(() => id ?? crypto.randomUUID());
  const autoOcupado = useRef(false);
  const autoFalhou = useRef(false);
  const rascKey = "boletim-rascunho:" + (id ?? "novo");
  const pronto = useRef(false);
  const original = useRef<string | null>(null);
  const sujo = useRef(false);
  useEffect(() => {
    try {
      const r = localStorage.getItem(rascKey);
      if (r) {
        const d = JSON.parse(r) as { form: Form; em: string; bid?: string };
        if (d.bid && !id) setBid(d.bid);
        original.current = JSON.stringify(f);
        setF(d.form);
        sujo.current = true;
        toast.info("Rascunho não salvo recuperado (" + new Date(d.em).toLocaleString("pt-BR") + "). Confira e clique em Salvar boletim.", { duration: 10000 });
      }
    } catch { /* ignora */ }
    pronto.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rascKey]);
  useEffect(() => {
    if (!pronto.current) return;
    const atual = JSON.stringify(f);
    if (original.current === null) { original.current = atual; return; }
    if (atual === original.current) return;
    sujo.current = true;
    const t = setTimeout(() => {
      try { localStorage.setItem(rascKey, JSON.stringify({ form: f, em: new Date().toISOString(), bid })); } catch { /* cheio */ }
    }, 500);
    return () => clearTimeout(t);
  }, [f, rascKey, bid]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (sujo.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);
  const limparRascunho = () => { sujo.current = false; pronto.current = false; try { localStorage.removeItem(rascKey); localStorage.removeItem("boletim-rascunho:novo"); } catch { /* */ } };
  const qc = useQueryClient();
  const navigate = useNavigate();
  const ciclo = dataCiclo(f.data, f.horario);
  const prog = useQuery(programacaoQuery(ciclo));
  const dia = useQuery(boletinsDiaQuery(f.data));
  const cic = useQuery(boletinsCicloQuery(ciclo));
  const mes = useQuery(boletinsMesQuery(f.data));
  const cad = useQuery(cadastrosQuery);
  const maquinas = (cad.data ?? []).filter((c) => c.tipo === "maquina");
  const esp = useQuery(espelhoQuery(ciclo));

  const outrosDia = (dia.data ?? []).filter((b) => b.id !== id);
  const linhasValidas = f.producao.filter((l) => l.marca || l.formato || l.quantidade);
  const total = totalBoletim(linhasValidas);
  const acumDia = outrosDia.reduce((a, b) => a + totalBoletim(b.producao), 0) + total;
  const acumMes = (mes.data ?? []).filter((b) => b.id !== id && b.data <= f.data).reduce((a, b) => a + totalBoletim(b.producao), 0) + total;
  const outrosCiclo = (cic.data ?? []).filter((b) => b.id !== id);
  const acumCiclo = outrosCiclo.reduce((a, b) => a + totalBoletim(b.producao), 0) + total;
  const todasLinhas = [...outrosCiclo.flatMap((b) => b.producao), ...linhasValidas].filter((l) => l.secao !== "segunda");
  const { itens } = calcularSaldos(prog.data ?? [], todasLinhas);
  const saldoDe = (l: LinhaProducao) => itens.find((i) => chave(i.marca, i.formato, i.metros) === chave(l.marca, l.formato, l.metros));

  const setLinha = (idx: number, k: keyof LinhaProducao, v: string) =>
    setF((p) => ({ ...p, producao: p.producao.map((l, i) => {
      if (i !== idx) return l;
      if (k === "quantidade") return { ...l, quantidade: Number(v) || 0 };
      if (k === "marca" && l.secao !== "segunda") {
        const it = (prog.data ?? []).find((x) => x.marca.trim().toLowerCase() === v.trim().toLowerCase());
        return { ...l, marca: v, formato: it?.formato ?? "", metros: it?.metros ?? "" };
      }
      return { ...l, [k]: v };
    }) }));
  const addLinha = (secao: Secao) => setF((p) => {
    const last = p.producao.map((l) => l.secao).lastIndexOf(secao);
    const arr = [...p.producao];
    arr.splice(last + 1, 0, { secao, marca: "", formato: "", metros: "", quantidade: 0 });
    return { ...p, producao: arr };
  });
  const funcs = useQuery(funcionariosQuery).data ?? [];
  const funcsOrdem = [...funcs].sort((a, b) => Number(b.turma === f.turma) - Number(a.turma === f.turma) || a.nome.localeCompare(b.nome));
  const setArr = <K extends "paradas" | "ocorrencias">(k: K, i: number, campo: string, v: string) =>
    setF((p) => ({ ...p, [k]: (p[k] as Record<string, string>[]).map((x, j) => (j === i ? { ...x, [campo]: v } : x)) }));
  const setAc = (k: keyof Acidente, v: string) => setF((p) => ({ ...p, acidente: { ...p.acidente, [k]: v } }));

  /** Depois de gravar, o rascunho local deixa de ser necessário. */
  const marcarLimpo = () => {
    original.current = JSON.stringify(f);
    sujo.current = false;
    try { localStorage.removeItem(rascKey); } catch { /* ignora */ }
  };

  /** Só salva sozinho quando já tem alguma coisa lançada. */
  const temLancamento =
    linhasValidas.length > 0 ||
    f.paradas.some((p) => Object.values(p).some(Boolean)) ||
    f.ocorrencias.some((o) => o.nome || o.ocorrencia) ||
    !!f.observacoes.trim() ||
    Object.values(f.acidente).some(Boolean);

  /** Monta o conteúdo do boletim, ou diz por que ainda não pode salvar. */
  function montarConteudo(): { payload: Record<string, unknown> } | { erro: string } {
    const ocorrencias: Ocorrencia[] = [];
    for (const o of f.ocorrencias.filter((x) => x.nome || x.ocorrencia)) {
      const data = dataOcorrencia(o.data, f.data);
      if (!data) return { erro: "Data da ocorrência inválida. Use DD/MM/AAAA." };
      const funcionario = funcs.find((x) => x.id === o.funcionario_id) ?? identificarFuncionario(o.nome, funcs);
      if (!funcionario && /falta/i.test(o.ocorrencia)) {
        return { erro: "Selecione o funcionário cadastrado para contabilizar a falta na ficha." };
      }
      ocorrencias.push({ ...o, data, nome: funcionario?.nome ?? o.nome, funcionario_id: funcionario?.id });
    }
    return {
      payload: {
        data: f.data, turma: f.turma, horario: f.horario, lider: f.lider, observacoes: f.observacoes,
        producao: linhasValidas,
        paradas: f.paradas.filter((x) => Object.values(x).some(Boolean)),
        ocorrencias,
        acidente: f.acidente,
        updated_at: new Date().toISOString(),
      },
    };
  }

  /** Grava sozinho de 30 em 30 segundos, sem o líder clicar em nada. */
  async function autoSalvar() {
    if (busy || !pronto.current || autoOcupado.current || autoFalhou.current) return;
    if (!sujo.current || !f.turma || !temLancamento) return;
    const r = montarConteudo();
    if ("erro" in r) return;
    autoOcupado.current = true;
    const hora = new Date().toLocaleTimeString("pt-BR");
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enfileirar({ tipo: "salvar", id: bid, payload: r.payload });
        marcarLimpo();
        setAutoEm(hora);
        return;
      }
      const { error } = await supabase.from("boletins").upsert({ id: bid, ...r.payload } as never);
      if (error) {
        if (erroDeRede(error)) {
          await enfileirar({ tipo: "salvar", id: bid, payload: r.payload });
          marcarLimpo();
          setAutoEm(hora);
        } else if (error.code === "23505") {
          autoFalhou.current = true;
          toast.error("Já existe boletim para este dia e horário. Abra-o pelo Histórico para editar.", { duration: 12000 });
        } else {
          toast.error("Não deu para salvar sozinho: " + error.message);
        }
        return;
      }
      marcarLimpo();
      qc.invalidateQueries({ queryKey: ["boletins"] });
      setAutoEm(hora);
    } catch {
      /* tenta de novo em 30 segundos */
    } finally {
      autoOcupado.current = false;
    }
  }
  const autoRef = useRef(autoSalvar);
  useEffect(() => { autoRef.current = autoSalvar; });
  useEffect(() => {
    const t = setInterval(() => { void autoRef.current(); }, 30_000);
    return () => clearInterval(t);
  }, []);

  async function salvar() {
    if (!f.turma) { toast.error("Selecione a Turma antes de salvar."); return; }
    const r = montarConteudo();
    if ("erro" in r) { toast.error(r.erro); return; }
    setBusy(true);
    const payload = r.payload;
    const salvarOffline = async () => {
      await enfileirar({ tipo: "salvar", id: bid, payload });
      const local = { id: bid, ...payload } as unknown as Boletim;
      qc.setQueryData<Boletim[]>(["boletins", "dia", f.data], (old) => [...(old ?? []).filter((b) => b.id !== bid), local]);
      qc.setQueryData<Boletim[]>(["boletins", "mes", f.data.slice(0, 7)], (old) => [...(old ?? []).filter((b) => b.id !== bid), local]);
      qc.setQueryData<Boletim[]>(["boletins", "ciclo", ciclo], (old) => [...(old ?? []).filter((b) => b.id !== bid), local]);
      qc.setQueryData(["boletim", bid], local);
      setBusy(false);
      limparRascunho();
      toast.warning("Sem conexão — boletim guardado no aparelho e será enviado automaticamente");
      navigate({ to: "/painel" });
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) return salvarOffline();
    let res;
    try {
      res = await supabase.from("boletins").upsert({ id: bid, ...payload } as never).select("id").single();
    } catch {
      return salvarOffline();
    }
    if (res.error && erroDeRede(res.error)) return salvarOffline();
    setBusy(false);
    if (res.error) {
      toast.error(res.error.code === "23505" ? "Já existe boletim para este dia e horário" : res.error.message);
      return;
    }
    limparRascunho();
    toast.success("Boletim salvo — programação atualizada");
    qc.invalidateQueries({ queryKey: ["boletins"] });
    qc.invalidateQueries({ queryKey: ["boletim"] });
    qc.invalidateQueries({ queryKey: ["lancamentos"] });
    navigate({ to: "/boletim/$id", params: { id: res.data.id } });
  }

  async function excluir() {
    if (!id || !confirm("Excluir este boletim? A produção volta para o saldo da programação.")) return;
    const r = navigator.onLine ? await supabase.from("boletins").delete().eq("id", id).then((x) => x, (e) => ({ error: e })) : { error: { message: "offline" } };
    if (r.error && erroDeRede(r.error)) {
      await enfileirar({ tipo: "excluir", id });
      qc.setQueriesData<Boletim[]>({ queryKey: ["boletins"] }, (old) => old?.filter((b) => b.id !== id));
      toast.warning("Sem conexão — exclusão será enviada automaticamente");
    } else {
      qc.invalidateQueries({ queryKey: ["boletins"] });
    }
    navigate({ to: "/historico" });
  }

  async function cadastrarSegunda() {
    const nome = prompt("Nome do novo produto da Segunda Escolha:")?.trim();
    if (!nome) return;
    const { error } = await supabase.from("cadastros").insert({ tipo: "segunda", nome });
    if (error) { toast.error(error.code === "23505" ? "Já cadastrado" : error.message); return; }
    toast.success("Produto cadastrado");
    qc.invalidateQueries({ queryKey: ["cadastros"] });
  }

  const opts = (t: string) => (cad.data ?? []).filter((c) => c.tipo === t).map((c) => <option key={c.id} value={c.nome} />);

  return (
    <div className="space-y-4">
      {SECOES.map((s, n) => {
        const todos = (prog.data ?? []) as { marca: string; embaladeira?: number }[];
        const daSecao = s.total ? todos.filter((x) => x.embaladeira === n + 1) : [];
        const lista = [...new Set((daSecao.length ? daSecao : todos).map((x) => x.marca))];
        return <datalist key={s.id} id={"bm-" + s.id}>{lista.map((v) => <option key={v} value={v} />)}{opts("marca")}</datalist>;
      })}

      <div className="no-print flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-xs text-muted-foreground" aria-live="polite">
          {autoEm ? `Salvo automaticamente às ${autoEm}` : "Salva sozinho a cada 30 segundos"}
        </span>
        {id && <Button variant="ghost" onClick={excluir}>Excluir</Button>}
        {id && <Button variant="outline" onClick={() => window.print()}>Imprimir</Button>}
        <Button onClick={salvar} disabled={busy}>{busy ? "Salvando..." : "Salvar boletim"}</Button>
      </div>

      <div className="overflow-hidden rounded-md border bg-card">
        <div className="flex items-center border-b bg-sidebar">
          <img src={logoAsset.url} alt="Trópico's" className="h-12 px-2" />
          <div className="flex-1 py-3 text-center font-display text-lg font-bold text-sidebar-foreground">BOLETIM CONVERSÃO</div>
        </div>
        <div className="grid grid-cols-2 border-b text-sm sm:grid-cols-6">
          <Cab label="Turma">
            <select className="sheet-cell font-bold" value={f.turma} onChange={(e) => setF({ ...f, turma: e.target.value })}>
              <option value="">Selecione</option>
              {TURMAS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Cab>
          <Cab label="Horário">
            <select className="sheet-cell font-bold" value={f.horario} onChange={(e) => setF({ ...f, horario: e.target.value })}>
              {horariosEdicao(f.data, f.horario).map((t) => <option key={t}>{t}</option>)}
            </select>
          </Cab>
          <Cab label="Data"><input type="date" className="sheet-cell font-bold" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} /></Cab>
        </div>
        <div className="grid grid-cols-[auto_1fr] text-sm">
          <div className="border-r px-2 py-1.5 font-semibold">Líder</div>
          <input className="sheet-cell font-bold" list="bl-lideres" value={f.lider} onChange={(e) => setF({ ...f, lider: e.target.value })} />
          <datalist id="bl-lideres">{opts("lider")}</datalist>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-b text-center">
          {[["TOTAL", total], ["Acumulado/dia", acumDia], [`Acumulado ciclo ${horaInicioCiclo(ciclo)}h–${horaInicioCiclo(somarDias(ciclo, 1))}h`, acumCiclo], ["Acumulado mês", acumMes]].map(([l, v], i) => (
            <div key={l as string} className="border-r last:border-r-0">
              <div className="bg-sheet-head py-1 text-sm font-bold">{l}</div>
              <div className={`py-1.5 text-lg font-bold ${i === 3 ? "text-destructive" : ""}`}>{fmt(v as number)}</div>
            </div>
          ))}
        </div>

        <section className="no-print">
          <div className="sheet-title">Saldo da programação de {dataBR(ciclo)} (com este boletim)</div>
          <SaldoTabela programacao={prog.data ?? []} linhas={todasLinhas} observacoes={esp.data?.observacoes ?? []} />
        </section>

        <div className="sheet-title border-t">Controle de Produção Diária</div>
        <div className="grid md:grid-cols-2">
          {SECOES.filter((s) => s.total).map((s) => (
            <SecaoTabela key={s.id} s={s} linhas={f.producao} setLinha={setLinha} addLinha={addLinha} saldoDe={saldoDe} />
          ))}
        </div>


        {SECOES.filter((s) => !s.total).map((s) => (
          <div key={s.id}>
            <div className="sheet-title border-t bg-sheet-head">{s.titulo}</div>
            <SegundaTabela linhas={f.producao} setLinha={setLinha} addLinha={addLinha} produtos={[...SEGUNDA_PRODUTOS, ...(cad.data ?? []).filter((c) => c.tipo === "segunda").map((c) => c.nome)]} onCadastrar={cadastrarSegunda} />
          </div>
        ))}

        <div className="sheet-title border-t">Paradas de Máquinas</div>
        <table className="w-full text-sm">
          <thead><tr>
            <th className="sheet-th w-40">Máquina</th><th className="sheet-th w-28">Nº</th><th className="sheet-th w-24">Início</th><th className="sheet-th w-24">Fim</th><th className="sheet-th">Descrição da parada</th>
          </tr></thead>
          <tbody>
            {f.paradas.map((p, i) => (
              <tr key={i} className="border-t">
                {(["maquina", "numero", "inicio", "fim", "descricao"] as (keyof Parada)[]).map((k) => (
                  <td key={k} className="border-r last:border-r-0">{k === "maquina" ? (
                    <select aria-label={`Máquina da parada ${i + 1}`} className="sheet-cell" value={p.maquina} onChange={(e) => setArr("paradas", i, "maquina", e.target.value)}>
                      <option value="">Selecione</option>
                      {p.maquina && !maquinas.some((m) => m.nome === p.maquina) && <option value={p.maquina}>{p.maquina}</option>}
                      {maquinas.map((m) => <option key={m.id} value={m.nome}>{m.nome}</option>)}
                    </select>
                  ) : <input className="sheet-cell" value={p[k]} onChange={(e) => setArr("paradas", i, k, e.target.value)} />}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <AddBtn onClick={() => setF({ ...f, paradas: [...f.paradas, { maquina: "", numero: "", inicio: "", fim: "", descricao: "" }] })} />

        <div className="sheet-title border-t">Ocorrências com Funcionários</div>
        <table className="w-full text-sm">
          <thead><tr><th className="sheet-th w-32">Data</th><th className="sheet-th">Nome</th><th className="sheet-th w-20">Turno</th><th className="sheet-th">Ocorrência</th><th className="sheet-th w-20">Dias</th><th className="sheet-th w-10"></th></tr></thead>
          <tbody>
            {f.ocorrencias.map((o, i) => (
              <tr key={i} className="border-t">
                {(["data", "nome", "turno", "ocorrencia", "dias"] as (keyof Ocorrencia)[]).map((k) => (
                  <td key={k} className="border-r last:border-r-0">{k === "nome" ? (
                    <select aria-label={`Funcionário da ocorrência ${i + 1}`} className="sheet-cell" value={o.funcionario_id ?? identificarFuncionario(o.nome, funcs)?.id ?? o.nome} onChange={(e) => {
                      const funcionario = funcs.find((x) => x.id === e.target.value);
                      setF((p) => ({ ...p, ocorrencias: p.ocorrencias.map((x, j) => j === i ? { ...x, nome: funcionario?.nome ?? "", funcionario_id: funcionario?.id } : x) }));
                    }}>
                      <option value="">Selecione</option>
                      {o.nome && !o.funcionario_id && !identificarFuncionario(o.nome, funcs) && <option value={o.nome}>{o.nome}</option>}
                      {funcsOrdem.map((x) => <option key={x.id} value={x.id}>{`${x.nome} — ${x.funcao} — Turma ${x.turma}${x.turma === f.turma ? "" : " (outra turma)"}`}</option>)}
                    </select>
                  ) : k === "turno" ? (
                    <select aria-label={`Turno da ocorrência ${i + 1}`} className="sheet-cell" value={o.turno ?? ""} onChange={(e) => setArr("ocorrencias", i, "turno", e.target.value)}>
                      <option value=""></option>{TURMAS.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  ) : k === "dias" ? (
                    <input aria-label={`Dias da ocorrência ${i + 1}`} inputMode="decimal" placeholder={/falta|atestado|f[eé]rias|dispensa/i.test(o.ocorrencia ?? "") ? "1" : ""} className="sheet-cell text-right" value={o.dias ?? ""} onChange={(e) => setArr("ocorrencias", i, "dias", e.target.value)} />
                  ) : <input aria-label={`${k} da ocorrência ${i + 1}`} className="sheet-cell" placeholder={k === "data" ? "DD/MM/AAAA" : undefined} list={k === "ocorrencia" ? "lista-ocorrencias" : undefined} value={k === "data" ? dataParaBR(String(o[k] ?? "")) : (o[k] ?? "")} onChange={(e) => setArr("ocorrencias", i, k, e.target.value)} />}</td>
                ))}
                <td className="text-center"><button type="button" aria-label={`Excluir ocorrência ${i + 1}`} title="Excluir ocorrência" className="px-2 text-destructive" onClick={() => setF((p) => ({ ...p, ocorrencias: p.ocorrencias.filter((_, j) => j !== i) }))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="lista-ocorrencias">{(((cad.data ?? []).filter((c) => c.tipo === "ocorrencia").map((c) => c.nome)).length ? (cad.data ?? []).filter((c) => c.tipo === "ocorrencia").map((c) => c.nome) : ["Falta", "Troca de horário", "Cobertura de turno", "Dobra", "Folga", "Atestado", "Dispensa", "Férias"]).map((x) => <option key={x} value={x} />)}</datalist>
        <AddBtn onClick={() => setF((p) => ({ ...p, ocorrencias: [...p.ocorrencias, novaOcorrencia(p.data)] }))} />

        <button type="button" aria-expanded={acAberto} onClick={() => setAcAberto((v) => !v)} className="sheet-title border-t flex w-full cursor-pointer items-center justify-center gap-2">
          Acidente de trabalho
          <span className="text-xs">{acAberto ? "▲ esconder" : "▼ expandir"}</span>
        </button>
        <div className={"acidente-corpo" + (acAberto ? "" : " hidden")}>
        <div className="grid text-sm sm:grid-cols-2">
          {([["nome", "Nome"], ["funcao", "Função"], ["local", "Local do acidente"], ["parte", "Parte do corpo atingida"], ["agente", "Agente causador"], ["testemunha", "Testemunha"]] as [keyof Acidente, string][]).map(([k, l]) => (
            <div key={k} className="grid grid-cols-[11rem_1fr] border-b sm:odd:border-r">
              <div className="px-2 py-1.5 font-semibold">{l}:</div>
              <input className="sheet-cell" value={f.acidente[k] ?? ""} onChange={(e) => setAc(k, e.target.value)} />
            </div>
          ))}
        </div>
        {([["providencias", "Providências tomadas"], ["descricao", "Descrição do acidente"]] as [keyof Acidente, string][]).map(([k, l]) => (
          <div key={k} className="grid grid-cols-[11rem_1fr] border-b text-sm">
            <div className="px-2 py-1.5 font-semibold">{l}:</div>
            <textarea rows={2} className="sheet-cell h-auto py-1" value={f.acidente[k] ?? ""} onChange={(e) => setAc(k, e.target.value)} />
          </div>
        ))}
        </div>

        <div className="sheet-title">Observações</div>
        <textarea rows={4} className="sheet-cell h-auto py-2" value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} />
      </div>
    </div>
  );
}

function Cab({ label, children }: { label: string; children: React.ReactNode }) {
  return (<>
    <div className="border-r px-2 py-1.5 font-semibold">{label}:</div>
    <div className="border-r">{children}</div>
  </>);
}

function AddBtn({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="no-print w-full border-t py-1 text-xs text-muted-foreground hover:bg-muted">+ linha</button>;
}

function SegundaTabela({ linhas, setLinha, addLinha, produtos, onCadastrar }: {
  linhas: LinhaProducao[];
  setLinha: (i: number, k: keyof LinhaProducao, v: string) => void;
  addLinha: (s: Secao) => void;
  produtos: string[];
  onCadastrar: () => void;
}) {
  const idxs = linhas.map((l, i) => (l.secao === "segunda" ? i : -1)).filter((i) => i >= 0);
  return (
    <div>
      <table className="w-full text-sm">
        <thead><tr><th className="sheet-th">Produto</th><th className="sheet-th w-32">Metragem</th><th className="sheet-th w-24">Produção</th></tr></thead>
        <tbody>
          {idxs.map((i) => {
            const l = linhas[i]!;
            return (
              <tr key={i} className="border-t">
                <td className="border-r">
                  <select className="sheet-cell" value={l.marca} onChange={(e) => setLinha(i, "marca", e.target.value)}>
                    <option value="" />
                    {[...new Set([...produtos, ...(l.marca ? [l.marca] : [])])].map((p) => <option key={p}>{p}</option>)}
                  </select>
                </td>
                <td className="border-r">
                  <select className="sheet-cell" value={l.metros} onChange={(e) => setLinha(i, "metros", e.target.value)}>
                    <option value="" />
                    {SEGUNDA_METRAGENS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </td>
                <td><input type="number" min={0} className="sheet-cell text-right font-semibold" value={l.quantidade || ""} onChange={(e) => setLinha(i, "quantidade", e.target.value)} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="no-print flex border-t">
        <button type="button" onClick={() => addLinha("segunda")} className="flex-1 py-1 text-xs text-muted-foreground hover:bg-muted">+ linha</button>
        <button type="button" onClick={onCadastrar} className="flex-1 border-l py-1 text-xs text-primary hover:bg-muted">+ cadastrar produto</button>
      </div>
    </div>
  );
}

function SecaoTabela({ s, linhas, setLinha, addLinha, saldoDe, semTitulo }: {
  s: (typeof SECOES)[number];
  linhas: LinhaProducao[];
  setLinha: (i: number, k: keyof LinhaProducao, v: string) => void;
  addLinha: (s: Secao) => void;
  saldoDe: (l: LinhaProducao) => { saldo: number } | undefined;
  semTitulo?: boolean;
}) {
  const idxs = linhas.map((l, i) => (l.secao === s.id ? i : -1)).filter((i) => i >= 0);
  return (
    <div className="border-t md:odd:border-r">
      {!semTitulo && <div className="border-b py-1 text-center text-sm font-bold">{s.titulo}</div>}
      <table className="w-full text-sm">
        <thead><tr>
          <th className="sheet-th">Marca</th>
          <th className="sheet-th w-24">Produção</th>
          <th className="sheet-th no-print w-24">Saldo prog.</th>
        </tr></thead>
        <tbody>
          {idxs.map((i) => {
            const l = linhas[i]!;
            const sd = l.marca ? saldoDe(l) : undefined;
            return (
              <tr key={i} className="border-t">
                <td className="border-r"><input list={"bm-" + s.id} className="sheet-cell" value={l.marca} onChange={(e) => setLinha(i, "marca", e.target.value)} /></td>
                <td className="border-r"><input type="number" min={0} className="sheet-cell text-right font-semibold" value={l.quantidade || ""} onChange={(e) => setLinha(i, "quantidade", e.target.value)} /></td>
                <td className={`no-print px-2 text-right text-xs font-semibold ${sd ? corSaldo(sd.saldo) : "text-muted-foreground"}`}>
                  {sd ? fmtSaldo(sd.saldo) : l.marca ? "fora" : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <AddBtn onClick={() => addLinha(s.id)} />
    </div>
  );
}
