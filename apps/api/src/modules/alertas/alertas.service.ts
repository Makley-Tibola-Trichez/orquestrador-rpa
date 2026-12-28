import { Inject, Injectable } from '@nestjs/common'
import type { AlertaEntrada } from '@repo/models'
import { cifrar, decifrar, ErroApi } from '@repo/servidor'
import { env } from '../../env'
import { AlertasRepository } from './alertas.repository'

const ENVIOS_POR_VEZ = 20
const MAX_ENVIOS = 8

/** Webhooks que recebem os eventos: cadastro e envio, com novas tentativas cada vez mais espaçadas. */
@Injectable()
export class AlertasService {
  constructor(@Inject(AlertasRepository) private readonly repositorio: AlertasRepository) {}

  listar() {
    return this.repositorio.listar()
  }

  criar({ url, ...dados }: AlertaEntrada) {
    if (!url)
      throw new ErroApi(400, 'dados_invalidos', 'Informe o link do webhook.', { url: 'Informe o link' })
    return this.repositorio.inserir({ ...dados, urlCifrada: cifrar(url, env.CHAVE_CIFRA) })
  }

  /** Link em branco mantém o que já estava gravado. */
  alterar(id: string, { url, ...dados }: AlertaEntrada) {
    const urlCifrada = url ? cifrar(url, env.CHAVE_CIFRA) : undefined
    return this.repositorio.atualizar(id, { ...dados, urlCifrada })
  }

  remover(id: string) {
    return this.repositorio.remover(id)
  }

  async enviarPendentes() {
    const pendentes = await this.repositorio.listarEntregasPendentes(ENVIOS_POR_VEZ)
    await Promise.all(
      pendentes.map(async ({ id, envios: anteriores, urlCifrada, titulo, execucaoId }) => {
        const erro = await this.enviar(decifrar(urlCifrada, env.CHAVE_CIFRA), titulo, execucaoId)
        const envios = anteriores + 1
        const repetir = erro !== null && envios < MAX_ENVIOS
        // Nulo quer dizer que acabou: entregue ou desistiu
        const proximaEm = repetir ? new Date(Date.now() + 15_000 * 2 ** envios) : null
        await this.repositorio.atualizarEntrega(id, { tentativas: envios, erro, proximaEm })
      }),
    )
  }

  /** Devolve o erro, ou `null` se o destino aceitou. */
  private async enviar(url: string, titulo: string, execucaoId: string | null) {
    try {
      const link = execucaoId ? `\n${env.WEB_URL}/execucoes/${execucaoId}` : ''
      const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: `${titulo}${link}` }),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      })
      await resposta.body?.cancel()
      return resposta.ok ? null : `O destino respondeu ${resposta.status}`
    } catch {
      return 'Não foi possível conectar ao destino'
    }
  }
}
