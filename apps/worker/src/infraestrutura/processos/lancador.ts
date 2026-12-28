import { spawn } from 'node:child_process'
import { closeSync, existsSync, openSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { LancadorDeExecutor, RepositorioDeTentativas } from '../../aplicacao/portas'
import { falhou } from '../../dominio/encerramento'
import type { Tarefa } from '../../dominio/tarefa'
import { ARQUIVOS } from '../disco/arquivos'

// Em desenvolvimento roda o .ts com tsx; compilado, `main.js` e `executor.js` ficam lado a lado em dist
const EM_TS = import.meta.url.endsWith('.ts')
const SCRIPT = fileURLToPath(new URL(EM_TS ? '../../executor.ts' : './executor.js', import.meta.url))
const ARGUMENTOS = [...(EM_TS ? ['--import', import.meta.resolve('tsx')] : []), SCRIPT]

/** Abre o `executor` solto do worker: reiniciar ou atualizar o worker não derruba a automação. */
export class LancadorDeProcesso implements LancadorDeExecutor {
  constructor(private readonly repositorio: RepositorioDeTentativas) {}

  lancar(id: string, tarefa: Tarefa) {
    const arquivo = (nome: keyof typeof ARQUIVOS) => join(tarefa.pasta, ARQUIVOS[nome])
    const saidaDeErro = openSync(arquivo('erroExecutor'), 'a')
    const executor = spawn(process.execPath, ARGUMENTOS, {
      detached: true,
      windowsHide: true,
      stdio: ['pipe', 'ignore', saidaDeErro],
    })
    closeSync(saidaDeErro)
    executor.on('error', (erro) =>
      this.repositorio.gravarFim(id, falhou(`Não foi possível abrir o executor: ${erro.message}`)),
    )
    // Fechou sem chegar a gravar o início: o motivo está na saída de erro dele
    executor.on('exit', () => {
      if (!existsSync(tarefa.pasta) || existsSync(arquivo('inicio')) || existsSync(arquivo('fim'))) return
      const motivo = readFileSync(arquivo('erroExecutor'), 'utf8').slice(0, 1000)
      this.repositorio.gravarFim(id, falhou(`O executor não abriu: ${motivo}`))
    })
    // A tarefa vai pela entrada padrão, e não por arquivo ou argumento: contém os segredos
    executor.stdin?.on('error', () => undefined)
    executor.stdin?.end(JSON.stringify(tarefa))
    executor.unref()
  }
}
