import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { reenviarRelatorioRH, verRelatorioRH } from "@/lib/relatorio-rh.functions";
import { cicloQueFechou } from "@/lib/relatorio-rh";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { boletinsMesQuery } from "@/lib/dados";
import { dataBR, fmt, hojeISO, totalBoletim } from "@/lib/producao";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({ meta: [{ title: "Histórico – Diário de Produção" }] }),
  component: Historico,
});

function Historico() {
  const [mes, setMes] = useState(hojeISO().slice(0, 7));
  const [turma, setTurma] = useState("");
  const q = useQuery(boletinsMesQuery(mes + "-01"));
  const lista = (q.data ?? []).filter((b) => !turma || b.turma === turma);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Histórico de boletins</h1>
        <div className="flex gap-2">
          <select className="rounded-md border bg-card px-2" value={turma} onChange={(e) => setTurma(e.target.value)}>
            <option value="">Todas as turmas</option>{["A", "B", "C", "D"].map((t) => <option key={t}>{t}</option>)}
          </select>
          <Input type="month" className="w-44" value={mes} onChange={(e) => setMes(e.target.value)} />
        </div>
      </div>
      <div className="overflow-hidden rounded-md border bg-card">
        <table className="w-full text-sm">
          <thead><tr className="text-left"><th className="sheet-th">Data</th><th className="sheet-th">Horário</th><th className="sheet-th">Turma</th><th className="sheet-th">Líder</th><th className="sheet-th text-right">Total</th></tr></thead>
          <tbody>
            {lista.map((b) => (
              <tr key={b.id} className="border-t hover:bg-accent">
                <td className="px-2 py-2"><Link to="/boletim/$id" params={{ id: b.id }} className="font-medium underline">{dataBR(b.data)}</Link></td>
                <td className="px-2">{b.horario}</td><td className="px-2 font-bold">{b.turma}</td><td className="px-2">{b.lider}</td>
                <td className="px-2 text-right font-semibold">{fmt(totalBoletim(b.producao))}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={5} className="p-4 text-muted-foreground">Nenhum boletim neste mês.</td></tr>}
          </tbody>
        </table>
      </div>
      <RelatorioRH />
    </div>
  );
}

function RelatorioRH() {
  const [inicio, setInicio] = useState(cicloQueFechou(new Date()));
  const ver = useServerFn(verRelatorioRH);
  const enviar = useServerFn(reenviarRelatorioRH);
  const q = useQuery({ queryKey: ["relatorio-rh", inicio], queryFn: () => ver({ data: { inicio } }), enabled: !!inicio });
  const [sel, setSel] = useState<number[]>([]);
  const m = useMutation({ mutationFn: () => enviar({ data: { inicio, indices: sel } }) });
  const n = q.data?.linhas.length ?? 0;
  const alternar = (i: number) => { m.reset(); setSel((s) => s.includes(i) ? s.filter((x) => x !== i) : [...s, i]); };
  return (
    <section className="space-y-3 rounded-md border bg-card p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">Relatório do RH</h2>
          <p className="text-sm text-muted-foreground">Ciclo das 06h do dia escolhido até as 06h do dia seguinte. Corrija o boletim acima e reenvie.</p>
        </div>
        <label className="text-sm">Início do ciclo
          <Input type="date" className="w-44" value={inicio} onChange={(e) => { setInicio(e.target.value); setSel([]); m.reset(); }} />
        </label>
      </div>
      {q.isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {q.error && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}
      {q.data && (
        <>
          <p className="text-sm font-medium">Período: {q.data.periodo}</p>
          <p className="text-sm text-muted-foreground">Marque só as ocorrências esquecidas ou corrigidas. O RH recebe apenas as marcadas.</p>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead><tr className="text-left"><th className="sheet-th w-8"><input type="checkbox" aria-label="Marcar todas" checked={n > 0 && sel.length === n} onChange={(e) => { m.reset(); setSel(e.target.checked ? Array.from({ length: n }, (_, i) => i) : []); }} /></th>{["Data", "Funcionário", "Turno", "Ocorrência", "Dias", "Boletim"].map((t) => <th key={t} className="sheet-th">{t}</th>)}</tr></thead>
              <tbody>
                {q.data.linhas.map((l, i) => (
                  <tr key={i} className={`border-t ${sel.includes(i) ? "bg-primary/10" : ""}`}>
                    <td className="px-2 py-1"><input type="checkbox" aria-label={`Enviar ocorrência de ${l.nome}`} checked={sel.includes(i)} onChange={() => alternar(i)} /></td>
                    <td className="px-2 py-1">{l.data}</td><td className="px-2">{l.nome}</td><td className="px-2">{l.turno}</td>
                    <td className="px-2">{l.ocorrencia}</td><td className="px-2">{l.dias}</td><td className="px-2">Turma {l.turma} {l.horario}</td>
                  </tr>
                ))}
                {!q.data.linhas.length && <tr><td colSpan={7} className="p-3 text-muted-foreground">Nenhuma ocorrência neste ciclo.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={m.isPending || !sel.length} onClick={() => { if (confirm(`Enviar ao RH ${sel.length} ocorrência(s) marcada(s)?`)) m.mutate(); }}>
              {m.isPending ? "Enviando…" : `Enviar ${sel.length} marcada(s) ao RH`}
            </Button>
            {m.data && <span className="text-sm">{Object.entries(m.data.resultados).map(([k, v]) => `${k}: ${v}`).join(" · ")}</span>}
            {m.error && <span className="text-sm text-destructive">Não foi possível enviar. Tente de novo.</span>}
          </div>
        </>
      )}
    </section>
  );
}
