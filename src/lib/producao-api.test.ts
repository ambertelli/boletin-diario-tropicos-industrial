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

async function consultar(autorizado = true) {
  vi.stubEnv('PLANNER_SYNC_SECRET', 'segredo-exclusivo-do-teste')
  if (!state.handler) throw new Error('Handler não registrado')
  return state.handler({ request: new Request('https://example.test/api/public/producao?inicio=2026-12-01', {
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

  it('não retorna produção sem a senha da integração', async () => {
    expect((await consultar(false)).status).toBe(401)
    expect(state.read).not.toHaveBeenCalled()
  })
})