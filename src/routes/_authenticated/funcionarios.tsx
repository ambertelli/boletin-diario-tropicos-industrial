import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { TURMAS } from "@/lib/producao";
import { montarLancamentosColetivos, TIPOS_LANC } from "@/lib/ficha";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const funcionariosQuery = {
  queryKey: ["funcionarios"],
  queryFn: async () => {
    const funcionarios = [];
    let offset = 0;
    while (true) {
      const { data, error } = await supabase.from("funcionarios").select("*").order("nome").order("id").range(offset, offset + 499);
      if (error) throw error;
      if (!data?.length) break;
      funcionarios.push(...data);
      offset += data.length;
    }
    return funcionarios;
  },
};

export const Route = createFileRoute("/_authenticated/funcionarios")({
  head: () => ({ meta: [{ title: "Funcionários – Diário de Produção" }, { name: "description", content: "Equipe por turma e lançamentos individuais ou coletivos de férias e faltas." }, { property: "og:title", content: "Funcionários – Diário de Produção" }, { property: "og:description", content: "Equipe por turma e lançamentos de férias e faltas." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Funcionarios,
});

function Funcionarios() {
  const q = useQuery(funcionariosQuery);
  const qc = useQueryClient();
  const [turma, setTurma] = useState<string>("Todas");
  const [n, setN] = useState({ nome: "", funcao: "", turma: "A", vencimento_ferias: "", telefone: "" });
  const [grupo, setGrupo] = useState("");
  const [coletivo, setColetivo] = useState({ data: "", tipo: "E", periodo: "", dias: "", descricao: "" });
  const selecionados = (q.data ?? []).filter((f) => grupo === "Todas" || f.turma === grupo);
  const lancar = useMutation({
    mutationFn: async (registros: ReturnType<typeof montarLancamentosColetivos>) => {
      const { error } = await supabase.from("funcionario_lancamentos").insert(registros);
      if (error) throw error;
      return registros.length;
    },
    onSuccess: (quantidade) => {
      qc.invalidateQueries({ queryKey: ["lancamentos"] });
      setColetivo((atual) => ({ ...atual, periodo: "", dias: "", descricao: "" }));
      toast.success(`Lançamento gravado para ${quantidade} funcionário(s)`);
    },
    onError: () => toast.error("Não foi possível gravar o lançamento coletivo. Confira sua conexão e tente novamente."),
  });
  function lancarColetivo(e: React.FormEvent) {
    e.preventDefault();
    if (lancar.isPending) return;
    try {
      const registros = montarLancamentosColetivos(q.data ?? [], grupo, coletivo);
      const tipo = TIPOS_LANC.find(([v]) => v === coletivo.tipo)?.[1];
      if (!confirm(`Confirmar ${tipo} em ${coletivo.data.split("-").reverse().join("/")} para ${registros.length} funcionário(s) — ${grupo === "Todas" ? "todas as turmas" : `Turma ${grupo}`}?\nDias por funcionário: ${registros[0]?.dias}\nPeríodo: ${coletivo.periodo || "—"}\nDescrição: ${coletivo.descricao || "—"}`)) return;
      lancar.mutate(registros);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Confira os campos do lançamento");
    }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!n.nome.trim()) return;
    const { error } = await supabase.from("funcionarios").insert({ ...n, nome: n.nome.trim(), vencimento_ferias: n.vencimento_ferias || null });
    if (error) { toast.error(error.message); return; }
    setN({ ...n, nome: "", funcao: "", telefone: "" });
    qc.invalidateQueries({ queryKey: ["funcionarios"] });
  }
  const lista = (q.data ?? []).filter((f) => turma === "Todas" || f.turma === turma);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold">Funcionários</h1>
      <div className="flex flex-wrap gap-2">
        {["Todas", ...TURMAS].map((t) => (
          <Button key={t} size="sm" variant={turma === t ? "default" : "outline"} onClick={() => setTurma(t)}>{t === "Todas" ? "Todas" : `Turma ${t}`}</Button>
        ))}
      </div>
      <form onSubmit={add} className="grid gap-2 rounded-md border bg-card p-3 sm:grid-cols-[2fr_2fr_6rem_10rem_10rem_auto]">
        <Input placeholder="Nome" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} />
        <Input placeholder="Função" value={n.funcao} onChange={(e) => setN({ ...n, funcao: e.target.value })} />
        <select className="rounded-md border bg-background px-2" value={n.turma} onChange={(e) => setN({ ...n, turma: e.target.value })}>
          {TURMAS.map((t) => <option key={t} value={t}>Turma {t}</option>)}
        </select>
        <Input type="date" title="Vencimento de férias" value={n.vencimento_ferias} onChange={(e) => setN({ ...n, vencimento_ferias: e.target.value })} />
        <Input type="tel" placeholder="Telefone" value={n.telefone} onChange={(e) => setN({ ...n, telefone: e.target.value })} />
        <Button>Cadastrar</Button>
      </form>
      <section aria-label="Lançamento coletivo" className="rounded-md border bg-card">
        <div className="sheet-title">Lançamento coletivo</div>
        <form onSubmit={lancarColetivo} className="space-y-3 p-3">
          <label className="block text-sm">Funcionários do lançamento
            <select aria-label="Funcionários do lançamento" className="mt-1 block h-9 w-full rounded-md border bg-background px-2 sm:max-w-xs" value={grupo} onChange={(e) => setGrupo(e.target.value)} disabled={lancar.isPending}>
              <option value="">Selecione</option><option value="Todas">Todos os funcionários</option>
              {TURMAS.map((t) => <option key={t} value={t}>Todos da Turma {t}</option>)}
            </select>
          </label>
          <p role="status" className="text-sm text-muted-foreground">{q.isError ? "Não foi possível carregar os funcionários." : q.isPending ? "Carregando funcionários…" : `${selecionados.length} funcionário(s) selecionado(s). O mesmo lançamento será registrado na ficha de cada um.`}</p>
          <fieldset disabled={lancar.isPending} className="grid min-w-0 gap-2 md:grid-cols-3 xl:grid-cols-[10rem_11rem_minmax(0,1fr)_6rem_minmax(0,2fr)_auto]">
            <Input aria-label="Data do lançamento coletivo" type="date" required value={coletivo.data} onChange={(e) => setColetivo({ ...coletivo, data: e.target.value })} />
            <select aria-label="Tipo do lançamento coletivo" className="h-9 min-w-0 rounded-md border bg-background px-2" value={coletivo.tipo} onChange={(e) => setColetivo({ ...coletivo, tipo: e.target.value })}>
              {TIPOS_LANC.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <Input aria-label="Período do lançamento coletivo" placeholder="Período" value={coletivo.periodo} onChange={(e) => setColetivo({ ...coletivo, periodo: e.target.value })} />
            <Input aria-label="Dias do lançamento coletivo" placeholder="Dias" type="number" step="any" value={coletivo.dias} onChange={(e) => setColetivo({ ...coletivo, dias: e.target.value })} />
            <Input aria-label="Descrição do lançamento coletivo" placeholder="Descrição" value={coletivo.descricao} onChange={(e) => setColetivo({ ...coletivo, descricao: e.target.value })} />
            <Button disabled={!grupo || !selecionados.length || q.isPending || q.isError || lancar.isPending}>{lancar.isPending ? "Gravando…" : "+ Lançar coletivo"}</Button>
          </fieldset>
        </form>
      </section>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full text-sm">
          <thead><tr><th className="sheet-th">Nome</th><th className="sheet-th">Função</th><th className="sheet-th">Turma</th><th className="sheet-th">Venc. férias</th><th className="sheet-th">Telefone</th></tr></thead>
          <tbody>
            {lista.map((f) => (
              <tr key={f.id} className="border-t">
                <td className="px-3 py-1.5"><Link to="/funcionario/$id" params={{ id: f.id }} className="font-semibold text-primary underline">{f.nome}</Link></td>
                <td className="px-3">{f.funcao}</td><td className="px-3">{f.turma}</td>
                <td className="px-3">{f.vencimento_ferias ? f.vencimento_ferias.split("-").reverse().join("/") : "—"}</td>
                <td className="px-3">{f.telefone || "—"}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={5} className="p-4 text-center text-muted-foreground">Nenhum funcionário.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
