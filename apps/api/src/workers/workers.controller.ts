import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common'
import {
  type CredencialWorker,
  idSchema,
  INSTAVEL_MS,
  OFFLINE_MS,
  type Presenca,
  type WorkerEntrada,
  workerEntradaSchema,
} from '@repo/models'
import { ErroApi, naoEncontrado, zod } from '@repo/servidor'
import { count, eq, getTableColumns, isNull } from 'drizzle-orm'
import { auditar, db } from '../db/banco'
import { pools, tentativas, workers } from '../db/schema'
import { DespachoService } from '../execucoes/despacho.service'
import { AuthClienteService } from '../sessao/auth-cliente.service'
import { Pessoa, type SessaoAtiva } from '../sessao/sessao'
import { ConexoesService } from './conexoes.service'

const { clientId: _clientId, offlineAvisado: _offlineAvisado, ...PUBLICO } = getTableColumns(workers)
const Id = () => Param('id', zod(idSchema))
type Credencial = Omit<CredencialWorker, 'id'>

@Controller('workers')
export class WorkersController {
  constructor(
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  @Get()
  async listar() {
    const linhas = await db
      .select({ vm: PUBLICO, pool: pools.nome })
      .from(workers)
      .innerJoin(pools, eq(pools.id, workers.poolId))
      .orderBy(workers.nome)
    const abertas = await db
      .select({ id: tentativas.workerId, total: count() })
      .from(tentativas)
      .where(isNull(tentativas.encerradaEm))
      .groupBy(tentativas.workerId)
    return linhas.map(({ vm, pool }) => ({
      ...vm,
      pool,
      presenca: this.presenca(vm.id, vm.ultimoSinalEm),
      rodando: abertas.find((a) => a.id === vm.id)?.total ?? 0,
    }))
  }

  private presenca(id: string, ultimoSinal: Date | null): Presenca {
    const semSinal = Date.now() - (ultimoSinal?.getTime() ?? 0)
    if (semSinal > OFFLINE_MS) return 'offline'
    return semSinal > INSTAVEL_MS || !this.conexoes.obter(id) ? 'instavel' : 'online'
  }

  @Post()
  async criar(
    @Body(zod(workerEntradaSchema)) dados: WorkerEntrada,
    @Pessoa() p: SessaoAtiva,
  ): Promise<CredencialWorker> {
    const credencial = await this.auth.admin<Credencial>('POST', 'clientes', { nome: dados.nome })
    try {
      const [vm] = await db
        .insert(workers)
        .values({ ...dados, clientId: credencial.clientId })
        .returning()
      if (!vm) throw naoEncontrado('VM')
      await auditar(p.email, 'vm.criar', dados.nome)
      return { id: vm.id, ...credencial }
    } catch (erro) {
      await this.auth.admin('DELETE', `clientes/${credencial.clientId}`)
      throw erro
    }
  }

  @Put(':id')
  async alterar(@Id() id: string, @Body(zod(workerEntradaSchema)) dados: WorkerEntrada) {
    const [vm] = await db.update(workers).set(dados).where(eq(workers.id, id)).returning({ id: workers.id })
    if (!vm) throw naoEncontrado('VM')
    if (!dados.ativo) this.conexoes.derrubar(id)
    void this.despacho.despachar()
    return vm
  }

  /** Troca o segredo e derruba a conexão feita com o antigo. */
  @Post(':id/segredo')
  async trocarSegredo(@Id() id: string, @Pessoa() p: SessaoAtiva): Promise<CredencialWorker> {
    const vm = await this.obter(id)
    const credencial = await this.auth.admin<Credencial>('POST', `clientes/${vm.clientId}/segredo`)
    this.conexoes.derrubar(id)
    await auditar(p.email, 'vm.trocar_segredo', vm.nome)
    return { id, ...credencial }
  }

  @Delete(':id')
  @HttpCode(204)
  async remover(@Id() id: string, @Pessoa() p: SessaoAtiva) {
    const vm = await this.obter(id)
    if ((await db.$count(tentativas, eq(tentativas.workerId, id))) > 0)
      throw new ErroApi(409, 'em_uso', 'Esta VM tem histórico de execuções. Desative em vez de excluir.')
    await db.delete(workers).where(eq(workers.id, id))
    this.conexoes.derrubar(id)
    await this.auth.admin('DELETE', `clientes/${vm.clientId}`)
    await auditar(p.email, 'vm.remover', vm.nome)
  }

  private async obter(id: string) {
    const [vm] = await db.select().from(workers).where(eq(workers.id, id))
    if (!vm) throw naoEncontrado('VM')
    return vm
  }
}
