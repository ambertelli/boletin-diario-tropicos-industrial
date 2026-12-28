import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cadastrosQuery } from "@/lib/dados";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/cadastros")({
  head: () => ({ meta: [
    { title: "Cadastros – Diário de Produção" },
    { name: "description", content: "Cadastre máquinas, marcas, líderes e ocorrências para preencher os boletins de produção." },
    { property: "og:title", content: "Cadastros – Diário de Produção" },
    { property: "og:description", content: "Gerencie as listas utilizadas nos boletins de produção da Trópico's." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Cadastros,
});

const TIPOS = [["marca", "Marcas"], ["formato", "Formatos"], ["metros", "Metros / Folhas"], ["lider", "Líderes"], ["segunda", "Produtos Segunda Escolha"], ["ocorrencia", "Ocorrências"], ["maquina", "Máquinas"]] as const;

function Cadastros() {
  const q = useQuery(cadastrosQuery);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl font-bold">Cadastros</h1>
      <p className="text-sm text-muted-foreground">Itens cadastrados aqui aparecem nas listas do Boletim.</p>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {TIPOS.map(([t, l]) => <Lista key={t} tipo={t} titulo={l} itens={(q.data ?? []).filter((c) => c.tipo === t)} />)}
      </div>
    </div>
  );
}

function Lista({ tipo, titulo, itens }: { tipo: string; titulo: string; itens: { id: string; nome: string }[] }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["cadastros"] });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    const { error } = await supabase.from("cadastros").insert({ tipo, nome: nome.trim() });
    if (error) { toast.error(error.code === "23505" ? "Já cadastrado" : error.message); return; }
    setNome(""); refresh();
  }
  return (
    <div className="overflow-hidden rounded-md border bg-card" role="region" aria-label={titulo}>
      <div className="sheet-title">{titulo}</div>
      <ul>
        {itens.map((i) => (
          <li key={i.id} className="flex items-center justify-between border-b px-3 py-1.5 text-sm">
            {i.nome}
            <button aria-label={`Remover ${i.nome}`} className="text-xs text-muted-foreground hover:text-destructive" onClick={async () => {
              const { error } = await supabase.from("cadastros").delete().eq("id", i.id);
              if (error) { toast.error("Não foi possível remover: " + error.message); return; }
              refresh();
            }}>remover</button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2 p-2"><Input aria-label={`Novo item em ${titulo}`} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Novo" /><Button aria-label={`Adicionar em ${titulo}`} size="sm">+</Button></form>
    </div>
  );
}
