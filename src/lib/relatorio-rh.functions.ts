import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { montarRelatorioRH } from "./relatorio-rh.server";
import { EMAILS_RH } from "./relatorio-rh";

const entrada = (d: unknown) => z.object({ inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d);

async function exigirLider(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("is_lider", { _user_id: ctx.userId });
  if (!data) throw new Error("Somente líderes podem usar o relatório do RH.");
}

export const verRelatorioRH = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(entrada)
  .handler(async ({ data, context }) => {
    await exigirLider(context as any);
    return montarRelatorioRH(data.inicio);
  });

export const reenviarRelatorioRH = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), indices: z.array(z.number().int().min(0)).min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirLider(context as any);
    const todas = await montarRelatorioRH(data.inicio);
    const periodo = todas.periodo;
    const sel = new Set(data.indices);
    const linhas = todas.linhas.filter((_, i) => sel.has(i));
    if (!linhas.length) throw new Error("Selecione ao menos uma ocorrência.");
    const parcial = linhas.length < todas.linhas.length;
    const { sendTemplateEmail } = await import("./email-templates/send-email");
    const marca = Date.now();
    const resultados: Record<string, string> = {};
    for (const para of EMAILS_RH) {
      try {
        const r = await sendTemplateEmail("relatorio-rh", para, {
          templateData: { periodo, linhas, correcao: true, parcial },
          idempotencyKey: `relatorio-rh-correcao-${data.inicio}-${marca}-${para}`,
        });
        resultados[para] = r.sent ? "enviado" : "não entregue (e-mail bloqueado)";
      } catch (e) {
        console.error(e);
        resultados[para] = "falhou";
      }
    }
    return { periodo, total: linhas.length, resultados };
  });
