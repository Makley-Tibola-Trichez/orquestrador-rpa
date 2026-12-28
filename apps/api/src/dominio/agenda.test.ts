import { describe, expect, it } from 'vitest'
import {
  avaliarDia,
  type Bloqueios,
  projetar,
  proximaOcorrencia,
  type Regra,
  separarPerdidas,
} from './agenda'
import { paraInstante, paraLocal } from './tempo'

const SP = 'America/Sao_Paulo'
const NY = 'America/New_York'
const regra = (r: Partial<Regra>): Regra => ({
  tipo: 'cron',
  cron: '',
  intervaloMin: 0,
  fuso: SP,
  ancora: new Date('2026-01-01T11:00:00Z'),
  ...r,
})
const bloqueios = (b: Partial<Bloqueios> = {}): Bloqueios => ({
  calendario: { bloqueiaFimDeSemana: true, dias: [{ dia: '2026-12-25', descricao: 'Natal' }] },
  acao: 'pular',
  pularVespera: false,
  pulados: new Map(),
  ...b,
})

describe('projeção', () => {
  const agora = new Date('2026-12-22T12:00:00Z')
  const projetarRegra = (r: Partial<Regra>, b: Partial<Bloqueios> = {}) => {
    const completa = regra(r)
    return projetar(completa, proximaOcorrencia(completa, agora), bloqueios(b), agora)
  }
  it('registra 7 dias, sem os dias bloqueados', () => {
    const dias = projetarRegra({ cron: '0 8 * * *' }).map((p) => paraLocal(p.previstoPara, SP).dia)
    expect(dias).toEqual(['2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29'])
  })
  it('garante um mínimo em agenda rara e um máximo em agenda frequente', () => {
    expect(projetarRegra({ cron: '0 8 1 * *' })).toHaveLength(3)
    expect(projetarRegra({ cron: '* * * * *' })).toHaveLength(200)
  })
  it('guarda o horário original da adiada', () => {
    const [, , adiada] = projetarRegra({ cron: '0 8 * * *' }, { acao: 'adiar' })
    expect(adiada && paraLocal(adiada.previstoPara, SP).dia).toBe('2026-12-28')
    expect(adiada?.adiadaDe && paraLocal(adiada.adiadaDe, SP).dia).toBe('2026-12-25')
  })
})

describe('ocorrências', () => {
  it('calcula o cron no fuso escolhido', () => {
    const em = proximaOcorrencia(regra({ cron: '0 8 * * 1-5' }), new Date('2026-12-22T12:00:00Z'))
    expect(em?.toISOString()).toBe('2026-12-23T11:00:00.000Z')
  })
  it('intervalo em minutos parte da âncora', () => {
    const r = regra({ tipo: 'intervalo', intervaloMin: 45 })
    expect(proximaOcorrencia(r, new Date('2026-01-01T11:00:00Z'))?.toISOString()).toBe(
      '2026-01-01T11:45:00.000Z',
    )
  })
  it('intervalo em dias mantém a hora local no horário de verão', () => {
    const ancora = paraInstante('2026-03-07', '08:00', NY)
    const em = proximaOcorrencia(regra({ tipo: 'intervalo', intervaloMin: 1440, fuso: NY, ancora }), ancora)
    expect(em && paraLocal(em, NY)).toEqual({ dia: '2026-03-08', hora: '08:00:00' })
  })
  it('hora inexistente avança e hora repetida usa a primeira', () => {
    expect(paraInstante('2026-03-08', '02:30', NY).toISOString()).toBe('2026-03-08T07:30:00.000Z')
    expect(paraInstante('2026-11-01', '01:30', NY).toISOString()).toBe('2026-11-01T05:30:00.000Z')
  })
  it('execução única não se repete', () => {
    const r = regra({ tipo: 'unica' })
    expect(proximaOcorrencia(r, r.ancora)).toBeNull()
  })
})

describe('dias não úteis', () => {
  const natal = paraInstante('2026-12-25', '08:00', SP)
  it('pula o feriado com o motivo', () => {
    expect(avaliarDia(natal, SP, bloqueios())).toEqual({ situacao: 'pulada', motivo: 'Dia não útil: Natal' })
  })
  it('adia para o próximo dia útil na mesma hora', () => {
    const r = avaliarDia(natal, SP, bloqueios({ acao: 'adiar' }))
    expect(r.situacao === 'adiada' && paraLocal(r.para, SP)).toEqual({ dia: '2026-12-28', hora: '08:00:00' })
  })
  it('pula a véspera só quando pedido', () => {
    const vespera = paraInstante('2026-12-24', '08:00', SP)
    expect(avaliarDia(vespera, SP, bloqueios()).situacao).toBe('executa')
    expect(avaliarDia(vespera, SP, bloqueios({ pularVespera: true })).situacao).toBe('pulada')
  })
  it('dia pulado à mão não é adiado', () => {
    const b = bloqueios({ acao: 'adiar', pulados: new Map([['2026-12-23', 'Inventário']]) })
    expect(avaliarDia(paraInstante('2026-12-23', '08:00', SP), SP, b).situacao).toBe('pulada')
  })
})

describe('execuções perdidas', () => {
  const agora = new Date('2026-01-01T12:00:00Z')
  const ha = (min: number) => new Date(agora.getTime() - min * 60_000)
  it('so_ultima recupera uma, dentro da tolerância', () => {
    expect(separarPerdidas([ha(50), ha(30), ha(10)], agora, 'so_ultima', 60)).toEqual({
      rodar: [ha(10)],
      descartadas: [ha(50), ha(30)],
    })
    expect(separarPerdidas([ha(90)], agora, 'so_ultima', 60).rodar).toEqual([])
  })
  it('uma ocorrência no horário sempre roda', () => {
    expect(separarPerdidas([ha(30), ha(0)], agora, 'ignorar', 60)).toEqual({
      rodar: [ha(0)],
      descartadas: [ha(30)],
    })
  })
})
