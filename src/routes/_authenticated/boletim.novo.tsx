import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { BoletimForm } from "@/components/BoletimForm";
import { horarioAtual, hojeISO, novoBoletimInicial } from "@/lib/producao";

export const Route = createFileRoute("/_authenticated/boletim/novo")({
  validateSearch: z.object({ data: z.string().optional(), horario: z.string().optional() }),
  head: () => ({ meta: [{ title: "Novo boletim – Diário de Produção" }] }),
  component: Novo,
});

function Novo() {
  const s = Route.useSearch();
  const data = s.data ?? hojeISO();
  return <BoletimForm inicial={novoBoletimInicial(data, s.horario ?? horarioAtual(data))} />;
}
