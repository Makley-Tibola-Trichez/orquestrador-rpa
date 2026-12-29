import { Inject, Injectable } from '@nestjs/common'
import type { AgendamentoEntrada, Parametros, PreviaExecucao } from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { avaliarDia, type Bloqueios, cronValido, proximaOcorrencia, type Regra } from '../../dominio/agenda'
import { paraInstante, paraLocal } from '../../dominio/tempo'
import { CicloDeVidaService } from '../execucoes/ciclo-de-vida.service'
import { DespachoService } from '../execucoes/despacho.service'
import { AgendamentosRepository, type LinhaAgendamento } from './agendamentos.repository'
import { BloqueiosService } from './bloqueios.service'
import { ProjecaoService } from './projecao.service'

const QUANTIDADE_PREVIA = 10
const ID_RASCUNHO = '00000000-0000-0000-0000-000000000000'
const SEM_METRICAS = { concluidas: 0, falhas: 0, mediaS: null, medianaS: null, economiaS: 0 }

@Injectable()
export class AgendamentosService {
  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(AgendamentosRepository) private readonly repositorio: AgendamentosRepository,
    @Inject(BloqueiosService) private readonly bloqueios: BloqueiosService,
    @Inject(ProjecaoService) private readonly projecao: ProjecaoService,
    @Inject(CicloDeVidaService) private readonly ciclo: CicloDeVidaService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  async listar() {
    const [linhas, metricas, proximas] = await Promise.all([
      this.repositorio.listar(),
      this.repositorio.listarMetricas(),
      this.repositorio.listarProximas(),
    ])
    return linhas.map(({ agendamento, automacao, pool }) => ({
      ...agendamento,
      automacao,
      pool,
      proximaEm: proximas.get(agendamento.id) ?? null,
      metricas: metricas.get(agendamento.id) ?? SEM_METRICAS,
    }))
  }

  async criar(dados: AgendamentoEntrada) {
    const ancora = this.calcularAncora(dados)
    const proximaEm = proximaOcorrencia({ ...dados, ancora }, new Date())
    if (dados.tipo === 'unica' && !proximaEm) throw this.dataPassada()
    return this.banco.transacao(async () => {
      await this.exigirAgendada(dados.automacaoId)
      const agendamento = await this.repositorio.inserir({ ...dados, ancora, proximaEm })
      if (agendamento) await this.projecao.refazer(agendamento.id)
      return agendamento
    })
  }

  alterar(id: string, dados: AgendamentoEntrada) {
    return this.banco.transacao(async () => {
      const atual = await this.travar(id)
      await this.exigirAgendada(dados.automacaoId)
      const mudouRegra = this.mudouRegra(atual, dados)
      // Mudar só o nome ou o pool não reinicia a contagem dos intervalos
      const ancora = mudouRegra ? this.calcularAncora(dados) : atual.ancora
      const proximaEm = proximaOcorrencia({ ...dados, ancora }, new Date())
      if (dados.tipo === 'unica' && mudouRegra && !proximaEm) throw this.dataPassada()
      await this.repositorio.removerRegistradas(id, true)
      const alterado = await this.repositorio.atualizar(id, { ...dados, ancora, proximaEm })
      await this.projecao.refazer(id)
      return alterado
    })
  }

  /** Pausar não acumula: ao voltar, conta a partir de agora. */
  alternar(id: string, ativo: boolean) {
    return this.banco.transacao(async () => {
      const atual = await this.travar(id)
      const proximaEm = ativo ? proximaOcorrencia(atual, new Date()) : null
      const alterado = await this.repositorio.atualizar(id, { ativo, proximaEm })
      await this.projecao.refazer(id)
      return alterado
    })
  }

  /** Com histórico é arquivado, para as métricas continuarem; sem histórico é apagado. */
  async remover(id: string) {
    await this.banco.transacao(async () => {
      await this.travar(id)
      await this.repositorio.removerRegistradas(id, true)
      await this.repositorio.removerPuladas(id)
      if (await this.repositorio.temHistorico(id))
        await this.repositorio.atualizar(id, { arquivadoEm: new Date(), ativo: false, proximaEm: null })
      else await this.repositorio.remover(id)
    })
  }

  /** Execução manual: ignora calendário e pausa, porque foi uma pessoa que pediu. */
  executar(id: string, parametros: Parametros | undefined, autor: string) {
    return this.criarManual(() => this.travar(id), parametros, autor)
  }

  /** O mesmo para uma automação do tipo execução, pelo agendamento que o sistema mantém para ela. */
  executarTecnico(id: string, parametros: Parametros | undefined, autor: string) {
    const travar = async () => {
      const agendamento = await this.repositorio.travar(id)
      if (!agendamento) throw naoEncontrado('Automação')
      return agendamento
    }
    return this.criarManual(travar, parametros, autor)
  }

  private async criarManual(
    travar: () => Promise<LinhaAgendamento>,
    parametros: Parametros | undefined,
    autor: string,
  ) {
    const execucao = await this.banco.transacao(async () => {
      const agendamento = await travar()
      return this.ciclo.criar(agendamento, {
        origem: 'manual',
        previstoPara: new Date(),
        parametros,
        criadaPor: autor,
      })
    })
    void this.despacho.despachar()
    return { id: execucao?.id }
  }

  async preverSalvo(id: string) {
    const agendamento = await this.repositorio.buscar(id)
    if (!agendamento) throw naoEncontrado('Agendamento')
    const previa = this.prever(agendamento, await this.bloqueios.montar(agendamento))
    // Liga cada data à execução já registrada, para poder pular só ela
    const [registradas, puladas] = await Promise.all([
      this.repositorio.listarRegistradas(id),
      this.repositorio.listarPuladas(id),
    ])
    const vaiRodar = new Map(registradas.map((e) => [e.previstoPara.toISOString(), e.id]))
    const naoVai = new Map(puladas.map((e) => [e.previstoPara.toISOString(), e]))
    return previa.map((item): PreviaExecucao => {
      const pulada = naoVai.get(item.em)
      if (pulada && item.situacao !== 'pulada')
        return { ...item, situacao: 'pulada', motivo: pulada.motivo ?? undefined, execucaoId: pulada.id }
      return { ...item, execucaoId: item.situacao === 'pulada' ? undefined : vaiRodar.get(item.em) }
    })
  }

  /** Prévia do formulário, antes de salvar. */
  async preverRascunho(dados: AgendamentoEntrada) {
    const rascunho = { ...dados, id: ID_RASCUNHO, ancora: this.calcularAncora(dados) }
    return this.prever(rascunho, await this.bloqueios.montar(rascunho))
  }

  async pularDia(id: string, dia: string, motivo: string, autor: string) {
    if (!(await this.repositorio.buscar(id))) throw naoEncontrado('Agendamento')
    await this.repositorio.gravarDiaPulado({ agendamentoId: id, dia, motivo, criadoPor: autor })
    await this.projecao.refazer(id)
  }

  async voltarDia(id: string, dia: string) {
    await this.repositorio.removerDiaPulado(id, dia)
    await this.projecao.refazer(id)
  }

  private async travar(id: string) {
    const agendamento = await this.repositorio.travar(id)
    // O criado pelo sistema é mantido pelo cadastro da automação
    if (!agendamento || agendamento.tecnico) throw naoEncontrado('Agendamento')
    return agendamento
  }

  private async exigirAgendada(automacaoId: string) {
    const tipo = await this.repositorio.tipoDaAutomacao(automacaoId)
    if (tipo && tipo !== 'agendada')
      throw new ErroApi(409, 'tipo_nao_permite', 'Só automações do tipo Agendada têm agendamentos.', {
        automacaoId: 'Escolha uma automação do tipo Agendada',
      })
  }

  private mudouRegra(atual: LinhaAgendamento, dados: AgendamentoEntrada) {
    return (
      atual.tipo !== dados.tipo ||
      atual.intervaloMin !== dados.intervaloMin ||
      atual.inicioLocal !== dados.inicioLocal ||
      atual.fuso !== dados.fuso
    )
  }

  private prever(regra: Regra, bloqueios: Bloqueios) {
    const previa: PreviaExecucao[] = []
    let em = proximaOcorrencia(regra, new Date())
    while (em && previa.length < QUANTIDADE_PREVIA) {
      const avaliacao = avaliarDia(em, regra.fuso, bloqueios)
      const { dia } = paraLocal(em, regra.fuso)
      previa.push({
        em: (avaliacao.situacao === 'adiada' ? avaliacao.para : em).toISOString(),
        dia,
        situacao: avaliacao.situacao,
        motivo: 'motivo' in avaliacao ? avaliacao.motivo : undefined,
        puladaManualmente: bloqueios.pulados.has(dia),
      })
      em = proximaOcorrencia(regra, em)
    }
    return previa
  }

  /** Instante de onde os intervalos começam a contar; na execução única, é a própria data. */
  private calcularAncora(dados: AgendamentoEntrada) {
    if (dados.tipo === 'cron' && !cronValido(dados.cron, dados.fuso))
      throw new ErroApi(400, 'cron_invalido', 'A expressão cron não é válida.', {
        cron: 'Expressão inválida',
      })
    const [dia, hora] = dados.inicioLocal.split('T')
    return dia && hora ? paraInstante(dia, hora, dados.fuso) : new Date()
  }

  private dataPassada() {
    return new ErroApi(400, 'data_passada', 'A data e a hora já passaram.', {
      inicioLocal: 'Escolha um momento futuro',
    })
  }
}
