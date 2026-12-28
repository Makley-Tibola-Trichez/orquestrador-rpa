import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Encerramento, Ordem } from '@repo/models'
import type { RepositorioDeTentativas } from '../../aplicacao/portas'
import { montarTarefa } from '../../dominio/tarefa'
import { ARQUIVOS, gravarJson } from './arquivos'
import { RegistroEmDisco } from './registro-em-disco'

/** Uma pasta por tentativa, em `dados/tentativas`. O disco é a fonte da verdade. */
export class TentativasEmDisco implements RepositorioDeTentativas {
  private readonly raiz: string

  constructor(private readonly dados: string) {
    this.raiz = join(dados, 'tentativas')
    mkdirSync(this.raiz, { recursive: true })
  }

  listarIds() {
    return readdirSync(this.raiz)
  }

  criar(id: string) {
    if (existsSync(this.pasta(id))) return false
    mkdirSync(this.pasta(id))
    return true
  }

  prepararTarefa(ordem: Ordem) {
    const id = ordem.tentativaId
    gravarJson(this.arquivo(id, 'parametros'), ordem.parametros)
    return montarTarefa(ordem, {
      pasta: this.pasta(id),
      // Nomes curtos: o Windows ainda limita o tamanho dos caminhos em muitos programas
      pastaDoCodigo: join(this.dados, 'codigo', ordem.automacaoId.slice(0, 8)),
      arquivoDeParametros: this.arquivo(id, 'parametros'),
      arquivoDeCancelamento: this.arquivo(id, 'cancelar'),
      ambienteDaMaquina: process.env,
    })
  }

  abrir(id: string) {
    return new RegistroEmDisco(this.pasta(id))
  }

  pedirCancelamento(id: string) {
    if (existsSync(this.pasta(id))) writeFileSync(this.arquivo(id, 'cancelar'), '')
  }

  gravarFim(id: string, fim: Encerramento) {
    gravarJson(this.arquivo(id, 'fim'), fim)
  }

  remover(id: string) {
    rmSync(this.pasta(id), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }

  private pasta(id: string) {
    return join(this.raiz, id)
  }

  private arquivo(id: string, nome: keyof typeof ARQUIVOS) {
    return join(this.pasta(id), ARQUIVOS[nome])
  }
}
