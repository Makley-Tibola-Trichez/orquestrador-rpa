import { Inject, Injectable } from '@nestjs/common'
import {
  type CredencialWorker,
  INSTAVEL_MS,
  OFFLINE_MS,
  type Presenca,
  type WorkerEntrada,
} from '@repo/models'
import { ErroApi, naoEncontrado } from '@repo/servidor'
import { BancoService } from '../../db/banco.service'
import { env } from '../../env'
import { AuditoriaService } from '../auditoria/auditoria.service'
import { AuthClienteService } from '../autenticacao/auth-cliente.service'
import { AvisosService } from '../avisos/avisos.service'
import { ConexoesService } from '../conexoes/conexoes.service'
import { EventosService } from '../eventos/eventos.service'
import { DespachoService } from '../execucoes/despacho.service'
import { WorkersRepository } from './workers.repository'

type Credencial = Pick<CredencialWorker, 'clientId' | 'clientSecret'>
// Em produção, tela, API e WebSocket ficam no mesmo endereço
const ENDERECOS = { orquestradorUrl: env.WEB_URL, authUrl: env.AUTH_URL }

/** Cadastro das VMs, suas credenciais e presença. A conversa com elas fica em `workers.gateway`. */
@Injectable()
export class WorkersService {
  private readonly ligadoEm = Date.now()

  constructor(
    @Inject(BancoService) private readonly banco: BancoService,
    @Inject(WorkersRepository) private readonly repositorio: WorkersRepository,
    @Inject(AuthClienteService) private readonly auth: AuthClienteService,
    @Inject(AuditoriaService) private readonly auditoria: AuditoriaService,
    @Inject(ConexoesService) private readonly conexoes: ConexoesService,
    @Inject(EventosService) private readonly eventos: EventosService,
    @Inject(AvisosService) private readonly avisos: AvisosService,
    @Inject(DespachoService) private readonly despacho: DespachoService,
  ) {}

  async listar() {
    const [linhas, rodando] = await Promise.all([this.repositorio.listar(), this.repositorio.contarRodando()])
    return linhas.map(({ vm, pool }) => ({
      ...vm,
      pool,
      presenca: this.presenca(vm.id, vm.ultimoSinalEm),
      rodando: rodando.get(vm.id) ?? 0,
    }))
  }

  /** A credencial nasce no serviço de autenticação; se o cadastro falhar aqui, ela é desfeita lá. */
  async criar(dados: WorkerEntrada, autor: string): Promise<CredencialWorker> {
    const credencial = await this.auth.admin<Credencial>('POST', 'clientes', { nome: dados.nome })
    try {
      const vm = await this.repositorio.inserir({ ...dados, clientId: credencial.clientId })
      if (!vm) throw naoEncontrado('VM')
      await this.auditoria.registrar(autor, 'vm.criar', dados.nome)
      return { id: vm.id, ...credencial, ...ENDERECOS }
    } catch (erro) {
      await this.auth.admin('DELETE', `clientes/${credencial.clientId}`)
      throw erro
    }
  }

  async alterar(id: string, dados: WorkerEntrada) {
    const vm = await this.repositorio.atualizar(id, dados)
    if (!vm) throw naoEncontrado('VM')
    if (!dados.ativo) this.conexoes.derrubar(id)
    void this.despacho.despachar()
    return vm
  }

  /** Troca o segredo e derruba a conexão feita com o antigo. */
  async trocarSegredo(id: string, autor: string): Promise<CredencialWorker> {
    const vm = await this.obter(id)
    const credencial = await this.auth.admin<Credencial>('POST', `clientes/${vm.clientId}/segredo`)
    this.conexoes.derrubar(id)
    await this.auditoria.registrar(autor, 'vm.trocar_segredo', vm.nome)
    return { id, ...credencial, ...ENDERECOS }
  }

  async remover(id: string, autor: string) {
    const vm = await this.obter(id)
    if (await this.repositorio.temHistorico(id))
      throw new ErroApi(409, 'em_uso', 'Esta VM tem histórico de execuções. Desative em vez de excluir.')
    await this.repositorio.remover(id)
    this.conexoes.derrubar(id)
    await this.auth.admin('DELETE', `clientes/${vm.clientId}`)
    await this.auditoria.registrar(autor, 'vm.remover', vm.nome)
  }

  /** Confere o token que a VM envia ao conectar. Devolve `undefined` se ela não pode entrar. */
  async autenticar(token: string) {
    const dados = await this.auth.verificar(token).catch(() => undefined)
    if (dados?.scope !== 'worker') return undefined
    return this.repositorio.buscarAtivaPorCliente(String(dados.client_id))
  }

  /** Avisa uma vez quando uma VM some. */
  async conferirPresenca() {
    // Logo depois de o servidor subir, as VMs ainda estão reconectando
    if (Date.now() - this.ligadoEm < OFFLINE_MS) return
    await this.banco.transacao(async () => {
      for (const vm of await this.repositorio.marcarSumidas(new Date(Date.now() - OFFLINE_MS))) {
        await this.eventos.registrar('vm_offline', `${vm.nome} ficou offline`)
        this.avisos.avisar({ recurso: 'workers', id: vm.id })
      }
    })
  }

  private presenca(id: string, ultimoSinal: Date | null): Presenca {
    const semSinal = Date.now() - (ultimoSinal?.getTime() ?? 0)
    if (semSinal > OFFLINE_MS) return 'offline'
    return semSinal > INSTAVEL_MS || !this.conexoes.obter(id) ? 'instavel' : 'online'
  }

  private async obter(id: string) {
    const vm = await this.repositorio.buscar(id)
    if (!vm) throw naoEncontrado('VM')
    return vm
  }
}
