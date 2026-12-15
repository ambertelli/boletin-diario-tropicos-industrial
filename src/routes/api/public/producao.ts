import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { dataCiclo, somarDias } from '@/lib/producao'

const Q = z.object({
  inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

type HorarioKey = '12hs' | '18hs' | '00hs' | '06hs' | '14hs' | '22hs'
type TotaisHorarios = Record<HorarioKey, number>

const horariosZerados = (): TotaisHorarios => ({ '12hs': 0, '18hs': 0, '00hs': 0, '06hs': 0, '14hs': 0, '22hs': 0 })

function normalizarHorario(v: unknown): HorarioKey | null {
  const s = String(v ?? '').trim().toLowerCase()
  if (s.includes('14:00') && s.includes('22:00')) return '14hs'
  if (s.includes('22:00') && s.includes('06:00')) return '22hs'
  if (s.includes('06:00') && s.includes('14:00')) return '06hs'
  if (s.includes('12:00') && s.includes('18:00')) return '12hs'
  if (s.includes('18:00') && s.includes('24:00')) return '18hs'
  if (s.includes('00:00') && s.includes('06:00')) return '00hs'
  if (s.includes('06:00') && s.includes('12:00')) return '06hs'
  return null
}

/** Produção dos boletins (ciclos 12h-12h) com as janelas das escalas antiga e nova. */
export const Route = createFileRoute('/api/public/producao')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const secret = process.env['PLANNER_SYNC_SECRET']
        if (!secret || request.headers.get('x-sync-secret') !== secret) {
          return new Response('Unauthorized', { status: 401 })
        }

        const url = new URL(request.url)
        const p = Q.safeParse({
          inicio: url.searchParams.get('inicio') ?? url.searchParams.get('data'),
          fim: url.searchParams.get('fim') ?? undefined,
        })
        if (!p.success) return Response.json({ error: 'parâmetros inválidos' }, { status: 400 })

        const inicio = p.data.inicio
        const fim = p.data.fim ?? somarDias(inicio, 1)
        if (fim <= inicio || fim > somarDias(inicio, 31)) {
          return Response.json({ error: 'intervalo inválido' }, { status: 400 })
        }

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const { data, error } = await supabaseAdmin
          .from('boletins')
          .select('data,horario,producao')
          .gte('data', inicio)
          .lte('data', fim)

        if (error) return Response.json({ error: error.message }, { status: 500 })

        const mapa = new Map<
          string,
          {
            marca: string
            formato: string
            metros: string
            quantidade: number
            horarios: TotaisHorarios
          }
        >()

        let boletins = 0
        for (const b of data ?? []) {
          const c = dataCiclo(b.data, b.horario)
          if (c < inicio || c >= fim) continue
          boletins++

          const horKey = normalizarHorario(b.horario)

          for (const l of ((b.producao as any[]) ?? [])) {
            if (!l?.marca && !l?.formato) continue
            const marca = String(l.marca ?? '').trim()
            const formato = String(l.formato ?? '').trim()
            const metros = String(l.metros ?? '').trim()
            const k = [marca, formato, metros].map((s) => s.toLowerCase()).join('|')

            const atual = mapa.get(k) ?? {
              marca,
              formato,
              metros,
              quantidade: 0,
              horarios: horariosZerados(),
            }

            const qtd = Number(l.quantidade) || 0
            atual.quantidade += qtd
            if (horKey) {
              atual.horarios[horKey] += qtd
            }

            mapa.set(k, atual)
          }
        }

        return Response.json({ inicio, fim, boletins, itens: [...mapa.values()] })
      },
    },
  },
})
