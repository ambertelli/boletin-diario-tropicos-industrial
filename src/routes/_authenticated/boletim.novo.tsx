import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { BoletimForm } from "@/components/BoletimForm";
import { sugerirNovoBoletim } from "@/lib/producao";

export const Route = createFileRoute("/_authenticated/boletim/novo")({
  validateSearch: z.object({ data: z.string().optional(), horario: z.string().optional() }),
  head: () => ({ meta: [
    { title: "Novo boletim – Diário de Produção" },
    { name: "description", content: "Lançamento da produção e ocorrências do turno." },
    { property: "og:title", content: "Novo boletim – Diário de Produção" },
    { property: "og:description", content: "Lançamento da produção e ocorrências do turno." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Novo,
});

function Novo() {
  const s = Route.useSearch();
  return <BoletimForm inicial={sugerirNovoBoletim(s)} />;
}
