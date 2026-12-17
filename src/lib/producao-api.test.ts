import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  handler: undefined as undefined | ((input: { request: Request }) => Promise<Response>),
  read: vi.fn(),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: { server: { handlers: { GET: typeof state.handler } } }) => {
    state.handler = options.server.handlers.GET
    return options
  },
}))

vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: {
    from: () => ({ select: () => ({ gte: () => ({ lte: state.read }) }) }),
  },
}))

import '@/routes/api/public/producao'

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks() })

async function consultar(autorizado = true, inicio = '2026-12-01') {
  vi.stubEnv('PLANNER_SYNC_SECRET', 'segredo-exclusivo-do-teste')
  if (!state.handler) throw new Error('Handler não registrado')
  return state.handler({ request: new Request(`https://example.test/api/public/producao?inicio=${inicio}`, {
    headers: autorizado ? { 'x-sync-secret': 'segredo-exclusivo-do-teste' } : {},
  }) })
}

describe('produção agrupada pelos quatro horários', () => {
  const horarios = [
    ['2026-12-01', '12:00 as 18:00', 10, '12hs'],
    ['2026-12-01', '18:00 as 24:00', 20, '18hs'],
    ['2026-12-02', '00:00 as 06:00', 30, '00hs'],
    ['2026-12-02', '06:00 as 12:00', 40, '06hs'],
  ] as const

  it.each(horarios)('%s %s entra na coluna correta', async (_data, _horario, quantidade, coluna) => {
    state.read.mockResolvedValue({ error: null, data: horarios.map(([data, horario, qtd]) => ({
      data, horario, producao: [{ marca: 'Produto', formato: '16/4', metros: '30m', quantidade: qtd }],
    })) })
    const response = await consultar()
    const resultado = await response.json()
    expect(response.status).toBe(200)
    expect(resultado.boletins).toBe(4)
    expect(resultado.itens[0].horarios[coluna]).toBe(quantidade)
    expect(resultado.itens[0].quantidade).toBe(100)
    expect(resultado.itens[0].turnos).toBeUndefined()
  })

  it('agrupa os três turnos de 8 horas no ciclo de 16/12', async () => {
    const novos = [
      ['2026-12-17', '06:00 as 14:00', 40, '06hs'],
      ['2026-12-16', '14:00 as 22:00', 20, '14hs'],
      ['2026-12-16', '22:00 as 06:00', 30, '22hs'],
    ] as const
    state.read.mockResolvedValue({ error: null, data: novos.map(([data, horario, qtd]) => ({
      data, horario, producao: [{ marca: 'Produto', formato: '16/4', metros: '30m', quantidade: qtd }],
    })) })
    const response = await consultar(true, '2026-12-16')
    const resultado = await response.json()
    expect(response.status).toBe(200)
    expect(resultado.boletins).toBe(3)
    expect(resultado.itens[0].quantidade).toBe(90)
    for (const [, , quantidade, coluna] of novos) {
      expect(resultado.itens[0].horarios[coluna]).toBe(quantidade)
    }
  })

  it('06h–14h de 16/12 ainda pertence ao ciclo de 15/12', async () => {
    state.read.mockResolvedValue({ error: null, data: [{
      data: '2026-12-16', horario: '06:00 as 14:00',
      producao: [{ marca: 'Produto', formato: '16/4', metros: '30m', quantidade: 40 }],
    }] })
    const response = await consultar(true, '2026-12-15')
    const resultado = await response.json()
    expect(resultado.boletins).toBe(1)
    expect(resultado.itens[0].horarios['06hs']).toBe(40)
  })

  it('o ciclo 14h–14h exclui a manhã inicial e a tarde do dia seguinte', async () => {
    state.read.mockResolvedValue({ error: null, data: [
      { data: '2026-12-17', horario: '06:00 as 14:00', producao: [{ marca: 'Produto', quantidade: 100 }] },
      { data: '2026-12-17', horario: '14:00 as 22:00', producao: [{ marca: 'Produto', quantidade: 20 }] },
      { data: '2026-12-18', horario: '06:00 as 14:00', producao: [{ marca: 'Produto', quantidade: 30 }] },
      { data: '2026-12-18', horario: '14:00 as 22:00', producao: [{ marca: 'Produto', quantidade: 200 }] },
    ] })
    const resultado = await (await consultar(true, '2026-12-17')).json()
    expect(resultado.boletins).toBe(2)
    expect(resultado.itens[0].quantidade).toBe(50)
  })

  it('não retorna produção sem a senha da integração', async () => {
    expect((await consultar(false)).status).toBe(401)
    expect(state.read).not.toHaveBeenCalled()
  })
})