import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import type { Codigo } from '@repo/models'
import type { AcompanhamentoDeProcesso, FonteDeCodigo } from '../../aplicacao/portas'
import { ambienteLimpo } from '../../dominio/ambiente'
import type { Tarefa } from '../../dominio/tarefa'
import { marcarUso } from '../disco/armazem-em-disco'
import { comoProcessoAberto } from './processo'

type Repositorio = Extract<Codigo, { tipo: 'git' }>
type AoAbrir = AcompanhamentoDeProcesso['aoAbrir']

/**
 * Obtém o código da automação: de uma pasta que já está na VM ou baixando do GitLab.
 *
 * Cada versão baixada fica numa pasta própria, com o nome do commit. Por isso atualizar o código nunca
 * mexe numa execução em andamento, e uma versão que já está no disco não é baixada de novo.
 */
export class CodigoDaAutomacao implements FonteDeCodigo {
  async obter({ comando, pastaDoCodigo }: Tarefa, { aoAbrir }: AcompanhamentoDeProcesso) {
    const { codigo, diretorio } = comando
    if (codigo.tipo === 'pasta') return { pasta: this.entrar(this.conferirLocal(codigo.caminho), diretorio) }
    const { pasta, commit } = await this.baixar(codigo, pastaDoCodigo, aoAbrir)
    return { pasta: this.entrar(pasta, diretorio), commit }
  }

  private conferirLocal(caminho: string) {
    if (!isAbsolute(caminho)) throw new Error(`Informe o caminho completo da pasta: ${caminho}`)
    if (!existsSync(caminho) || !statSync(caminho).isDirectory())
      throw new Error(`A pasta não existe nesta VM: ${caminho}`)
    return caminho
  }

  /** Entra na pasta configurada, sem deixar um atalho levar para fora do código. */
  private entrar(raiz: string, diretorio: string) {
    const pasta = resolve(raiz, diretorio)
    if (!existsSync(pasta)) throw new Error(`A pasta "${diretorio}" não existe no código`)
    const caminho = relative(realpathSync(raiz), realpathSync(pasta))
    if (caminho.startsWith('..') || isAbsolute(caminho))
      throw new Error(`A pasta "${diretorio}" fica fora do código`)
    return pasta
  }

  private async baixar(repositorio: Repositorio, guardadas: string, aoAbrir: AoAbrir) {
    // 1. Pergunta ao servidor qual é o commit atual da branch ou tag, sem baixar nada
    const { commit, ref } = await this.descobrirCommit(repositorio, aoAbrir)
    const destino = join(guardadas, commit.slice(0, 12))
    if (existsSync(destino)) {
      marcarUso(destino)
      return { pasta: destino, commit }
    }
    // 2. Baixa só essa versão, sem o histórico, numa pasta temporária
    const temporaria = join(guardadas, `tmp-${process.pid}`)
    try {
      rmSync(temporaria, { recursive: true, force: true })
      mkdirSync(temporaria, { recursive: true })
      const git = (...argumentos: string[]) =>
        this.git(['-C', temporaria, ...argumentos], repositorio, aoAbrir)
      await git('init', '--quiet')
      await git('fetch', '--quiet', '--depth', '1', '--', repositorio.url, ref)
      await git('checkout', '--quiet', '--detach', 'FETCH_HEAD')
      // A branch pode ter andado entre os passos 1 e 2: vale o que realmente foi baixado
      const baixado = (await git('rev-parse', 'HEAD')).trim()
      // 3. Só com tudo pronto a pasta ganha o nome definitivo
      return {
        pasta: await this.publicar(temporaria, join(guardadas, baixado.slice(0, 12))),
        commit: baixado,
      }
    } finally {
      rmSync(temporaria, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
    }
  }

  private async publicar(temporaria: string, destino: string) {
    for (let falhas = 0; ; falhas += 1) {
      // Outra execução baixou a mesma versão ao mesmo tempo: usa a dela
      if (existsSync(destino)) return destino
      try {
        renameSync(temporaria, destino)
        marcarUso(destino)
        return destino
      } catch (erro) {
        // O antivírus costuma segurar arquivos recém-criados por um instante
        if (falhas === 10) throw erro
        await esperar(300)
      }
    }
  }

  private async descobrirCommit(repositorio: Repositorio, aoAbrir: AoAbrir) {
    const branch = `refs/heads/${repositorio.referencia}`
    const tag = `refs/tags/${repositorio.referencia}`
    // O final ^{} mostra o commit para onde aponta uma tag anotada
    const saida = await this.git(
      ['ls-remote', '--', repositorio.url, branch, tag, `${tag}^{}`],
      repositorio,
      aoAbrir,
    )
    const commits = new Map(
      saida
        .split('\n')
        .map((linha) => linha.trim().split('\t'))
        .map(([commit = '', ref = '']) => [ref, commit]),
    )
    const daBranch = commits.get(branch)
    if (daBranch) return { commit: daBranch, ref: branch }
    const daTag = commits.get(`${tag}^{}`) ?? commits.get(tag)
    if (daTag) return { commit: daTag, ref: tag }
    throw new Error(`Não existe branch nem tag "${repositorio.referencia}" no repositório`)
  }

  private git(argumentos: string[], repositorio: Repositorio, aoAbrir: AoAbrir) {
    return new Promise<string>((concluir, falhar) => {
      const processo = spawn('git', ['-c', 'core.longpaths=true', ...argumentos], {
        env: { ...ambienteLimpo(process.env), ...this.acesso(repositorio) },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let saida = ''
      let erros = ''
      processo.stdout.on('data', (d: Buffer) => (saida += d.toString('utf8')))
      processo.stderr.on('data', (d: Buffer) => (erros += d.toString('utf8')))
      processo.on('error', () => falhar(new Error('O Git não está instalado nesta VM')))
      processo.on('close', (codigo) => {
        if (codigo === 0) concluir(saida)
        else falhar(new Error(this.explicar(erros)))
      })
      aoAbrir(comoProcessoAberto(processo))
    })
  }

  /**
   * O token vai por variável de ambiente, e só para o endereço do repositório: não aparece na lista de
   * processos do Windows nem fica gravado na pasta baixada.
   */
  private acesso({ url, token }: Repositorio): Record<string, string> {
    // Nunca abre uma janela pedindo usuário e senha: ninguém estaria lá para responder
    const semPerguntas = { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }
    if (!token) return semPerguntas
    const credencial = Buffer.from(`oauth2:${token}`).toString('base64')
    return {
      ...semPerguntas,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: `http.${new URL(url).origin}/.extraHeader`,
      GIT_CONFIG_VALUE_0: `Authorization: Basic ${credencial}`,
    }
  }

  private explicar(erros: string) {
    if (/Authentication failed|could not read Username|not found|HTTP 40[134]|error: 40[134]/i.test(erros))
      return 'O GitLab recusou o acesso. Confira o link do projeto e o token'
    return erros.trim().slice(-500) || 'O Git falhou sem explicar o motivo'
  }
}
