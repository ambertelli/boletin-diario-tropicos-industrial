import { createFileRoute } from '@tanstack/react-router'
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth'
import { EMAILS_RH, cicloQueFechou } from '@/lib/relatorio-rh'
import { montarRelatorioRH } from '@/lib/relatorio-rh.server'

export const Route = createFileRoute('/api/public/jobs/relatorio-rh')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request)
        if (authFailure) return authFailure

        const inicio = cicloQueFechou(new Date())
        let rel
        try { rel = await montarRelatorioRH(inicio) } catch (e) { return Response.json({ error: String(e) }, { status: 500 }) }
        const { periodo, linhas } = rel

        const { sendTemplateEmail } = await import('@/lib/email-templates/send-email')
        const resultados: Record<string, string> = {}
        for (const para of EMAILS_RH) {
          try {
            const r = await sendTemplateEmail('relatorio-rh', para, {
              templateData: { periodo, linhas }, idempotencyKey: `relatorio-rh-${inicio}-${para}`,
            })
            resultados[para] = r.sent ? 'enviado' : r.reason
          } catch (e) { resultados[para] = e instanceof Error ? e.message : String(e) }
        }
        return Response.json({ periodo, total: linhas.length, resultados })
      },
    },
  },
})
