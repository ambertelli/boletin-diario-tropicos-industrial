import { noCiclo } from './relatorio-rh'
import { somarDias } from './producao'
import { dataParaBR } from './ocorrencias'

const br = (iso: string) => iso.split('-').reverse().join('/')

export type LinhaRH = { data: string; turma: string; horario: string; nome: string; turno: string; ocorrencia: string; dias: string }

/** Ocorrências do ciclo 06h de `inicio` às 06h do dia seguinte, datas em DD/MM/AAAA. */
export async function montarRelatorioRH(inicio: string) {
  const fim = somarDias(inicio, 1)
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
  const { data, error } = await supabaseAdmin.from('boletins')
    .select('data,turma,horario,ocorrencias').gte('data', inicio).lte('data', fim)
  if (error) throw new Error(error.message)
  const linhas: LinhaRH[] = (data ?? []).filter((b) => noCiclo(b, inicio)).flatMap((b) =>
    ((b.ocorrencias as any[]) ?? []).filter((o) => o?.nome || o?.ocorrencia).map((o) => ({
      data: dataParaBR(String(o.data || b.data)), turma: b.turma, horario: b.horario,
      nome: o.nome ?? '', turno: o.turno ?? '', ocorrencia: o.ocorrencia ?? '', dias: String(o.dias ?? ''),
    })))
  return { periodo: `${br(inicio)} 06h a ${br(fim)} 06h`, linhas }
}
